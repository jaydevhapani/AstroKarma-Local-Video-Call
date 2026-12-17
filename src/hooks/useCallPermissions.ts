import {useCallback} from 'react';
import {PermissionsAndroid, Platform} from 'react-native';
import {localCall} from '@/native/localCall';
import {useErrorStore} from '@/store/errorStore';
import {useSessionStore} from '@/store/sessionStore';

const {CAMERA, RECORD_AUDIO, POST_NOTIFICATIONS} = PermissionsAndroid.PERMISSIONS;
const REQUIRED = [CAMERA, RECORD_AUDIO];

export type PermissionOutcome = 'granted' | 'denied' | 'blocked';

export async function hasCallPermissions(): Promise<boolean> {
  const results = await Promise.all(REQUIRED.map(p => PermissionsAndroid.check(p)));
  return results.every(Boolean);
}

export async function requestCallPermissions(): Promise<PermissionOutcome> {
  if (await hasCallPermissions()) {
    return 'granted';
  }
  const results = await PermissionsAndroid.requestMultiple(REQUIRED);
  const values = REQUIRED.map(p => results[p]);
  if (values.every(v => v === 'granted')) {
    return 'granted';
  }
  return values.includes('never_ask_again') ? 'blocked' : 'denied';
}

/** Optional: without it calls still work, but cannot ring while the app is in the background. */
export async function requestNotifications(): Promise<void> {
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    await PermissionsAndroid.request(POST_NOTIFICATIONS);
  }
}

/** Goes on with whatever the user was doing: answering as host, calling as client. */
function proceed() {
  const {phase} = useSessionStore.getState();
  useErrorStore.getState().clear();
  if (phase === 'INCOMING') {
    localCall.acceptCall();
  } else if (phase === 'IN_ROOM') {
    localCall.startVideoCall();
  }
}

/** Starts or answers a call, asking for camera and microphone first. */
export function useCallPermissions() {
  const callOrAnswer = useCallback(async () => {
    const outcome = await requestCallPermissions();
    if (outcome === 'granted') {
      proceed();
    } else {
      useErrorStore
        .getState()
        .show(outcome === 'blocked' ? 'PERMISSION_BLOCKED' : 'PERMISSION_DENIED');
    }
  }, []);

  /** For the way back from Android's Settings. */
  const proceedIfGranted = useCallback(async () => {
    if (await hasCallPermissions()) {
      proceed();
    }
  }, []);

  return {callOrAnswer, proceedIfGranted};
}
