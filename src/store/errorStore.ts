import {create} from 'zustand';
import type {AppError, ErrorCode} from '@/types/errors';

type ErrorState = {
  /** Shown full screen until the user picks a way out. */
  current: AppError | null;
  /** The camera failed during a call; shown inside the call, which continues with audio. */
  cameraUnavailable: boolean;
  show: (code: ErrorCode, peerName?: string) => void;
  clear: () => void;
  clearCamera: () => void;
};

export const useErrorStore = create<ErrorState>(set => ({
  current: null,
  cameraUnavailable: false,
  show: (code, peerName = '') =>
    set(code === 'CAMERA_IN_USE' ? {cameraUnavailable: true} : {current: {code, peerName}}),
  clear: () => set({current: null}),
  clearCamera: () => set({cameraUnavailable: false}),
}));
