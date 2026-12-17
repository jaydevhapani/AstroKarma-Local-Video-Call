import {create} from 'zustand';
import {createJSONStorage, persist} from 'zustand/middleware';
import type {JoinTarget} from '@/types/session';
import {storage} from './storage';

export type Appearance = 'system' | 'light' | 'dark';
export type RecentHost = JoinTarget & {name: string};

const MAX_RECENT = 3;

type SettingsState = {
  name: string;
  onboarded: boolean;
  appearance: Appearance;
  reduceTransparency: boolean;
  startOnSpeaker: boolean;
  recentHosts: RecentHost[];
  setName: (name: string) => void;
  finishOnboarding: () => void;
  setAppearance: (appearance: Appearance) => void;
  setReduceTransparency: (on: boolean) => void;
  setStartOnSpeaker: (on: boolean) => void;
  rememberHost: (host: RecentHost) => void;
};

/** The only state that outlives the app. */
export const useSettingsStore = create<SettingsState>()(
  persist(
    set => ({
      name: '',
      onboarded: false,
      appearance: 'system',
      reduceTransparency: false,
      startOnSpeaker: true,
      recentHosts: [],
      setName: name => set({name: name.trim()}),
      finishOnboarding: () => set({onboarded: true}),
      setAppearance: appearance => set({appearance}),
      setReduceTransparency: reduceTransparency => set({reduceTransparency}),
      setStartOnSpeaker: startOnSpeaker => set({startOnSpeaker}),
      rememberHost: host =>
        set(state => ({
          recentHosts: [host, ...state.recentHosts.filter(h => h.host !== host.host)].slice(
            0,
            MAX_RECENT,
          ),
        })),
    }),
    {name: 'settings', storage: createJSONStorage(() => storage)},
  ),
);
