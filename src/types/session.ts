import type {NativeRoom, NativeSession} from '@/native/specs/NativeLocalCall';

export type Role = 'NONE' | 'HOST' | 'CLIENT';

/** Same values as Phase in call/CallModels.kt. */
export type Phase =
  | 'IDLE'
  | 'HOST_STARTING'
  | 'HOST_WAITING'
  | 'JOINING'
  | 'IN_ROOM'
  | 'OUTGOING'
  | 'INCOMING'
  | 'CONNECTING_MEDIA'
  | 'IN_CALL'
  | 'RECONNECTING';

export type Session = Omit<NativeSession, 'role' | 'phase' | 'lastCallReason'> & {
  role: Role;
  phase: Phase;
  lastCallReason: '' | 'LOCAL' | 'REMOTE' | 'LOST';
};

export type Room = NativeRoom;

export type JoinTarget = {host: string; port: number; roomId: string};

export const IDLE_SESSION: Session = {
  role: 'NONE',
  phase: 'IDLE',
  roomId: '',
  address: '',
  port: 0,
  peerName: '',
  departedPeer: '',
  callId: '',
  callStartedAt: 0,
  reconnectDeadline: 0,
  micOn: true,
  cameraOn: true,
  frontCamera: true,
  speakerOn: true,
  peerMicOn: true,
  peerCameraOn: true,
  peerPaused: false,
  audioHeld: false,
  weakNetwork: false,
  lastCallPeer: '',
  lastCallDurationMs: 0,
  lastCallReason: '',
};
