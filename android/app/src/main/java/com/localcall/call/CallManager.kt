package com.localcall.call

import com.localcall.signaling.SignalMessage
import java.util.UUID

/**
 * Owns the session: one state machine for both roles.
 *
 * Every public method and every callback runs on [scheduler]'s thread, so there are no locks.
 * A command that makes no sense in the current phase is ignored, which makes double taps and
 * crossed messages (cancel vs. accept, both sides hanging up) harmless.
 */
class CallManager(
  private val scheduler: Scheduler,
  private val hostSignaling: HostSignaling,
  private val clientSignaling: ClientSignaling,
  private val media: MediaEngine,
  private val platform: Platform,
  /** Same for every launch of one install, so a guest whose app died gets its seat back at once. */
  private val clientId: String = UUID.randomUUID().toString(),
  private val timing: Timing = Timing(),
) {
  data class Timing(
    val joinTimeoutMs: Long = 8_000,
    val ringTimeoutMs: Long = 45_000,
    val mediaTimeoutMs: Long = 15_000,
    val reconnectWindowMs: Long = 30_000,
    val heartbeatMs: Long = 3_000,
    val heartbeatTimeoutMs: Long = 9_000,
    val retryBackoffMs: List<Long> = listOf(500, 1_000, 2_000, 3_000),
    val iceRestartRetryMs: Long = 6_000,
  )

  private val observers = LinkedHashSet<SessionObserver>()

  var session = Session()
    private set

  private var myName = ""
  private var link: PeerLink? = null
  /** True once the peer has joined over [link]; a socket that is still connecting does not count. */
  private var linkReady = false
  /** Host: which guest holds the room's only seat. */
  private var guestId = ""
  private var lastHeardAt = 0L
  private var iceUp = false
  private var appVisible = true
  private var retryCount = 0

  private var heartbeat: Cancelable? = null
  private var joinTimer: Cancelable? = null
  private var ringTimer: Cancelable? = null
  private var mediaTimer: Cancelable? = null
  private var reconnectTimer: Cancelable? = null
  private var retryTimer: Cancelable? = null
  private var iceRestartTimer: Cancelable? = null
  private var roomLocator: Cancelable? = null

  // region Observing

  fun addObserver(observer: SessionObserver) {
    if (observers.add(observer)) observer.onSession(session)
  }

  fun removeObserver(observer: SessionObserver) {
    observers.remove(observer)
  }

  private fun update(change: Session.() -> Session) {
    val next = session.change()
    if (next == session) return
    session = next
    observers.toList().forEach { it.onSession(next) }
  }

  private fun fail(code: ErrorCode, peerName: String = session.peerName) {
    observers.toList().forEach { it.onError(code, peerName) }
  }

  // endregion
  // region Host commands

  fun startHosting(name: String) {
    if (session.phase != Phase.IDLE) return
    val address = platform.localAddress() ?: return fail(ErrorCode.NO_LOCAL_NETWORK)
    myName = name
    val roomId = RoomCode.generate()
    update { Session(Role.HOST, Phase.HOST_STARTING, roomId, address) }
    hostSignaling.start(hostListener) { port ->
      if (session.phase != Phase.HOST_STARTING || session.roomId != roomId) return@start
      if (port == null) {
        reset()
        fail(ErrorCode.SERVER_START_FAILED)
      } else {
        update { copy(phase = Phase.HOST_WAITING, port = port) }
        platform.advertise(name, roomId, port)
      }
    }
  }

  fun stopHosting() {
    if (session.role != Role.HOST) return
    endActiveCallQuietly()
    link?.send(SignalMessage.RoomClosed)
    reset()
  }

  fun acceptCall() {
    if (session.phase != Phase.INCOMING) return
    // Stay in INCOMING: the caller keeps ringing while the user grants access.
    if (!platform.hasCallPermissions()) return fail(ErrorCode.PERMISSION_DENIED)
    ringTimer?.cancel()
    update { copy(phase = Phase.CONNECTING_MEDIA) }
    startMedia()
    media.openPeerConnection()
    link?.send(SignalMessage.CallAccept(session.callId))
    startMediaTimer()
  }

  fun rejectCall() {
    if (session.phase != Phase.INCOMING) return
    link?.send(SignalMessage.CallReject(session.callId))
    finishCall(EndReason.LOCAL)
  }

  // endregion
  // region Client commands

  fun connectToHost(host: String, port: Int, roomId: String, name: String) {
    if (session.phase != Phase.IDLE) return
    if (platform.localAddress() == null) return fail(ErrorCode.NO_LOCAL_NETWORK)
    myName = name
    update { Session(Role.CLIENT, Phase.JOINING, roomId, host, port) }
    joinTimer = scheduler.postDelayed(timing.joinTimeoutMs) { abandonJoin(ErrorCode.HOST_UNREACHABLE) }
    openLink()
  }

  fun startVideoCall() {
    if (session.role != Role.CLIENT || session.phase != Phase.IN_ROOM) return
    if (!platform.hasCallPermissions()) return fail(ErrorCode.PERMISSION_DENIED)
    val callId = UUID.randomUUID().toString()
    update { freshCall(callId).copy(phase = Phase.OUTGOING) }
    startMedia()
    link?.send(SignalMessage.CallRequest(callId))
    ringTimer = scheduler.postDelayed(timing.ringTimeoutMs) {
      link?.send(SignalMessage.CallCancel(callId))
      finishCall(EndReason.LOCAL)
      fail(ErrorCode.CALL_TIMEOUT)
    }
  }

  fun leaveRoom() {
    if (session.role != Role.CLIENT) return
    endActiveCallQuietly()
    link?.send(SignalMessage.Leave)
    reset()
  }

  // endregion
  // region Commands for both roles

  /** Hangs up, or cancels a call that is still ringing. */
  fun endCall() {
    if (!session.hasCall) return
    if (session.phase == Phase.INCOMING) return rejectCall()
    val message =
      if (session.phase == Phase.OUTGOING) SignalMessage.CallCancel(session.callId)
      else SignalMessage.CallEnd(session.callId, "hangup")
    link?.send(message)
    finishCall(EndReason.LOCAL)
  }

  fun toggleMicrophone() {
    if (!session.mediaActive) return
    update { copy(micOn = !micOn) }
    media.setMicEnabled(session.micOn)
    sendMediaState()
  }

  fun toggleCamera() {
    if (!session.mediaActive) return
    update { copy(cameraOn = !cameraOn) }
    applyCamera()
    sendMediaState()
  }

  fun switchCamera() {
    if (session.mediaActive && session.cameraOn) media.switchCamera()
  }

  fun toggleSpeaker() = update { copy(speakerOn = !speakerOn) }

  fun setDefaultSpeaker(on: Boolean) {
    if (!session.hasCall) update { copy(speakerOn = on) }
  }

  /** Forgets the finished call once its summary screen is dismissed. */
  fun clearLastCall() = update { copy(lastCall = null, departedPeer = "") }

  // endregion
  // region Signals from Android

  /** Video stops in the background (Android blocks the camera there); audio carries on. */
  fun setAppVisible(visible: Boolean) {
    if (appVisible == visible) return
    appVisible = visible
    if (session.mediaActive) {
      applyCamera()
      sendMediaState()
    }
  }

  fun setAudioHeld(held: Boolean) {
    if (session.audioHeld == held) return
    update { copy(audioHeld = held) }
    if (session.mediaActive) media.setAudioHeld(held)
  }

  /** Wi-Fi came, went or changed. */
  fun onNetworkChanged() {
    val address = platform.localAddress()
    if (session.role == Role.HOST && session.port != 0 && address != null && address != session.address) {
      update { copy(address = address) }
      // The server listens on every interface; only the announcement is stale.
      platform.stopAdvertising()
      platform.advertise(myName, session.roomId, session.port)
    }
    // Do not sit out the backoff when the network is already back.
    if (address != null && session.phase == Phase.RECONNECTING && session.role == Role.CLIENT && link == null) {
      retryCount = 0
      scheduleRetry(0)
    }
  }

  // endregion
  // region Host signaling

  private val hostListener = object : LinkListener {
    override fun onOpen(link: PeerLink) = Unit // Nothing until it joins.

    override fun onMessage(link: PeerLink, message: SignalMessage) {
      if (message is SignalMessage.Join) return onGuestJoin(link, message)
      if (link === this@CallManager.link) onPeerMessage(message)
    }

    override fun onClosed(link: PeerLink) {
      if (link === this@CallManager.link) onLinkLost()
    }
  }

  private fun onGuestJoin(newLink: PeerLink, join: SignalMessage.Join) {
    val rejection = when {
      join.version != SignalMessage.PROTOCOL_VERSION -> ErrorCode.VERSION_MISMATCH
      !RoomCode.matches(join.roomId, session.roomId) -> ErrorCode.ROOM_MISMATCH
      guestId.isNotEmpty() && guestId != join.clientId -> ErrorCode.ROOM_FULL
      else -> null
    }
    if (rejection != null) {
      newLink.send(SignalMessage.JoinRejected(rejection.name))
      newLink.close()
      return
    }

    // A returning guest replaces its old socket, which may not have noticed it is dead.
    val stale = link
    adoptLink(newLink)
    if (stale !== newLink) stale?.close()
    guestId = join.clientId

    val resumes = session.hasCall && session.callId == join.callId
    if (session.hasCall && !resumes) finishCall(EndReason.LOST)
    newLink.send(SignalMessage.Joined(myName, session.roomId, if (resumes) session.callId else ""))
    update { copy(peerName = join.name, departedPeer = "") }
    if (resumes) {
      sendMediaState()
      checkCallHealth()
    } else {
      update { copy(phase = Phase.IN_ROOM) }
    }
  }

  // endregion
  // region Client signaling

  private val clientListener = object : LinkListener {
    override fun onOpen(link: PeerLink) {
      if (link !== this@CallManager.link) return
      link.send(
        SignalMessage.Join(
          SignalMessage.PROTOCOL_VERSION, session.roomId, myName, clientId, session.callId)
      )
    }

    override fun onMessage(link: PeerLink, message: SignalMessage) {
      if (link !== this@CallManager.link) return
      when (message) {
        is SignalMessage.Joined -> onJoined(message)
        is SignalMessage.JoinRejected -> onJoinRejected(message)
        else -> onPeerMessage(message)
      }
    }

    override fun onClosed(link: PeerLink) {
      if (link === this@CallManager.link) onLinkLost()
    }
  }

  private fun openLink() {
    link = clientSignaling.connect(session.address, session.port, clientListener)
  }

  private fun onJoined(message: SignalMessage.Joined) {
    joinTimer?.cancel()
    stopRetrying()
    link?.let(::adoptLink)
    val resumes = session.hasCall && message.callId == session.callId
    if (session.hasCall && !resumes) {
      // The host gave up on the call while we were away, but the room is still there.
      finishCall(EndReason.LOST)
    }
    update { copy(peerName = message.name, roomId = message.roomId) }
    if (resumes) {
      sendMediaState()
      // Candidates sent while offline were lost, so renegotiate even if media looks alive.
      media.createOffer(iceRestart = true)
      checkCallHealth()
    } else {
      clearReconnect()
      update { copy(phase = Phase.IN_ROOM, reconnectDeadline = 0) }
    }
  }

  private fun onJoinRejected(message: SignalMessage.JoinRejected) {
    val code = ErrorCode.entries.find { it.name == message.reason } ?: ErrorCode.HOST_UNREACHABLE
    abandonJoin(code)
  }

  private fun abandonJoin(code: ErrorCode) {
    val peerName = session.peerName
    if (session.hasCall) finishCall(EndReason.LOST)
    reset()
    fail(code, peerName)
  }

  // endregion
  // region Messages inside a room

  private fun onPeerMessage(message: SignalMessage) {
    lastHeardAt = scheduler.now()
    when (message) {
      is SignalMessage.CallRequest -> onCallRequest(message)
      is SignalMessage.CallAccept -> if (isCurrent(message.callId)) onCallAccepted()
      is SignalMessage.CallReject ->
        if (isCurrent(message.callId) && session.phase == Phase.OUTGOING) {
          finishCall(EndReason.REMOTE)
          fail(ErrorCode.CALL_DECLINED)
        }
      is SignalMessage.CallCancel -> if (isCurrent(message.callId)) finishCall(EndReason.REMOTE)
      is SignalMessage.CallEnd ->
        if (isCurrent(message.callId)) {
          finishCall(EndReason.REMOTE)
          if (message.reason == ErrorCode.ICE_FAILED.name) fail(ErrorCode.ICE_FAILED)
        }
      is SignalMessage.Description ->
        if (isCurrent(message.callId) && session.mediaActive) {
          media.applyRemoteDescription(message.isOffer, message.sdp)
        }
      is SignalMessage.Candidate ->
        if (isCurrent(message.callId) && session.mediaActive) {
          media.addIceCandidate(message.mid, message.index, message.candidate)
        }
      is SignalMessage.RestartRequest ->
        if (isCurrent(message.callId) && session.role == Role.CLIENT) media.createOffer(iceRestart = true)
      is SignalMessage.MediaState ->
        if (isCurrent(message.callId)) {
          update { copy(peerMicOn = message.mic, peerCameraOn = message.camera, peerPaused = message.paused) }
        }
      SignalMessage.Leave -> onGuestLeft()
      SignalMessage.RoomClosed -> if (session.role == Role.CLIENT) abandonJoin(ErrorCode.ROOM_CLOSED)
      else -> Unit
    }
  }

  private fun isCurrent(callId: String) = callId.isNotEmpty() && callId == session.callId

  private fun onCallRequest(message: SignalMessage.CallRequest) {
    if (session.role != Role.HOST || session.phase != Phase.IN_ROOM || message.callId.isEmpty()) {
      link?.send(SignalMessage.CallReject(message.callId))
      return
    }
    update { freshCall(message.callId).copy(phase = Phase.INCOMING) }
    // The caller normally cancels first; this covers a lost cancel.
    ringTimer = scheduler.postDelayed(timing.ringTimeoutMs + 5_000) { finishCall(EndReason.REMOTE) }
  }

  private fun onCallAccepted() {
    if (session.phase != Phase.OUTGOING) return
    ringTimer?.cancel()
    update { copy(phase = Phase.CONNECTING_MEDIA) }
    media.openPeerConnection()
    media.createOffer(iceRestart = false)
    sendMediaState()
    startMediaTimer()
  }

  private fun onGuestLeft() {
    if (session.role != Role.HOST) return
    if (session.hasCall) finishCall(EndReason.REMOTE)
    releaseSeat()
  }

  /** Host: opens the room to somebody else. */
  private fun releaseSeat() {
    val name = session.peerName
    dropLink()
    guestId = ""
    update { copy(phase = Phase.HOST_WAITING, peerName = "", departedPeer = name) }
  }

  // endregion
  // region Media

  private fun startMedia() {
    iceUp = false
    media.start(mediaListenerFor(session.callId))
    // Preferences can already differ from the defaults when the app is in the background.
    if (!appVisible) applyCamera()
    if (session.audioHeld) media.setAudioHeld(true)
  }

  /** Bound to one call, so a late callback from the previous call cannot touch this one. */
  private fun mediaListenerFor(callId: String) = object : MediaListener {
    private fun guarded(block: () -> Unit) = scheduler.post { if (isCurrent(callId)) block() }

    override fun onLocalDescription(isOffer: Boolean, sdp: String) = guarded {
      link?.send(SignalMessage.Description(callId, isOffer, sdp))
    }

    override fun onIceCandidate(mid: String, index: Int, candidate: String) = guarded {
      link?.send(SignalMessage.Candidate(callId, mid, index, candidate))
    }

    override fun onIceState(state: IceState) = guarded { handleIceState(state) }

    override fun onCameraUnavailable() = guarded {
      if (!session.cameraOn || !appVisible) return@guarded
      update { copy(cameraOn = false) }
      applyCamera()
      sendMediaState()
      fail(ErrorCode.CAMERA_IN_USE)
    }

    override fun onCameraSwitched(front: Boolean) = guarded { update { copy(frontCamera = front) } }

    override fun onNetworkQuality(weak: Boolean) = guarded { update { copy(weakNetwork = weak) } }
  }

  private fun handleIceState(state: IceState) {
    iceUp = state == IceState.CONNECTED
    when (session.phase) {
      Phase.CONNECTING_MEDIA -> when (state) {
        IceState.CONNECTED -> {
          mediaTimer?.cancel()
          update { copy(phase = Phase.IN_CALL, callStartedAt = scheduler.now()) }
          sendMediaState()
        }
        IceState.FAILED -> giveUpOnMedia()
        IceState.DISCONNECTED -> Unit
      }
      Phase.IN_CALL, Phase.RECONNECTING -> checkCallHealth()
      else -> Unit
    }
  }

  private fun startMediaTimer() {
    mediaTimer?.cancel()
    mediaTimer = scheduler.postDelayed(timing.mediaTimeoutMs) { giveUpOnMedia() }
  }

  private fun giveUpOnMedia() {
    link?.send(SignalMessage.CallEnd(session.callId, ErrorCode.ICE_FAILED.name))
    finishCall(EndReason.LOST)
    fail(ErrorCode.ICE_FAILED)
  }

  private fun applyCamera() = media.setCameraEnabled(session.cameraOn && appVisible)

  private fun sendMediaState() {
    if (!session.hasCall) return
    link?.send(
      SignalMessage.MediaState(session.callId, session.micOn, session.cameraOn, paused = !appVisible)
    )
  }

  // endregion
  // region Connection health

  private fun adoptLink(newLink: PeerLink) {
    link = newLink
    linkReady = true
    lastHeardAt = scheduler.now()
    heartbeat?.cancel()
    beat()
  }

  /** TCP can take minutes to notice a vanished Wi-Fi, so both sides ping. */
  private fun beat() {
    heartbeat = scheduler.postDelayed(timing.heartbeatMs) {
      val current = link ?: return@postDelayed
      if (scheduler.now() - lastHeardAt > timing.heartbeatTimeoutMs) {
        current.close()
        onLinkLost()
      } else {
        current.send(SignalMessage.Ping)
        beat()
      }
    }
  }

  private fun dropLink() {
    heartbeat?.cancel()
    val old = link
    linkReady = false
    link = null // First, so the resulting onClosed is recognised as ours and ignored.
    old?.close()
  }

  private fun onLinkLost() {
    dropLink()
    when (session.phase) {
      Phase.JOINING -> abandonJoin(ErrorCode.HOST_UNREACHABLE)
      Phase.RECONNECTING -> if (session.role == Role.CLIENT) scheduleRetry()
      Phase.INCOMING, Phase.OUTGOING -> {
        finishCall(EndReason.LOST)
        onLinkLostInRoom()
      }
      Phase.IN_ROOM -> onLinkLostInRoom()
      Phase.CONNECTING_MEDIA, Phase.IN_CALL -> {
        mediaTimer?.cancel()
        beginReconnect()
      }
      else -> Unit
    }
  }

  private fun onLinkLostInRoom() {
    if (session.role == Role.HOST) releaseSeat() else beginReconnect()
  }

  private fun beginReconnect() {
    if (session.phase != Phase.RECONNECTING) {
      val deadline = scheduler.now() + timing.reconnectWindowMs
      update { copy(phase = Phase.RECONNECTING, reconnectDeadline = deadline) }
      reconnectTimer = scheduler.postDelayed(timing.reconnectWindowMs) { giveUpReconnecting() }
    }
    if (session.role == Role.CLIENT && link == null) {
      retryCount = 0
      scheduleRetry()
      roomLocator = roomLocator ?: platform.locateRoom(session.roomId) { host, port ->
        if (session.phase == Phase.RECONNECTING && link == null &&
          (host != session.address || port != session.port)) {
          update { copy(address = host, port = port) }
          scheduleRetry(0)
        }
      }
    }
  }

  private fun scheduleRetry(delayMs: Long? = null) {
    retryTimer?.cancel()
    val backoff = timing.retryBackoffMs
    val delay = delayMs ?: backoff[retryCount.coerceAtMost(backoff.lastIndex)]
    retryCount++
    retryTimer = scheduler.postDelayed(delay) {
      if (session.phase == Phase.RECONNECTING && link == null) openLink()
    }
  }

  private fun stopRetrying() {
    retryTimer?.cancel()
    roomLocator?.cancel()
    roomLocator = null
  }

  /** A call is healthy only when signaling and media are both up. */
  private fun checkCallHealth() {
    if (linkReady && iceUp) {
      clearReconnect()
      update {
        copy(
          phase = Phase.IN_CALL,
          reconnectDeadline = 0,
          callStartedAt = if (callStartedAt == 0L) scheduler.now() else callStartedAt,
        )
      }
      return
    }
    beginReconnect()
    if (linkReady) restartIce()
  }

  private fun restartIce() {
    iceRestartTimer?.cancel()
    if (session.role == Role.CLIENT) media.createOffer(iceRestart = true)
    else link?.send(SignalMessage.RestartRequest(session.callId))
    iceRestartTimer = scheduler.postDelayed(timing.iceRestartRetryMs) {
      if (session.phase == Phase.RECONNECTING && session.hasCall && linkReady && !iceUp) restartIce()
    }
  }

  private fun clearReconnect() {
    reconnectTimer?.cancel()
    iceRestartTimer?.cancel()
    stopRetrying()
  }

  private fun giveUpReconnecting() {
    if (session.phase != Phase.RECONNECTING) return
    val peerName = session.peerName
    if (session.hasCall) {
      link?.send(SignalMessage.CallEnd(session.callId, "lost"))
      finishCall(EndReason.LOST)
    } else {
      reset()
    }
    fail(ErrorCode.RECONNECT_FAILED, peerName)
  }

  // endregion
  // region Teardown

  private fun Session.freshCall(id: String) = copy(
    callId = id, callStartedAt = 0, micOn = true, cameraOn = true, frontCamera = true,
    peerMicOn = true, peerCameraOn = true, peerPaused = false, weakNetwork = false, lastCall = null,
  )

  /** The only way a call ends. Releases media, then settles in whatever room is left. */
  private fun finishCall(reason: EndReason) {
    if (!session.hasCall) return
    ringTimer?.cancel()
    mediaTimer?.cancel()
    clearReconnect()
    if (session.mediaActive) media.stop()
    iceUp = false

    val ended = session
    val summary =
      if (ended.callStartedAt == 0L) null
      else CallSummary(ended.peerName, scheduler.now() - ended.callStartedAt, reason)
    update {
      copy(phase = if (linkReady) Phase.IN_ROOM else phase, callId = "", callStartedAt = 0,
        reconnectDeadline = 0, weakNetwork = false, lastCall = summary)
    }
    if (!linkReady && ended.phase == Phase.RECONNECTING) {
      // Hung up or gave up while offline: there is no room to go back to.
      if (ended.role == Role.HOST) releaseSeat() else reset()
    }
  }

  private fun endActiveCallQuietly() {
    if (!session.hasCall) return
    link?.send(SignalMessage.CallEnd(session.callId, "hangup"))
    finishCall(EndReason.LOCAL)
  }

  private fun reset() {
    joinTimer?.cancel()
    clearReconnect()
    dropLink()
    if (session.role == Role.HOST) {
      platform.stopAdvertising()
      hostSignaling.stop()
    }
    guestId = ""
    update { Session(speakerOn = speakerOn, audioHeld = audioHeld, lastCall = lastCall) }
  }

  // endregion
}
