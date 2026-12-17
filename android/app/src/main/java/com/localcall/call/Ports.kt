package com.localcall.call

import com.localcall.signaling.SignalMessage

/*
 * The boundaries of CallManager. Everything Android- or network-specific sits behind one of
 * these, so the whole host/client conversation runs in plain JVM tests.
 */

fun interface Cancelable {
  fun cancel()
}

/** Single-threaded executor. All CallManager state is confined to it. */
interface Scheduler {
  fun post(block: () -> Unit)
  fun postDelayed(delayMs: Long, block: () -> Unit): Cancelable
  fun now(): Long
}

/** One open signaling connection to the other phone. */
interface PeerLink {
  fun send(message: SignalMessage)
  fun close()
}

interface LinkListener {
  fun onOpen(link: PeerLink)
  fun onMessage(link: PeerLink, message: SignalMessage)
  fun onClosed(link: PeerLink)
}

interface HostSignaling {
  /** Opens the server. [onReady] receives the bound port, or null if it could not start. */
  fun start(listener: LinkListener, onReady: (Int?) -> Unit)
  fun stop()
}

interface ClientSignaling {
  fun connect(host: String, port: Int, listener: LinkListener): PeerLink
}

enum class IceState { CONNECTED, DISCONNECTED, FAILED }

interface MediaListener {
  fun onLocalDescription(isOffer: Boolean, sdp: String)
  fun onIceCandidate(mid: String, index: Int, candidate: String)
  fun onIceState(state: IceState)
  fun onCameraUnavailable()
  fun onCameraSwitched(front: Boolean)
  fun onNetworkQuality(weak: Boolean)
}

interface MediaEngine {
  /** Starts microphone and camera. Must be paired with [stop]. */
  fun start(listener: MediaListener)
  fun openPeerConnection()
  fun createOffer(iceRestart: Boolean)
  fun applyRemoteDescription(isOffer: Boolean, sdp: String)
  fun addIceCandidate(mid: String, index: Int, candidate: String)
  fun setMicEnabled(enabled: Boolean)
  /** Opens or closes the camera device; the sender stays negotiated. */
  fun setCameraEnabled(enabled: Boolean)
  /** Silences both directions while another app owns the audio. */
  fun setAudioHeld(held: Boolean)
  fun switchCamera()
  /** Releases camera, microphone and peer connection. Safe to call twice. */
  fun stop()
}

interface Platform {
  fun hasCallPermissions(): Boolean
  fun localAddress(): String?
  fun advertise(hostName: String, roomId: String, port: Int)
  fun stopAdvertising()
  /** Looks for [roomId] on the network, in case the host came back with a new address. */
  fun locateRoom(roomId: String, onFound: (host: String, port: Int) -> Unit): Cancelable
}

interface SessionObserver {
  fun onSession(session: Session) {}
  fun onError(code: ErrorCode, peerName: String) {}
}
