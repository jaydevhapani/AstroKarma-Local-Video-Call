import type {CodegenTypes, TurboModule} from 'react-native';
import {TurboModuleRegistry} from 'react-native';

/** Mirrors call/CallModels.kt. Codegen needs plain types here; src/types narrows the strings. */
export type NativeSession = {
  role: string;
  phase: string;
  roomId: string;
  address: string;
  port: CodegenTypes.Int32;
  peerName: string;
  departedPeer: string;
  callId: string;
  callStartedAt: CodegenTypes.Double;
  reconnectDeadline: CodegenTypes.Double;
  micOn: boolean;
  cameraOn: boolean;
  frontCamera: boolean;
  speakerOn: boolean;
  peerMicOn: boolean;
  peerCameraOn: boolean;
  peerPaused: boolean;
  audioHeld: boolean;
  weakNetwork: boolean;
  lastCallPeer: string;
  lastCallDurationMs: CodegenTypes.Double;
  /** LOCAL, REMOTE or LOST; empty when there is no finished call to show. */
  lastCallReason: string;
};

export type NativeRoom = {
  name: string;
  roomId: string;
  host: string;
  port: CodegenTypes.Int32;
};

export type NativeCallError = {code: string; peerName: string};

export type NativeNetwork = {connected: boolean; address: string};

export interface Spec extends TurboModule {
  /** Begins sending events, starting with the current state. Call after subscribing. */
  attach(): void;

  startLocalServer(hostName: string): void;
  stopLocalServer(): void;
  acceptCall(): void;
  rejectCall(): void;

  startDiscovery(): void;
  stopDiscovery(): void;
  connectToHost(ip: string, port: CodegenTypes.Int32, roomId: string, name: string): void;
  leaveRoom(): void;
  startVideoCall(): void;

  endCall(): void;
  switchCamera(): void;
  toggleMicrophone(): void;
  toggleCamera(): void;
  toggleSpeaker(): void;
  setDefaultSpeaker(enabled: boolean): void;
  clearLastCall(): void;

  copyToClipboard(text: string): void;

  readonly onSession: CodegenTypes.EventEmitter<NativeSession>;
  readonly onCallError: CodegenTypes.EventEmitter<NativeCallError>;
  readonly onRooms: CodegenTypes.EventEmitter<NativeRoom[]>;
  readonly onNetwork: CodegenTypes.EventEmitter<NativeNetwork>;
}

export default TurboModuleRegistry.getEnforcing<Spec>('LocalCall');
