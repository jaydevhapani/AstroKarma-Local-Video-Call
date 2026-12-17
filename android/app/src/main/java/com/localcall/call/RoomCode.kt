package com.localcall.call

import java.security.SecureRandom

object RoomCode {
  /** No 0/O, 1/I/L: the code gets read aloud and typed by hand. */
  private const val ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
  private val random = SecureRandom()

  fun generate(): String {
    val raw = String(CharArray(6) { ALPHABET[random.nextInt(ALPHABET.length)] })
    return "${raw.take(3)}-${raw.drop(3)}"
  }

  /** "k7m 2qx", "K7M2QX" and "K7M-2QX" are the same room. */
  fun normalize(input: String): String = input.uppercase().filter(Char::isLetterOrDigit)

  fun matches(a: String, b: String): Boolean = normalize(a) == normalize(b)
}
