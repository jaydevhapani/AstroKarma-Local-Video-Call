/** Reported by Kotlin (ErrorCode in call/CallModels.kt). */
export type NativeErrorCode =
  | 'NO_LOCAL_NETWORK'
  | 'HOST_UNREACHABLE'
  | 'ROOM_MISMATCH'
  | 'ROOM_FULL'
  | 'ROOM_CLOSED'
  | 'VERSION_MISMATCH'
  | 'SERVER_START_FAILED'
  | 'CALL_DECLINED'
  | 'CALL_TIMEOUT'
  | 'PERMISSION_DENIED'
  | 'CAMERA_IN_USE'
  | 'ICE_FAILED'
  | 'RECONNECT_FAILED';

/** Detected in TypeScript. */
export type AppErrorCode = 'DISCOVERY_EMPTY' | 'PERMISSION_BLOCKED';

export type ErrorCode = NativeErrorCode | AppErrorCode;

export type AppError = {code: ErrorCode; peerName: string};
