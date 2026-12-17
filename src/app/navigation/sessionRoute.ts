import type {AppError} from '@/types/errors';
import type {Session} from '@/types/session';
import type {RootStackParamList} from './types';

export type SessionRoute = Extract<
  keyof RootStackParamList,
  'HostLobby' | 'Joining' | 'ClientRoom' | 'Calling' | 'Incoming' | 'InCall' | 'CallEnded' | 'Error'
>;

/**
 * Which screen the session calls for, or null when the user is free to browse.
 *
 * Keeping this a pure function means a call can never be on one screen while its state says
 * another, whatever order events arrive in.
 */
export function sessionRoute(session: Session, error: AppError | null): SessionRoute | null {
  const live =
    session.callId !== '' && session.phase !== 'INCOMING' && session.phase !== 'OUTGOING';
  if (live) {
    return 'InCall';
  }
  if (error) {
    return 'Error';
  }
  switch (session.phase) {
    case 'INCOMING':
      return 'Incoming';
    case 'OUTGOING':
      return 'Calling';
    case 'JOINING':
      return 'Joining';
    default:
      break;
  }
  // A LOST call has already been explained by its error screen.
  if (session.lastCallReason === 'LOCAL' || session.lastCallReason === 'REMOTE') {
    return 'CallEnded';
  }
  if (session.role === 'HOST') {
    return 'HostLobby';
  }
  return session.role === 'CLIENT' ? 'ClientRoom' : null;
}
