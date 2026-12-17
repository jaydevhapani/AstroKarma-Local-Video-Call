package com.localcall.call

import java.util.UUID
import com.localcall.signaling.SignalMessage
import com.localcall.signaling.SignalingClient
import com.localcall.signaling.SignalingServer
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.junit.Assert.fail

/** The real threading contract (one thread, delayed tasks) without Android's Looper. */
class TestScheduler : Scheduler {
  private val executor = Executors.newSingleThreadScheduledExecutor()

  override fun post(block: () -> Unit) {
    if (!executor.isShutdown) executor.execute(block)
  }

  override fun postDelayed(delayMs: Long, block: () -> Unit): Cancelable {
    val task = executor.schedule(block, delayMs, TimeUnit.MILLISECONDS)
    return Cancelable { task.cancel(false) }
  }

  override fun now() = System.currentTimeMillis()

  fun <T> sync(block: () -> T): T = executor.submit(block).get(5, TimeUnit.SECONDS)

  fun shutdown() = executor.shutdownNow()
}

/** Connects as soon as offer and answer have crossed, like WebRTC on a healthy LAN. */
class FakeMedia : MediaEngine {
  @Volatile var listener: MediaListener? = null
  @Volatile var reachable = true
  @Volatile var starts = 0
  @Volatile var stops = 0
  @Volatile var iceRestarts = 0
  @Volatile var micOn = true
  @Volatile var cameraOn = true
  @Volatile var held = false
  var peerOpen = false
  val running get() = listener != null

  override fun start(listener: MediaListener) {
    this.listener = listener
    starts++
    micOn = true
    cameraOn = true
  }

  override fun openPeerConnection() {
    peerOpen = true
  }

  override fun createOffer(iceRestart: Boolean) {
    if (iceRestart) iceRestarts++
    listener?.onLocalDescription(true, "offer")
    listener?.onIceCandidate("0", 0, "candidate")
  }

  override fun applyRemoteDescription(isOffer: Boolean, sdp: String) {
    if (isOffer) listener?.onLocalDescription(false, "answer")
    if (reachable) listener?.onIceState(IceState.CONNECTED)
  }

  override fun addIceCandidate(mid: String, index: Int, candidate: String) = Unit
  override fun setMicEnabled(enabled: Boolean) { micOn = enabled }
  override fun setCameraEnabled(enabled: Boolean) { cameraOn = enabled }
  override fun setAudioHeld(held: Boolean) { this.held = held }
  override fun switchCamera() { listener?.onCameraSwitched(false) }

  override fun stop() {
    stops++
    listener = null
    peerOpen = false
  }
}

class FakePlatform : Platform {
  @Volatile var permissions = true
  @Volatile var address: String? = "127.0.0.1"
  @Volatile var advertised: String? = null

  override fun hasCallPermissions() = permissions
  override fun localAddress() = address
  override fun advertise(hostName: String, roomId: String, port: Int) { advertised = roomId }
  override fun stopAdvertising() { advertised = null }
  override fun locateRoom(roomId: String, onFound: (String, Int) -> Unit) = Cancelable {}
}

/** Real sockets behind a switch that can be turned off, like walking out of Wi-Fi range. */
class FlakyClientSignaling(private val real: ClientSignaling, private val scheduler: Scheduler) : ClientSignaling {
  private val open = mutableListOf<PeerLink>()
  var online = true
    set(value) {
      field = value
      if (!value) {
        open.forEach { it.close() }
        open.clear()
      }
    }

  override fun connect(host: String, port: Int, listener: LinkListener): PeerLink {
    if (online) return real.connect(host, port, listener).also(open::add)
    val dead = object : PeerLink {
      override fun send(message: SignalMessage) = Unit
      override fun close() = Unit
    }
    scheduler.post { listener.onClosed(dead) }
    return dead
  }
}

/** One phone: real CallManager and real sockets, fake camera and fake Android. */
class Phone(timing: CallManager.Timing, clientId: String = UUID.randomUUID().toString()) : SessionObserver {
  val scheduler = TestScheduler()
  val media = FakeMedia()
  val platform = FakePlatform()
  val signaling = FlakyClientSignaling(SignalingClient(scheduler, 1_000), scheduler)
  val calls = CallManager(scheduler, SignalingServer(scheduler, preferredPort = 0), signaling, media, platform, clientId, timing)
  val errors = java.util.concurrent.CopyOnWriteArrayList<ErrorCode>()
  val phases = java.util.concurrent.CopyOnWriteArrayList<Phase>()

  init {
    scheduler.sync { calls.addObserver(this) }
  }

  override fun onSession(session: Session) {
    if (phases.lastOrNull() != session.phase) phases.add(session.phase)
  }

  override fun onError(code: ErrorCode, peerName: String) {
    errors.add(code)
  }

  val session get() = scheduler.sync { calls.session }

  fun run(block: CallManager.() -> Unit) = scheduler.sync { calls.block() }

  fun await(what: String, timeoutMs: Long = 5_000, condition: Phone.() -> Boolean) {
    val end = System.currentTimeMillis() + timeoutMs
    while (System.currentTimeMillis() < end) {
      if (condition()) return
      Thread.sleep(5)
    }
    fail("Timed out waiting for: $what. phase=${session.phase} errors=$errors history=$phases")
  }

  fun awaitPhase(phase: Phase, timeoutMs: Long = 5_000) =
    await("phase $phase", timeoutMs) { session.phase == phase }

  fun awaitError(code: ErrorCode) = await("error $code") { code in errors }

  fun dispose() {
    run { if (session.role == Role.HOST) stopHosting() else leaveRoom() }
    scheduler.shutdown()
  }
}
