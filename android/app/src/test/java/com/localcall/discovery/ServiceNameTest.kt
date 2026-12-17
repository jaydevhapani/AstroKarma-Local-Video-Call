package com.localcall.discovery

import com.localcall.call.RoomCode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ServiceNameTest {
  @Test fun `name and room survive discovery`() {
    assertEquals("Rohan" to "K7M-2QX", RoomDiscovery.decodeName(RoomDiscovery.encodeName("Rohan", "K7M-2QX")))
    assertEquals("Rohan" to "K7M-2QX", RoomDiscovery.decodeName("K7M-2QX|Rohan (2)"))
    assertEquals("a b" to "K7M-2QX", RoomDiscovery.decodeName(RoomDiscovery.encodeName("a|b", "K7M-2QX")))
  }

  @Test fun `long multi-byte names fit the mDNS limit`() {
    val encoded = RoomDiscovery.encodeName("👨‍👩‍👧 રોહનભાઈ પટેલ અમદાવાદવાળા", "K7M-2QX")
    assertTrue(encoded.toByteArray().size <= 63)
  }

  @Test fun `other services are skipped`() {
    assertNull(RoomDiscovery.decodeName("Printer"))
    assertNull(RoomDiscovery.decodeName("AB|Rohan"))
  }

  @Test fun `generated codes are valid and not repeated`() {
    val codes = List(500) { RoomCode.generate() }
    assertTrue(codes.all { it.matches(Regex("[A-HJKMNP-Z2-9]{3}-[A-HJKMNP-Z2-9]{3}")) })
    assertEquals(500, codes.toSet().size)
  }
}
