package com.localcall.call

import java.util.UUID
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/** Host and client talk to each other over real WebSockets on this machine. */
class CallManagerTest {
  private val timing = CallManager.Timing(
    joinTimeoutMs = 2_000, ringTimeoutMs = 600, mediaTimeoutMs = 600, reconnectWindowMs = 1_500,
    heartbeatMs = 100, heartbeatTimeoutMs = 400, retryBackoffMs = listOf(50, 100), iceRestartRetryMs = 150,
  )
  private val phones = mutableListOf<Phone>()
  private lateinit var host: Phone
  private lateinit var client: Phone

  private fun phone(clientId: String = UUID.randomUUID().toString()) = Phone(timing, clientId).also(phones::add)

  @Before fun setUp() {
    host = phone()
    client = phone()
  }

  @After fun tearDown() = phones.forEach(Phone::dispose)

  private fun openRoom() {
    host.run { startHosting("Rohan") }
    host.awaitPhase(Phase.HOST_WAITING)
  }

  private fun Phone.join(code: String = host.session.roomId, name: String = "Asha") =
    run { connectToHost("127.0.0.1", host.session.port, code, name) }

  private fun joinRoom() {
    openRoom()
    client.join()
    client.awaitPhase(Phase.IN_ROOM)
    host.awaitPhase(Phase.IN_ROOM)
  }

  private fun ring() {
    client.run { startVideoCall() }
    host.awaitPhase(Phase.INCOMING)
  }

  private fun connectCall() {
    joinRoom()
    ring()
    host.run { acceptCall() }
    host.awaitPhase(Phase.IN_CALL)
    client.awaitPhase(Phase.IN_CALL)
  }

  // region Module 1: rooms

  @Test fun `host opens a room with a code, address and port`() {
    openRoom()
    val s = host.session
    assertTrue(s.roomId.matches(Regex("[A-Z2-9]{3}-[A-Z2-9]{3}")))
    assertEquals("127.0.0.1", s.address)
    assertTrue(s.port > 0)
    assertEquals(s.roomId, host.platform.advertised)
  }

  @Test fun `client joins and both see each other's name`() {
    joinRoom()
    assertEquals("Rohan", client.session.peerName)
    assertEquals("Asha", host.session.peerName)
  }

  @Test fun `typed code may be lower case and without dash`() {
    openRoom()
    client.join(host.session.roomId.lowercase().replace("-", ""))
    client.awaitPhase(Phase.IN_ROOM)
  }

  @Test fun `wrong code is rejected`() {
    openRoom()
    client.join("AAA-AAA")
    client.awaitError(ErrorCode.ROOM_MISMATCH)
    client.awaitPhase(Phase.IDLE)
    assertEquals(Phase.HOST_WAITING, host.session.phase)
  }

  @Test fun `guest whose app was killed in a call gets its seat back at once`() {
    client = phone("asha")
    connectCall()
    client.scheduler.sync { client.signaling.online = false } // Gone without a goodbye.
    host.awaitPhase(Phase.RECONNECTING)
    val relaunched = phone("asha")
    relaunched.join()
    relaunched.awaitPhase(Phase.IN_ROOM)
    host.awaitPhase(Phase.IN_ROOM)
    assertEquals("", host.session.callId)
    assertEquals(1, host.media.stops)
  }

  @Test fun `second guest is told the room is full`() {
    joinRoom()
    val third = phone()
    third.join(name = "Kabir")
    third.awaitError(ErrorCode.ROOM_FULL)
    assertEquals(Phase.IN_ROOM, client.session.phase)
    assertEquals("Asha", host.session.peerName)
  }

  @Test fun `nobody at the address`() {
    client.run { connectToHost("127.0.0.1", 1, "AAA-AAA", "Asha") }
    client.awaitError(ErrorCode.HOST_UNREACHABLE)
    client.awaitPhase(Phase.IDLE)
  }

  @Test fun `no local network stops both roles early`() {
    host.platform.address = null
    client.platform.address = null
    host.run { startHosting("Rohan") }
    client.run { connectToHost("10.0.0.1", 1, "AAA-AAA", "Asha") }
    host.awaitError(ErrorCode.NO_LOCAL_NETWORK)
    client.awaitError(ErrorCode.NO_LOCAL_NETWORK)
  }

  @Test fun `host stops and the client is told`() {
    joinRoom()
    host.run { stopHosting() }
    client.awaitError(ErrorCode.ROOM_CLOSED)
    client.awaitPhase(Phase.IDLE)
    assertEquals(Phase.IDLE, host.session.phase)
    assertNull(host.platform.advertised)
  }

  @Test fun `guest leaves and the room stays open for the next one`() {
    joinRoom()
    client.run { leaveRoom() }
    host.awaitPhase(Phase.HOST_WAITING)
    assertEquals("Asha", host.session.departedPeer)
    val next = phone()
    next.join(name = "Meera")
    next.awaitPhase(Phase.IN_ROOM)
    host.await("Meera") { session.peerName == "Meera" && session.departedPeer.isEmpty() }
  }

  @Test fun `server can stop and start again`() {
    repeat(3) {
      openRoom()
      host.run { stopHosting() }
      host.awaitPhase(Phase.IDLE)
    }
  }

  // endregion
  // region Module 2: calling

  @Test fun `full call with media on both sides`() {
    connectCall()
    assertTrue(host.media.peerOpen && client.media.peerOpen)
    assertTrue(client.session.callStartedAt > 0 && host.session.callStartedAt > 0)
  }

  @Test fun `host camera stays off until the call is accepted`() {
    joinRoom()
    ring()
    assertEquals(0, host.media.starts)
    assertEquals(1, client.media.starts)
  }

  @Test fun `host declines`() {
    joinRoom()
    ring()
    host.run { rejectCall() }
    client.awaitError(ErrorCode.CALL_DECLINED)
    client.awaitPhase(Phase.IN_ROOM)
    host.awaitPhase(Phase.IN_ROOM)
    assertFalse(client.media.running)
  }

  @Test fun `caller cancels while ringing`() {
    joinRoom()
    ring()
    client.run { endCall() }
    host.awaitPhase(Phase.IN_ROOM)
    assertEquals(Phase.IN_ROOM, client.session.phase)
    assertNull(client.session.lastCall)
  }

  @Test fun `nobody answers`() {
    joinRoom()
    ring()
    client.awaitError(ErrorCode.CALL_TIMEOUT)
    host.awaitPhase(Phase.IN_ROOM)
    assertFalse(client.media.running)
  }

  @Test fun `either side can hang up`() {
    connectCall()
    client.run { endCall() }
    host.awaitPhase(Phase.IN_ROOM)
    assertEquals(EndReason.LOCAL, client.session.lastCall?.reason)
    assertEquals(EndReason.REMOTE, host.session.lastCall?.reason)

    ring()
    host.run { acceptCall() }
    client.awaitPhase(Phase.IN_CALL)
    host.awaitPhase(Phase.IN_CALL)
    host.run { endCall() }
    client.awaitPhase(Phase.IN_ROOM)
    assertEquals(EndReason.REMOTE, client.session.lastCall?.reason)
  }

  @Test fun `both hang up at once`() {
    connectCall()
    client.run { endCall() }
    host.run { endCall() }
    client.awaitPhase(Phase.IN_ROOM)
    host.awaitPhase(Phase.IN_ROOM)
    assertEquals(1, client.media.stops)
    assertEquals(1, host.media.stops)
  }

  @Test fun `cancel crossing accept leaves nobody in a call`() {
    joinRoom()
    ring()
    client.run { endCall() }
    host.run { acceptCall() } // May run before or after the cancel arrives.
    host.awaitPhase(Phase.IN_ROOM)
    assertEquals(Phase.IN_ROOM, client.session.phase)
    assertFalse(host.media.running)
  }

  @Test fun `controls update both phones`() {
    connectCall()
    client.run { toggleMicrophone() }
    client.run { toggleCamera() }
    host.await("peer muted, camera off") { !session.peerMicOn && !session.peerCameraOn }
    assertFalse(client.media.micOn)
    assertFalse(client.media.cameraOn)
    client.run { toggleMicrophone() }
    client.run { toggleCamera() }
    host.await("peer back") { session.peerMicOn && session.peerCameraOn }
    client.run { switchCamera() }
    client.await("rear camera") { !session.frontCamera }
  }

  @Test fun `muting is forgotten by the next call`() {
    connectCall()
    client.run { toggleMicrophone() }
    client.run { endCall() }
    host.awaitPhase(Phase.IN_ROOM)
    ring()
    assertTrue(client.session.micOn)
    assertTrue(client.media.micOn)
  }

  @Test fun `host cannot start a call and repeated taps do nothing`() {
    joinRoom()
    host.run { startVideoCall() }
    assertEquals(Phase.IN_ROOM, host.session.phase)
    client.run { startVideoCall(); startVideoCall() }
    host.awaitPhase(Phase.INCOMING)
    host.run { acceptCall(); acceptCall() }
    client.awaitPhase(Phase.IN_CALL)
    assertEquals(1, client.media.starts)
    assertEquals(1, host.media.starts)
  }

  @Test fun `no direct path between the phones`() {
    host.media.reachable = false
    client.media.reachable = false
    joinRoom()
    ring()
    host.run { acceptCall() }
    client.awaitError(ErrorCode.ICE_FAILED)
    host.awaitError(ErrorCode.ICE_FAILED)
    client.awaitPhase(Phase.IN_ROOM)
    host.awaitPhase(Phase.IN_ROOM)
  }

  // endregion
  // region Module 4: lifecycle

  @Test fun `permission denied keeps the call ringing so access can be granted`() {
    joinRoom()
    client.platform.permissions = false
    client.run { startVideoCall() }
    client.awaitError(ErrorCode.PERMISSION_DENIED)
    assertEquals(Phase.IN_ROOM, client.session.phase)

    client.platform.permissions = true
    host.platform.permissions = false
    ring()
    host.run { acceptCall() }
    host.awaitError(ErrorCode.PERMISSION_DENIED)
    assertEquals(Phase.INCOMING, host.session.phase)
    host.platform.permissions = true
    host.run { acceptCall() }
    client.awaitPhase(Phase.IN_CALL)
  }

  @Test fun `background pauses video only and foreground restores it`() {
    connectCall()
    client.run { setAppVisible(false) }
    host.await("peer paused") { session.peerPaused }
    assertFalse(client.media.cameraOn)
    assertTrue(client.media.micOn)
    client.run { setAppVisible(true) }
    host.await("peer resumed") { !session.peerPaused }
    assertTrue(client.media.cameraOn)
  }

  @Test fun `returning to the app does not switch on a camera the user turned off`() {
    connectCall()
    client.run { toggleCamera(); setAppVisible(false); setAppVisible(true) }
    assertFalse(client.media.cameraOn)
  }

  @Test fun `audio interruption is held and released`() {
    connectCall()
    client.run { setAudioHeld(true) }
    assertTrue(client.session.audioHeld && client.media.held)
    client.run { setAudioHeld(false) }
    assertFalse(client.media.held)
  }

  @Test fun `camera failure continues as an audio call`() {
    connectCall()
    client.media.listener!!.onCameraUnavailable()
    client.awaitError(ErrorCode.CAMERA_IN_USE)
    assertEquals(Phase.IN_CALL, client.session.phase)
    host.await("peer camera off") { !session.peerCameraOn }
  }

  @Test fun `wifi drop recovers the same call`() {
    connectCall()
    val callId = client.session.callId
    client.scheduler.sync { client.signaling.online = false }
    client.awaitPhase(Phase.RECONNECTING)
    host.awaitPhase(Phase.RECONNECTING)
    assertTrue(client.session.reconnectDeadline > 0)

    client.scheduler.sync { client.signaling.online = true }
    client.awaitPhase(Phase.IN_CALL)
    host.awaitPhase(Phase.IN_CALL)
    assertEquals(callId, client.session.callId)
    assertEquals(callId, host.session.callId)
    assertTrue(client.media.iceRestarts > 0)
    assertEquals("media was never restarted from scratch", 1, client.media.starts)
    assertEquals(0L, client.session.reconnectDeadline)
  }

  @Test fun `wifi that never returns ends the call on both sides`() {
    connectCall()
    client.scheduler.sync { client.signaling.online = false }
    client.awaitError(ErrorCode.RECONNECT_FAILED)
    host.awaitError(ErrorCode.RECONNECT_FAILED)
    client.awaitPhase(Phase.IDLE)
    host.awaitPhase(Phase.HOST_WAITING)
    assertEquals(EndReason.LOST, client.session.lastCall?.reason)
    assertFalse(client.media.running || host.media.running)

    // The room is still usable.
    client.scheduler.sync { client.signaling.online = true }
    client.join()
    client.awaitPhase(Phase.IN_ROOM)
  }

  @Test fun `media loss alone triggers an ICE restart from either side`() {
    connectCall()
    host.media.listener!!.onIceState(IceState.DISCONNECTED)
    client.await("restart offer") { media.iceRestarts > 0 }
    host.awaitPhase(Phase.IN_CALL)
  }

  @Test fun `hanging up while reconnecting`() {
    connectCall()
    client.scheduler.sync { client.signaling.online = false }
    client.awaitPhase(Phase.RECONNECTING)
    client.run { endCall() }
    assertEquals(Phase.IDLE, client.session.phase)
    assertNotNull(client.session.lastCall)
    host.awaitPhase(Phase.HOST_WAITING)
  }

  @Test fun `client waiting in the room rejoins after a drop`() {
    joinRoom()
    client.scheduler.sync { client.signaling.online = false }
    client.awaitPhase(Phase.RECONNECTING)
    host.awaitPhase(Phase.HOST_WAITING)
    client.scheduler.sync { client.signaling.online = true }
    client.awaitPhase(Phase.IN_ROOM)
    host.awaitPhase(Phase.IN_ROOM)
  }

  @Test fun `drop while ringing`() {
    joinRoom()
    ring()
    client.scheduler.sync { client.signaling.online = false }
    host.awaitPhase(Phase.HOST_WAITING)
    client.awaitPhase(Phase.RECONNECTING)
    assertFalse(client.media.running)
  }

  @Test fun `host address change is announced again`() {
    openRoom()
    host.platform.address = "127.0.0.2"
    host.run { onNetworkChanged() }
    assertEquals("127.0.0.2", host.session.address)
    assertEquals(host.session.roomId, host.platform.advertised)
  }

  @Test fun `twenty calls in a row release everything`() {
    joinRoom()
    repeat(20) {
      ring()
      host.run { acceptCall() }
      client.awaitPhase(Phase.IN_CALL)
      host.awaitPhase(Phase.IN_CALL)
      (if (it % 2 == 0) client else host).run { endCall() }
      client.awaitPhase(Phase.IN_ROOM)
      host.awaitPhase(Phase.IN_ROOM)
    }
    for (phone in listOf(host, client)) {
      assertEquals(20, phone.media.starts)
      assertEquals(20, phone.media.stops)
      assertFalse(phone.media.running)
    }
  }

  @Test fun `observer added twice is notified once`() {
    var count = 0
    val observer = object : SessionObserver {
      override fun onSession(session: Session) { count++ }
    }
    host.run { addObserver(observer); addObserver(observer) }
    assertEquals(1, count)
    host.run { removeObserver(observer) }
    openRoom()
    assertEquals(1, count)
  }

  // endregion
}
