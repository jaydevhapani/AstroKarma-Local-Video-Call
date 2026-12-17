import {useIsFocused} from '@react-navigation/native';
import {useEffect} from 'react';
import {localCall} from '@/native/localCall';
import {useConnectionStore} from '@/store/connectionStore';
import {useErrorStore} from '@/store/errorStore';
import type {Room} from '@/types/session';

export const DISCOVERY_TIMEOUT_MS = 15_000;

/** Looks for rooms while the screen is focused, and says so when none turn up. */
export function useRoomDiscovery(): Room[] {
  const focused = useIsFocused();
  const rooms = useConnectionStore(s => s.rooms);
  const searching = focused && rooms.length === 0;

  useEffect(() => {
    if (!focused) {
      return;
    }
    localCall.startDiscovery();
    return () => localCall.stopDiscovery();
  }, [focused]);

  useEffect(() => {
    if (!searching) {
      return;
    }
    const timer = setTimeout(
      () => useErrorStore.getState().show('DISCOVERY_EMPTY'),
      DISCOVERY_TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [searching]);

  return rooms;
}
