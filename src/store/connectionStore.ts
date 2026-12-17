import {create} from 'zustand';
import type {JoinTarget, Room} from '@/types/session';

type ConnectionState = {
  /** null until Android has reported the network for the first time. */
  network: {connected: boolean; address: string} | null;
  rooms: Room[];
  /** What the last join attempt aimed at, for "Try again". */
  lastTarget: JoinTarget | null;
};

export const useConnectionStore = create<ConnectionState>(() => ({
  network: null,
  rooms: [],
  lastTarget: null,
}));
