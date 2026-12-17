package com.localcall.call

enum class Role { NONE, HOST, CLIENT }

/** Every state the app can be in. The UI picks its screen from this value. */
enum class Phase {
  IDLE,
  /** Host: server is starting. */
  HOST_STARTING,
  /** Host: room is open and nobody is in it. */
  HOST_WAITING,
  /** Client: opening the socket and joining the room. */
  JOINING,
  /** Both: peer is present, no call. */
  IN_ROOM,
  /** Client: ringing the host. */
  OUTGOING,
  /** Host: being called. */
  INCOMING,
  /** Both: call accepted, media path is being negotiated. */
  CONNECTING_MEDIA,
  IN_CALL,
  /** Signaling or media dropped; waiting for it to come back. */
  RECONNECTING,
}

/** Stable codes shared with TypeScript (src/types/errors.ts). */
enum class ErrorCode {
  NO_LOCAL_NETWORK,
  HOST_UNREACHABLE,
  ROOM_MISMATCH,
  ROOM_FULL,
  ROOM_CLOSED,
  VERSION_MISMATCH,
  SERVER_START_FAILED,
  CALL_DECLINED,
  CALL_TIMEOUT,
  PERMISSION_DENIED,
  CAMERA_IN_USE,
  ICE_FAILED,
  RECONNECT_FAILED,
}

enum class EndReason { LOCAL, REMOTE, LOST }

data class CallSummary(val peerName: String, val durationMs: Long, val reason: EndReason)

/** Immutable snapshot of the session. It is the only thing the UI ever sees. */
data class Session(
  val role: Role = Role.NONE,
  val phase: Phase = Phase.IDLE,
  val roomId: String = "",
  val address: String = "",
  val port: Int = 0,
  val peerName: String = "",
  /** Host only: name of the guest who just left, for the "Asha left" message. */
  val departedPeer: String = "",
  val callId: String = "",
  /** Wall-clock ms; 0 until media first connects. */
  val callStartedAt: Long = 0,
  /** Wall-clock ms at which reconnecting gives up; 0 when healthy. */
  val reconnectDeadline: Long = 0,
  val micOn: Boolean = true,
  val cameraOn: Boolean = true,
  val frontCamera: Boolean = true,
  val speakerOn: Boolean = true,
  val peerMicOn: Boolean = true,
  val peerCameraOn: Boolean = true,
  val peerPaused: Boolean = false,
  /** Another app (usually a phone call) owns the audio. */
  val audioHeld: Boolean = false,
  val weakNetwork: Boolean = false,
  val lastCall: CallSummary? = null,
) {
  val hasCall get() = callId.isNotEmpty()
  /** True while microphone/camera may be running. */
  val mediaActive get() = hasCall && phase != Phase.INCOMING
}
