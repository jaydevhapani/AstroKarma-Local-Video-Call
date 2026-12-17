import type {Spec} from '@/native/specs/NativeLocalCall';

/** Stands in for the Kotlin module: records commands and lets a test send events. */
type Handler = (payload: any) => void;
const handlers: Record<string, Set<Handler>> = {};

const event = (name: string) => (handler: Handler) => {
  (handlers[name] ??= new Set()).add(handler);
  return {remove: () => handlers[name]!.delete(handler)};
};

const commands = [
  'attach',
  'startLocalServer',
  'stopLocalServer',
  'acceptCall',
  'rejectCall',
  'startDiscovery',
  'stopDiscovery',
  'connectToHost',
  'leaveRoom',
  'startVideoCall',
  'endCall',
  'switchCamera',
  'toggleMicrophone',
  'toggleCamera',
  'toggleSpeaker',
  'setDefaultSpeaker',
  'clearLastCall',
  'copyToClipboard',
] as const;

export const nativeMock = {
  ...Object.fromEntries(commands.map(name => [name, jest.fn()])),
  onSession: event('onSession'),
  onCallError: event('onCallError'),
  onRooms: event('onRooms'),
  onNetwork: event('onNetwork'),
} as unknown as {[K in keyof Spec]: Spec[K] & jest.Mock};

export const emitNative = (name: string, payload: unknown) =>
  [...(handlers[name] ?? [])].forEach(handler => handler(payload));

export const listenerCount = (name: string) => handlers[name]?.size ?? 0;
