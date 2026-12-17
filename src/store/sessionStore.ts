import {create} from 'zustand';
import {IDLE_SESSION, type Session} from '@/types/session';

/**
 * A read-only mirror of the session owned by Kotlin. Nothing in TypeScript changes it directly:
 * the UI sends a command and waits for the next snapshot, so the two can never disagree.
 */
export const useSessionStore = create<Session>(() => IDLE_SESSION);

export const isInCall = (s: Session): boolean =>
  s.callId !== '' &&
  (s.phase === 'CONNECTING_MEDIA' || s.phase === 'IN_CALL' || s.phase === 'RECONNECTING');
