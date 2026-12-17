package com.localcall.signaling

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class SignalMessageTest {
  @Test fun `every message survives a round trip`() {
    listOf(
      SignalMessage.Join(1, "K7M-2QX", "આશા 👋", "client", "call"),
      SignalMessage.Joined("Rohan", "K7M-2QX", ""),
      SignalMessage.JoinRejected("ROOM_FULL"),
      SignalMessage.CallRequest("c"), SignalMessage.CallCancel("c"), SignalMessage.CallAccept("c"),
      SignalMessage.CallReject("c"), SignalMessage.CallEnd("c", "hangup"),
      SignalMessage.Description("c", true, "v=0\r\no=- 1 \"x\"\r\n"),
      SignalMessage.Description("c", false, "v=0\r\n"),
      SignalMessage.Candidate("c", "0", 1, "candidate:1 1 udp 1 192.168.1.2 5000 typ host"),
      SignalMessage.RestartRequest("c"), SignalMessage.MediaState("c", true, false, true),
    ).forEach { assertEquals(it, SignalMessage.decode(it.encode())) }
    listOf(SignalMessage.Leave, SignalMessage.RoomClosed, SignalMessage.Ping)
      .forEach { assertEquals(it, SignalMessage.decode(it.encode())) }
  }

  @Test fun `garbage from the network is ignored`() {
    listOf("", "hello", "[]", "{}", """{"t":"nope"}""", """{"t":"offer"}""", """{"t":"join","v":"x"}""",
      """{"t":"ping","x":"${"a".repeat(SignalMessage.MAX_LENGTH)}"}""",
    ).forEach { assertNull(it.take(30), SignalMessage.decode(it)) }
  }
}
