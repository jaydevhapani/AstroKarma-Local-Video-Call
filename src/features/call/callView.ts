import type {IconName} from '@/components';
import type {Session} from '@/types/session';
import {formatTimer} from '@/utils/format';

export type CallView = {
  status: string;
  tone: 'good' | 'warning';
  notice: {icon: IconName; title: string; body: string} | null;
  hint: {icon: IconName; text: string} | null;
  /** False when the other side sends no picture, so an avatar takes its place. */
  showRemoteVideo: boolean;
};

/**
 * What the call screen says. Several things can be wrong at once; only the one that matters most
 * gets the notice: the connection first, then your own audio, then the other person.
 */
export function describeCall(s: Session, cameraUnavailable: boolean, now: number): CallView {
  const connected = s.callStartedAt > 0;
  const view: CallView = {
    status: connected ? formatTimer(now - s.callStartedAt) : 'Connecting…',
    tone: 'good',
    notice: null,
    hint: null,
    showRemoteVideo: connected && s.peerCameraOn && !s.peerPaused,
  };

  if (s.phase === 'RECONNECTING') {
    const seconds = Math.max(0, Math.ceil((s.reconnectDeadline - now) / 1000));
    return {
      ...view,
      status: 'Connection lost',
      tone: 'warning',
      notice: {
        icon: 'wifiOff',
        title: 'Reconnecting…',
        body: `The connection dropped. The call ends in ${seconds} seconds if it doesn’t come back.`,
      },
    };
  }
  if (s.audioHeld) {
    return {
      ...view,
      status: 'On hold',
      tone: 'warning',
      notice: {
        icon: 'phone',
        title: 'Audio paused',
        body: 'Another call or app is using the sound. LocalCall audio comes back when it ends.',
      },
    };
  }
  if (cameraUnavailable) {
    return {
      ...view,
      notice: {
        icon: 'videoOff',
        title: 'Another app has your camera',
        body: 'Close the other app, then try again. You can also continue with audio only.',
      },
    };
  }
  if (connected && s.peerPaused) {
    return {
      ...view,
      notice: {
        icon: 'pause',
        title: `${s.peerName}’s video is paused`,
        body: `${s.peerName} switched to another app. You can still hear each other.`,
      },
    };
  }
  if (connected && s.weakNetwork) {
    return {
      ...view,
      status: 'Weak connection',
      tone: 'warning',
      hint: {icon: 'wifi', text: 'Video may look blurry. Move closer to the router or hotspot.'},
    };
  }
  if (connected && !s.peerMicOn) {
    return {...view, hint: {icon: 'micOff', text: `${s.peerName} is muted`}};
  }
  return view;
}
