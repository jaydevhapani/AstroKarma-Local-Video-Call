import type {IconName} from '@/components';
import type {ErrorCode} from '@/types/errors';

/** Ways out of an error. ErrorScreen carries them out. */
export type ErrorAction =
  | 'home'
  | 'room'
  | 'search'
  | 'editAddress'
  | 'fixCode'
  | 'retryJoin'
  | 'retryHost'
  | 'callAgain'
  | 'allow'
  | 'openAppSettings'
  | 'openWifi';

export type ErrorContent = {
  icon: IconName;
  title: string;
  body: string;
  tips?: string[];
  /** Tips that have to be followed in order. */
  ordered?: boolean;
  primary: {label: string; action: ErrorAction};
  secondary: {label: string; action: ErrorAction};
};

const HOME = {label: 'Back to home', action: 'home'} as const;
const ROOM = {label: 'Back to room', action: 'room'} as const;
const CALL_AGAIN = {label: 'Call again', action: 'callAgain'} as const;

/** One place for every error message. Each says what happened and what to do next. */
export function describeError(code: ErrorCode, peerName: string): ErrorContent {
  const peer = peerName || 'The other person';
  switch (code) {
    case 'NO_LOCAL_NETWORK':
      return {
        icon: 'wifiOff',
        title: 'You’re not on Wi-Fi',
        body: 'LocalCall needs a local network. It doesn’t have to have internet.',
        tips: ['Join the same Wi-Fi as the other phone', 'Or turn on a hotspot on one phone'],
        primary: {label: 'Open Wi-Fi settings', action: 'openWifi'},
        secondary: HOME,
      };
    case 'DISCOVERY_EMPTY':
      return {
        icon: 'host',
        title: 'No rooms found',
        body: 'We looked for 15 seconds and didn’t find an open room.',
        tips: [
          'The other phone shows “Your room is open”',
          'Both phones are on the same Wi-Fi',
          'Guest Wi-Fi often blocks this. Try a hotspot',
        ],
        primary: {label: 'Search again', action: 'search'},
        secondary: {label: 'Type an address', action: 'editAddress'},
      };
    case 'HOST_UNREACHABLE':
      return {
        icon: 'phone',
        title: 'Can’t reach that phone',
        body: 'Nothing answered. The room may be closed, or the address may have changed.',
        primary: {label: 'Try again', action: 'retryJoin'},
        secondary: {label: 'Check the address', action: 'editAddress'},
      };
    case 'ROOM_MISMATCH':
      return {
        icon: 'lock',
        title: 'That code doesn’t match',
        body: 'We reached the phone, but its room has a different code. Codes change each time a room opens.',
        primary: {label: 'Check the code', action: 'fixCode'},
        secondary: {label: 'Search for rooms', action: 'search'},
      };
    case 'ROOM_FULL':
      return {
        icon: 'lock',
        title: 'This room is full',
        body: 'Someone else is already connected. A room holds two people.',
        primary: {label: 'Try again', action: 'retryJoin'},
        secondary: {label: 'Pick another room', action: 'search'},
      };
    case 'ROOM_CLOSED':
      return {
        icon: 'host',
        title: `${peer} closed the room`,
        body: `You’ve been disconnected. Ask ${peerName || 'them'} to open a new room.`,
        primary: {label: 'Find a room', action: 'search'},
        secondary: HOME,
      };
    case 'VERSION_MISMATCH':
      return {
        icon: 'phone',
        title: 'The apps don’t match',
        body: 'The two phones have different versions of LocalCall. Install the same version on both.',
        primary: HOME,
        secondary: {label: 'Pick another room', action: 'search'},
      };
    case 'SERVER_START_FAILED':
      return {
        icon: 'host',
        title: 'Your room couldn’t open',
        body: 'Android didn’t let LocalCall open a connection. Trying again usually works.',
        primary: {label: 'Try again', action: 'retryHost'},
        secondary: HOME,
      };
    case 'CALL_DECLINED':
      return {
        icon: 'hangUp',
        title: `${peer} declined`,
        body: 'You’re still in the room, so you can call again.',
        primary: CALL_AGAIN,
        secondary: ROOM,
      };
    case 'CALL_TIMEOUT':
      return {
        icon: 'clock',
        title: `${peer} didn’t answer`,
        body: 'The call rang for 45 seconds.',
        primary: CALL_AGAIN,
        secondary: ROOM,
      };
    case 'PERMISSION_DENIED':
      return {
        icon: 'videoOff',
        title: 'We can’t start the call yet',
        body: 'LocalCall needs your camera and microphone so you can see and hear each other.',
        primary: {label: 'Allow access', action: 'allow'},
        secondary: {label: 'Not now', action: 'room'},
      };
    case 'PERMISSION_BLOCKED':
      return {
        icon: 'lock',
        title: 'Turn on access in Settings',
        body: 'Camera or microphone is off for LocalCall, and Android won’t let us ask again.',
        tips: [
          'Tap Permissions',
          'Set Camera and Microphone to Allow',
          'Come back here and we’ll pick up where you left off',
        ],
        ordered: true,
        primary: {label: 'Open Settings', action: 'openAppSettings'},
        secondary: {label: 'Not now', action: 'room'},
      };
    case 'CAMERA_IN_USE':
      return {
        icon: 'videoOff',
        title: 'Another app has your camera',
        body: 'Close the other app, then try again.',
        primary: CALL_AGAIN,
        secondary: ROOM,
      };
    case 'ICE_FAILED':
      return {
        icon: 'videoOff',
        title: 'Video can’t connect',
        body: 'You’re both in the room, but this Wi-Fi blocks video between phones.',
        tips: [
          'Turn on a hotspot on one phone',
          'Connect the other phone to it, then open a new room',
        ],
        ordered: true,
        primary: ROOM,
        secondary: {label: 'Open Wi-Fi settings', action: 'openWifi'},
      };
    case 'RECONNECT_FAILED':
      return {
        icon: 'wifiOff',
        title: 'The connection dropped',
        body: `We couldn’t reach ${peerName || 'the other phone'} for 30 seconds.`,
        tips: ['Check that both phones are on the same Wi-Fi'],
        primary: {label: 'Reconnect', action: 'retryJoin'},
        secondary: HOME,
      };
  }
}
