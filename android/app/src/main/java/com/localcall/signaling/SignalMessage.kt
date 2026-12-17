package com.localcall.signaling

import org.json.JSONException
import org.json.JSONObject

/**
 * Everything the two phones say to each other. One JSON object per WebSocket text frame.
 * Call-scoped messages carry [callId] so late messages from a finished call can be dropped.
 */
sealed class SignalMessage {
  data class Join(
    val version: Int,
    val roomId: String,
    val name: String,
    /** Random per install; lets the host recognise a returning guest. */
    val clientId: String,
    /** Set when rejoining in the middle of a call. */
    val callId: String,
  ) : SignalMessage()

  data class Joined(val name: String, val roomId: String, val callId: String) : SignalMessage()
  data class JoinRejected(val reason: String) : SignalMessage()
  object Leave : SignalMessage()
  object RoomClosed : SignalMessage()
  object Ping : SignalMessage()

  data class CallRequest(val callId: String) : SignalMessage()
  data class CallCancel(val callId: String) : SignalMessage()
  data class CallAccept(val callId: String) : SignalMessage()
  data class CallReject(val callId: String) : SignalMessage()
  data class CallEnd(val callId: String, val reason: String) : SignalMessage()

  data class Description(val callId: String, val isOffer: Boolean, val sdp: String) : SignalMessage()
  data class Candidate(val callId: String, val mid: String, val index: Int, val candidate: String) :
    SignalMessage()
  /** Host asks the client, who always makes the offers, to restart ICE. */
  data class RestartRequest(val callId: String) : SignalMessage()
  data class MediaState(
    val callId: String,
    val mic: Boolean,
    val camera: Boolean,
    val paused: Boolean,
  ) : SignalMessage()

  fun encode(): String {
    val json = JSONObject()
    when (this) {
      is Join ->
        json.put("t", "join").put("v", version).put("room", roomId).put("name", name)
          .put("client", clientId).put("call", callId)
      is Joined -> json.put("t", "joined").put("name", name).put("room", roomId).put("call", callId)
      is JoinRejected -> json.put("t", "join_rejected").put("reason", reason)
      Leave -> json.put("t", "leave")
      RoomClosed -> json.put("t", "room_closed")
      Ping -> json.put("t", "ping")
      is CallRequest -> json.put("t", "call_request").put("call", callId)
      is CallCancel -> json.put("t", "call_cancel").put("call", callId)
      is CallAccept -> json.put("t", "call_accept").put("call", callId)
      is CallReject -> json.put("t", "call_reject").put("call", callId)
      is CallEnd -> json.put("t", "call_end").put("call", callId).put("reason", reason)
      is Description ->
        json.put("t", if (isOffer) "offer" else "answer").put("call", callId).put("sdp", sdp)
      is Candidate ->
        json.put("t", "ice").put("call", callId).put("mid", mid).put("index", index)
          .put("candidate", candidate)
      is RestartRequest -> json.put("t", "restart_request").put("call", callId)
      is MediaState ->
        json.put("t", "media_state").put("call", callId).put("mic", mic).put("camera", camera)
          .put("paused", paused)
    }
    return json.toString()
  }

  companion object {
    const val PROTOCOL_VERSION = 1
    /** An SDP is a few KB. Anything far larger is not ours. */
    const val MAX_LENGTH = 256 * 1024

    /** Returns null for anything malformed: the socket is open to the whole network. */
    fun decode(text: String): SignalMessage? {
      if (text.length > MAX_LENGTH) return null
      return try {
        val j = JSONObject(text)
        val call = j.optString("call")
        when (j.getString("t")) {
          "join" ->
            Join(j.getInt("v"), j.getString("room"), j.getString("name").trim().take(40),
              j.getString("client"), call)
          "joined" -> Joined(j.getString("name").trim().take(40), j.getString("room"), call)
          "join_rejected" -> JoinRejected(j.getString("reason"))
          "leave" -> Leave
          "room_closed" -> RoomClosed
          "ping" -> Ping
          "call_request" -> CallRequest(call)
          "call_cancel" -> CallCancel(call)
          "call_accept" -> CallAccept(call)
          "call_reject" -> CallReject(call)
          "call_end" -> CallEnd(call, j.optString("reason"))
          "offer" -> Description(call, true, j.getString("sdp"))
          "answer" -> Description(call, false, j.getString("sdp"))
          "ice" ->
            Candidate(call, j.getString("mid"), j.getInt("index"), j.getString("candidate"))
          "restart_request" -> RestartRequest(call)
          "media_state" ->
            MediaState(call, j.getBoolean("mic"), j.getBoolean("camera"), j.getBoolean("paused"))
          else -> null
        }
      } catch (_: JSONException) {
        null
      }
    }
  }
}
