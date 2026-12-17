package com.localcall.webrtc

import android.content.Context
import android.os.Handler
import android.os.HandlerThread
import android.util.Log
import com.localcall.call.IceState
import com.localcall.call.MediaEngine
import com.localcall.call.MediaListener
import java.net.InetAddress
import org.webrtc.AudioSource
import org.webrtc.AudioTrack
import org.webrtc.Camera2Enumerator
import org.webrtc.CameraVideoCapturer
import org.webrtc.DataChannel
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpReceiver
import org.webrtc.RtpTransceiver
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceTextureHelper
import org.webrtc.VideoSource as RtcVideoSource
import org.webrtc.VideoTrack
import org.webrtc.audio.JavaAudioDeviceModule

/**
 * Camera, microphone and peer connection for one call at a time.
 *
 * Opening a camera and disposing a peer connection can block for hundreds of milliseconds, so
 * everything runs on a private thread. There are no ICE servers: phones connect using the host
 * candidates of the local network only.
 */
class WebRtcEngine(
  context: Context,
  /** Where the remote video goes. Replaced in tests, which run two engines in one process. */
  private val remoteOutput: org.webrtc.VideoSink = VideoHub.input(VideoSource.REMOTE),
  private val localOutput: org.webrtc.VideoSink = VideoHub.input(VideoSource.LOCAL),
  /** Addresses to use while this phone provides the hotspot, or null when it doesn't. */
  private val hotspotAddresses: () -> Set<InetAddress>? = { null },
) : MediaEngine {
  private val appContext = context.applicationContext
  private val handler = Handler(HandlerThread("webrtc-engine").apply { start() }.looper)
  private val cameras by lazy { Camera2Enumerator(appContext) }
  private var currentFactory: PeerConnectionFactory? = null
  @Volatile private var factoryForHotspot = false

  private var listener: MediaListener? = null
  private var peer: PeerConnection? = null
  private var audioSource: AudioSource? = null
  private var audioTrack: AudioTrack? = null
  private var videoSource: RtcVideoSource? = null
  private var videoTrack: VideoTrack? = null
  private var surfaceHelper: SurfaceTextureHelper? = null
  private var capturer: CameraVideoCapturer? = null
  private var capturing = false
  private var micEnabled = true
  private var audioHeld = false
  private var frontCamera = true

  /** Candidates may arrive before the description they belong to. */
  private val pendingCandidates = mutableListOf<IceCandidate>()
  private var remoteDescriptionSet = false
  private var statsTask: Runnable? = null

  private fun onEngineThread(block: () -> Unit) {
    handler.post(block)
  }

  /** The network mode is fixed when a factory is built, so a change needs a new one. */
  private fun factoryFor(hotspot: Boolean): PeerConnectionFactory {
    currentFactory?.let {
      if (factoryForHotspot == hotspot) return it
      it.dispose()
    }
    factoryForHotspot = hotspot
    return createFactory(hotspot).also { currentFactory = it }
  }

  private fun createFactory(hotspot: Boolean): PeerConnectionFactory {
    PeerConnectionFactory.initialize(
      PeerConnectionFactory.InitializationOptions.builder(appContext).createInitializationOptions()
    )
    val audioModule = JavaAudioDeviceModule.builder(appContext)
      .setUseHardwareAcousticEchoCanceler(JavaAudioDeviceModule.isBuiltInAcousticEchoCancelerSupported())
      .setUseHardwareNoiseSuppressor(JavaAudioDeviceModule.isBuiltInNoiseSuppressorSupported())
      .createAudioDeviceModule()
    val options = PeerConnectionFactory.Options().apply {
      // Local network only: never offer the mobile-data address.
      networkIgnoreMask = PeerConnectionFactory.Options.ADAPTER_TYPE_CELLULAR
      // The monitor only accepts networks that Android reports to apps, and a phone's own hotspot
      // is not one of them. Without it WebRTC reads the interface list and can't recognise mobile
      // data, so Observer.onIceCandidate filters by address instead.
      disableNetworkMonitor = hotspot
    }
    return PeerConnectionFactory.builder()
      .setOptions(options)
      .setAudioDeviceModule(audioModule)
      .setVideoEncoderFactory(DefaultVideoEncoderFactory(egl.eglBaseContext, true, true))
      .setVideoDecoderFactory(DefaultVideoDecoderFactory(egl.eglBaseContext))
      .createPeerConnectionFactory()
      .also { audioModule.release() } // The factory holds its own reference.
  }

  // region MediaEngine

  override fun start(listener: MediaListener) = onEngineThread {
    release()
    this.listener = listener
    val factory = factoryFor(hotspot = hotspotAddresses() != null)
    val source = factory.createAudioSource(MediaConstraints()).also { audioSource = it }
    audioTrack = factory.createAudioTrack("audio", source)
    applyMic()

    val video = factory.createVideoSource(false).also { videoSource = it }
    videoTrack = factory.createVideoTrack("video", video).apply { addSink(localOutput) }
    startCapture()
  }

  override fun openPeerConnection() = onEngineThread {
    if (peer != null || listener == null) return@onEngineThread
    val config = PeerConnection.RTCConfiguration(emptyList()).apply {
      sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
      bundlePolicy = PeerConnection.BundlePolicy.MAXBUNDLE
      rtcpMuxPolicy = PeerConnection.RtcpMuxPolicy.REQUIRE
      tcpCandidatePolicy = PeerConnection.TcpCandidatePolicy.DISABLED
      // Keep finding candidates, so a new Wi-Fi address is picked up mid-call.
      continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
    }
    peer = currentFactory?.createPeerConnection(config, Observer(listener!!))?.apply {
      audioTrack?.let { addTrack(it, listOf(STREAM_ID)) }
      videoTrack?.let { addTrack(it, listOf(STREAM_ID)) }
    }
    startStats()
  }

  override fun createOffer(iceRestart: Boolean) = onEngineThread {
    val constraints = MediaConstraints().apply {
      if (iceRestart) mandatory.add(MediaConstraints.KeyValuePair("IceRestart", "true"))
    }
    peer?.createOffer(LocalDescription(), constraints)
  }

  override fun applyRemoteDescription(isOffer: Boolean, sdp: String) = onEngineThread {
    val connection = peer ?: return@onEngineThread
    val type = if (isOffer) SessionDescription.Type.OFFER else SessionDescription.Type.ANSWER
    connection.setRemoteDescription(object : SdpCallback("setRemoteDescription") {
      override fun onSetSuccess() = onEngineThread {
        if (peer !== connection) return@onEngineThread
        remoteDescriptionSet = true
        pendingCandidates.forEach(connection::addIceCandidate)
        pendingCandidates.clear()
        if (isOffer) connection.createAnswer(LocalDescription(), MediaConstraints())
      }
    }, SessionDescription(type, sdp))
  }

  override fun addIceCandidate(mid: String, index: Int, candidate: String) = onEngineThread {
    val ice = IceCandidate(mid, index, candidate)
    if (remoteDescriptionSet) peer?.addIceCandidate(ice) else pendingCandidates.add(ice)
  }

  override fun setMicEnabled(enabled: Boolean) = onEngineThread {
    micEnabled = enabled
    applyMic()
  }

  override fun setCameraEnabled(enabled: Boolean) = onEngineThread {
    if (videoSource == null) return@onEngineThread
    if (enabled) startCapture() else stopCapture()
  }

  override fun setAudioHeld(held: Boolean) = onEngineThread {
    audioHeld = held
    applyMic()
    remoteAudio()?.setEnabled(!held)
  }

  override fun switchCamera() = onEngineThread {
    val target = cameraNamed(front = !frontCamera) ?: return@onEngineThread
    val current = capturer ?: return@onEngineThread
    current.switchCamera(object : CameraVideoCapturer.CameraSwitchHandler {
      override fun onCameraSwitchDone(isFront: Boolean) = onEngineThread {
        frontCamera = isFront
        listener?.onCameraSwitched(isFront)
      }

      override fun onCameraSwitchError(error: String?) {
        Log.w(TAG, "switchCamera: $error")
      }
    }, target)
  }

  override fun stop() = onEngineThread { release() }

  // endregion

  private fun applyMic() {
    audioTrack?.setEnabled(micEnabled && !audioHeld)
  }

  private fun remoteAudio(): AudioTrack? =
    peer?.receivers?.firstNotNullOfOrNull { it.track() as? AudioTrack }

  private fun cameraNamed(front: Boolean): String? =
    cameras.deviceNames.firstOrNull { if (front) cameras.isFrontFacing(it) else cameras.isBackFacing(it) }

  private fun startCapture() {
    if (capturing) return
    val source = videoSource ?: return
    val owner = listener ?: return
    val name = cameraNamed(frontCamera) ?: cameras.deviceNames.firstOrNull()
      ?: return owner.onCameraUnavailable()
    frontCamera = cameras.isFrontFacing(name)
    val helper = surfaceHelper
      ?: SurfaceTextureHelper.create("camera", egl.eglBaseContext).also { surfaceHelper = it }
    capturer = cameras.createCapturer(name, CameraEvents(owner)).apply {
      initialize(helper, appContext, source.capturerObserver)
      startCapture(WIDTH, HEIGHT, FPS)
    }
    capturing = true
    owner.onCameraSwitched(frontCamera)
  }

  /** Closes the camera device itself, so the privacy indicator goes off. */
  private fun stopCapture() {
    val current = capturer ?: return
    capturer = null
    capturing = false
    try {
      current.stopCapture()
    } catch (_: InterruptedException) {
      Thread.currentThread().interrupt()
    }
    current.dispose()
  }

  /** Order matters: stop the producers, then the connection, then what both of them used. */
  private fun release() {
    statsTask?.let(handler::removeCallbacks)
    statsTask = null
    listener = null
    stopCapture()
    peer?.dispose()
    peer = null
    videoTrack?.dispose()
    videoTrack = null
    videoSource?.dispose()
    videoSource = null
    audioTrack?.dispose()
    audioTrack = null
    audioSource?.dispose()
    audioSource = null
    surfaceHelper?.dispose()
    surfaceHelper = null
    pendingCandidates.clear()
    remoteDescriptionSet = false
    micEnabled = true
    audioHeld = false
    frontCamera = true
  }

  // region Quality

  private fun startStats() {
    val task = object : Runnable {
      private var weakSamples = 0
      private var reported = false

      override fun run() {
        val connection = peer ?: return
        val next = this
        connection.getStats { report ->
          val pair = report.statsMap.values.firstOrNull {
            it.type == "candidate-pair" && it.members["nominated"] == true && it.members["state"] == "succeeded"
          }
          val rtt = (pair?.members?.get("currentRoundTripTime") as? Double) ?: 0.0
          val loss = report.statsMap.values
            .filter { it.type == "remote-inbound-rtp" }
            .maxOfOrNull { (it.members["fractionLost"] as? Double) ?: 0.0 } ?: 0.0
          handler.post {
            if (statsTask !== next) return@post
            weakSamples = if (rtt > 0.3 || loss > 0.1) (weakSamples + 1).coerceAtMost(4) else (weakSamples - 1).coerceAtLeast(0)
            // Two bad samples to show it, all clear to hide it: no flicker.
            val weak = if (reported) weakSamples > 0 else weakSamples >= 2
            if (weak != reported) {
              reported = weak
              listener?.onNetworkQuality(weak)
            }
            handler.postDelayed(next, STATS_INTERVAL_MS)
          }
        }
      }
    }
    statsTask = task
    handler.postDelayed(task, STATS_INTERVAL_MS)
  }

  // endregion
  // region WebRTC callbacks (they arrive on WebRTC's own threads)

  /** "candidate:<foundation> <component> <protocol> <priority> <address> <port> typ host ..." */
  private fun isOnHotspot(candidate: String): Boolean {
    val address = candidate.split(' ').getOrNull(4) ?: return false
    // Host candidates carry numeric addresses, so this never looks up a name.
    val parsed = runCatching { InetAddress.getByName(address) }.getOrNull() ?: return false
    return hotspotAddresses().orEmpty().contains(parsed)
  }

  private inner class Observer(private val owner: MediaListener) : PeerConnection.Observer {
    override fun onIceCandidate(candidate: IceCandidate) {
      if (factoryForHotspot && !isOnHotspot(candidate.sdp)) return
      owner.onIceCandidate(candidate.sdpMid, candidate.sdpMLineIndex, candidate.sdp)
    }

    override fun onIceConnectionChange(state: PeerConnection.IceConnectionState) {
      when (state) {
        PeerConnection.IceConnectionState.CONNECTED,
        PeerConnection.IceConnectionState.COMPLETED -> owner.onIceState(IceState.CONNECTED)
        PeerConnection.IceConnectionState.DISCONNECTED -> owner.onIceState(IceState.DISCONNECTED)
        PeerConnection.IceConnectionState.FAILED -> owner.onIceState(IceState.FAILED)
        else -> Unit
      }
    }

    override fun onTrack(transceiver: RtpTransceiver) {
      (transceiver.receiver.track() as? VideoTrack)?.addSink(remoteOutput)
    }

    override fun onSignalingChange(state: PeerConnection.SignalingState) = Unit
    override fun onIceConnectionReceivingChange(receiving: Boolean) = Unit
    override fun onIceGatheringChange(state: PeerConnection.IceGatheringState) = Unit
    override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>) = Unit
    override fun onAddStream(stream: MediaStream) = Unit
    override fun onRemoveStream(stream: MediaStream) = Unit
    override fun onDataChannel(channel: DataChannel) = Unit
    override fun onRenegotiationNeeded() = Unit
    override fun onAddTrack(receiver: RtpReceiver, streams: Array<out MediaStream>) = Unit
  }

  private inner class CameraEvents(private val owner: MediaListener) :
    CameraVideoCapturer.CameraEventsHandler {
    override fun onCameraError(error: String) = owner.onCameraUnavailable()
    override fun onCameraDisconnected() = owner.onCameraUnavailable()
    override fun onCameraFreezed(error: String) = Unit // Usually recovers by itself.
    override fun onCameraOpening(name: String) = Unit
    override fun onFirstFrameAvailable() = Unit
    override fun onCameraClosed() = Unit
  }

  private open class SdpCallback(private val step: String) : SdpObserver {
    override fun onCreateSuccess(description: SessionDescription) = Unit
    override fun onSetSuccess() = Unit
    // Not fatal by itself: the media timeout or the next ICE restart deals with it.
    override fun onCreateFailure(error: String?) = onSetFailure(error)
    override fun onSetFailure(error: String?) {
      Log.w(TAG, "$step failed: $error")
    }
  }

  /** Applies a freshly created offer or answer, then hands it over for sending. */
  private inner class LocalDescription : SdpCallback("createDescription") {
    override fun onCreateSuccess(description: SessionDescription) = onEngineThread {
      peer?.setLocalDescription(object : SdpCallback("setLocalDescription") {
        override fun onSetSuccess() = onEngineThread {
          val isOffer = description.type == SessionDescription.Type.OFFER
          listener?.onLocalDescription(isOffer, description.description)
        }
      }, description)
    }
  }

  // endregion

  companion object {
    private const val TAG = "WebRtcEngine"
    private const val STREAM_ID = "localcall"
    private const val WIDTH = 1280
    private const val HEIGHT = 720
    private const val FPS = 30
    private const val STATS_INTERVAL_MS = 2_000L

    /** Shared with the video views. Lives as long as the process. */
    val egl: EglBase by lazy { EglBase.create() }
  }
}
