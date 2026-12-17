import {useConnectionStore} from '@/store/connectionStore';
import {useErrorStore} from '@/store/errorStore';
import {useSessionStore} from '@/store/sessionStore';
import {useSettingsStore} from '@/store/settingsStore';
import type {ErrorCode} from '@/types/errors';
import type {Phase, Session} from '@/types/session';
import Native from './specs/NativeLocalCall';

/** A new attempt makes the previous error irrelevant. */
const CLEARS_ERROR: ReadonlySet<Phase> = new Set([
  'HOST_STARTING',
  'JOINING',
  'OUTGOING',
  'INCOMING',
  'CONNECTING_MEDIA',
]);

function onSession(next: Session) {
  const previous = useSessionStore.getState();
  if (next.phase !== previous.phase && CLEARS_ERROR.has(next.phase)) {
    useErrorStore.getState().clear();
  }
  if (!next.callId || next.cameraOn) {
    useErrorStore.getState().clearCamera();
  }
  if (next.role === 'CLIENT' && next.phase === 'IN_ROOM' && previous.phase === 'JOINING') {
    useSettingsStore.getState().rememberHost({
      name: next.peerName,
      host: next.address,
      port: next.port,
      roomId: next.roomId,
    });
  }
  useSessionStore.setState(next, true);
}

let disconnect: (() => void) | null = null;

/**
 * The single subscription to native events. Components read stores and never subscribe themselves,
 * so remounting a screen cannot add a listener. Calling this twice is safe.
 */
export function connectNativeEvents(): () => void {
  if (disconnect) {
    return disconnect;
  }
  const subscriptions = [
    Native.onSession(session => onSession(session as Session)),
    Native.onCallError(({code, peerName}) =>
      useErrorStore.getState().show(code as ErrorCode, peerName),
    ),
    Native.onRooms(rooms => useConnectionStore.setState({rooms: [...rooms]})),
    Native.onNetwork(network => useConnectionStore.setState({network})),
  ];
  Native.attach();
  disconnect = () => {
    subscriptions.forEach(s => s.remove());
    disconnect = null;
  };
  return disconnect;
}
