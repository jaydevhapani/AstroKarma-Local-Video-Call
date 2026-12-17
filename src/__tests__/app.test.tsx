import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';
import React from 'react';
import {Linking, PermissionsAndroid} from 'react-native';
import {App} from '@/app/App';
import {connectNativeEvents} from '@/native/eventBridge';
import {useConnectionStore} from '@/store/connectionStore';
import {useErrorStore} from '@/store/errorStore';
import {useSessionStore} from '@/store/sessionStore';
import {useSettingsStore} from '@/store/settingsStore';
import {IDLE_SESSION, type Session} from '@/types/session';
import {emitNative, listenerCount, nativeMock} from '../../jest/nativeMock';

const inRoom: Partial<Session> = {
  role: 'CLIENT',
  phase: 'IN_ROOM',
  peerName: 'Rohan',
  roomId: 'K7M-2QX',
  address: '192.168.1.24',
  port: 8787,
};
const inCall: Partial<Session> = {...inRoom, phase: 'IN_CALL', callId: 'c1', callStartedAt: 1};

const session = (change: Partial<Session>) =>
  act(async () => emitNative('onSession', {...IDLE_SESSION, ...change}));
const error = (code: string, peerName = 'Rohan') =>
  act(async () => emitNative('onCallError', {code, peerName}));
const press = (id: string) =>
  act(async () => {
    fireEvent.press(screen.getByTestId(id));
  });

const allPermissions = (result: string) =>
  Object.fromEntries(
    Object.values(PermissionsAndroid.PERMISSIONS).map(p => [p, result]),
  ) as Awaited<ReturnType<typeof PermissionsAndroid.requestMultiple>>;

function mockPermissions(granted: boolean, result = granted ? 'granted' : 'denied') {
  jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(granted);
  jest.spyOn(PermissionsAndroid, 'requestMultiple').mockResolvedValue(allPermissions(result));
  jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue('granted');
}

async function openApp(onboarded = true) {
  useSettingsStore.setState({name: onboarded ? 'Asha' : '', onboarded, recentHosts: []});
  await render(<App />);
  await act(async () => emitNative('onNetwork', {connected: true, address: '192.168.1.30'}));
}

beforeEach(() => {
  jest.clearAllMocks();
  useSessionStore.setState(IDLE_SESSION, true);
  useErrorStore.setState({current: null, cameraUnavailable: false});
  useConnectionStore.setState({rooms: [], lastTarget: null, network: null});
  mockPermissions(true);
});

describe('first run', () => {
  it('asks for a name, explains permissions, then opens home', async () => {
    await openApp(false);
    expect(screen.getByTestId('continue')).toBeDisabled();
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('name-input'), ' Asha ');
    });
    await press('continue');
    expect(screen.getByTestId('screen-permissions')).toBeOnTheScreen();
    await press('not-now');
    await waitFor(() => expect(screen.getByTestId('screen-home')).toBeOnTheScreen());
    expect(useSettingsStore.getState()).toMatchObject({name: 'Asha', onboarded: true});
  });
});

describe('host', () => {
  it('opens a room, shows code and address, and confirms before closing', async () => {
    await openApp();
    await press('host-room');
    expect(nativeMock.startLocalServer).toHaveBeenCalledWith('Asha');
    await session({
      role: 'HOST',
      phase: 'HOST_WAITING',
      roomId: 'K7M-2QX',
      address: '192.168.1.24',
      port: 8787,
    });
    expect(screen.getByTestId('room-code')).toHaveTextContent('K7M-2QX');
    expect(screen.getByTestId('room-address')).toHaveTextContent('192.168.1.24:8787');
    await press('stop-hosting');
    expect(nativeMock.stopLocalServer).not.toHaveBeenCalled();
    await press('confirm');
    expect(nativeMock.stopLocalServer).toHaveBeenCalled();
  });

  it('can accept or decline an incoming call', async () => {
    await openApp();
    await session({role: 'HOST', phase: 'INCOMING', callId: 'c1', peerName: 'Asha'});
    await press('accept');
    expect(nativeMock.acceptCall).toHaveBeenCalledTimes(1);
    await press('decline');
    expect(nativeMock.rejectCall).toHaveBeenCalledTimes(1);
  });

  it('is not offered "Call again", which only the client can do', async () => {
    await openApp();
    await session({
      role: 'HOST',
      phase: 'IN_ROOM',
      peerName: 'Asha',
      lastCallPeer: 'Asha',
      lastCallReason: 'REMOTE',
      lastCallDurationMs: 728_000,
    });
    expect(screen.getByText('You talked for 12 min 8 s.')).toBeOnTheScreen();
    expect(screen.queryByTestId('call-again')).toBeNull();
    await press('done');
    expect(nativeMock.clearLastCall).toHaveBeenCalled();
  });
});

describe('client', () => {
  it('finds a room, joins and calls', async () => {
    await openApp();
    await press('join-room');
    expect(nativeMock.startDiscovery).toHaveBeenCalledTimes(1);
    await act(async () =>
      emitNative('onRooms', [{name: 'Rohan', roomId: 'K7M-2QX', host: '192.168.1.24', port: 8787}]),
    );
    await press('room-K7M-2QX');
    expect(nativeMock.connectToHost).toHaveBeenCalledWith('192.168.1.24', 8787, 'K7M-2QX', 'Asha');
    await session({...inRoom, phase: 'JOINING'});
    expect(screen.getByTestId('screen-joining')).toBeOnTheScreen();
    expect(nativeMock.stopDiscovery).toHaveBeenCalled();
    await session(inRoom);
    expect(useSettingsStore.getState().recentHosts[0]).toMatchObject({
      name: 'Rohan',
      host: '192.168.1.24',
    });
    await press('start-call');
    expect(nativeMock.startVideoCall).toHaveBeenCalledTimes(1);
  });

  it('checks a typed address before connecting', async () => {
    await openApp();
    await press('join-room');
    await press('type-address');
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('address-input'), '192.168.1');
    });
    await press('join');
    expect(screen.getByText('Use four numbers, like 192.168.1.24')).toBeOnTheScreen();
    expect(nativeMock.connectToHost).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('address-input'), '192.168.1.24');
    });
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('code-input'), 'k7m2qx');
    });
    await press('join');
    expect(nativeMock.connectToHost).toHaveBeenCalledWith('192.168.1.24', 8787, 'K7M-2QX', 'Asha');
  });

  it('returns to the typed address when the code is wrong', async () => {
    await openApp();
    useConnectionStore.setState({
      lastTarget: {host: '192.168.1.24', port: 8787, roomId: 'AAA-AAA'},
    });
    await error('ROOM_MISMATCH');
    await press('error-primary');
    expect(screen.getByTestId('address-input')).toHaveDisplayValue('192.168.1.24:8787');
    expect(screen.getByText(/code doesn’t match this room/)).toBeOnTheScreen();
  });
});

describe('during a call', () => {
  it('wires every control to native', async () => {
    await openApp();
    await session(inCall);
    await press('toggle-mic');
    await press('toggle-camera');
    await press('switch-camera');
    await press('toggle-speaker');
    await press('end-call');
    expect(nativeMock.toggleMicrophone).toHaveBeenCalledTimes(1);
    expect(nativeMock.toggleCamera).toHaveBeenCalledTimes(1);
    expect(nativeMock.switchCamera).toHaveBeenCalledTimes(1);
    expect(nativeMock.toggleSpeaker).toHaveBeenCalledTimes(1);
    expect(nativeMock.endCall).toHaveBeenCalledTimes(1);
  });

  it('stays on the call while reconnecting and recovers', async () => {
    await openApp();
    await session(inCall);
    await session({...inCall, phase: 'RECONNECTING', reconnectDeadline: Date.now() + 30_000});
    expect(screen.getByText('Reconnecting…')).toBeOnTheScreen();
    await session(inCall);
    expect(screen.queryByTestId('call-notice')).toBeNull();
    expect(screen.getByTestId('screen-in-call')).toBeOnTheScreen();
  });

  it('continues with audio when the camera is taken', async () => {
    await openApp();
    await session({...inCall, cameraOn: false});
    await error('CAMERA_IN_USE');
    expect(screen.getByText('Another app has your camera')).toBeOnTheScreen();
    expect(screen.getByTestId('screen-in-call')).toBeOnTheScreen();
    await act(async () => {
      fireEvent.press(screen.getByText('Continue with audio'));
    });
    expect(screen.queryByTestId('call-notice')).toBeNull();
  });
});

describe('errors', () => {
  it('declined: can call again', async () => {
    await openApp();
    await session(inRoom);
    await error('CALL_DECLINED');
    expect(screen.getByText('Rohan declined')).toBeOnTheScreen();
    await press('error-primary');
    expect(nativeMock.startVideoCall).toHaveBeenCalledTimes(1);
  });

  it('permission denied, then granted', async () => {
    mockPermissions(false);
    await openApp();
    await session(inRoom);
    await press('start-call');
    expect(screen.getByTestId('screen-error-PERMISSION_DENIED')).toBeOnTheScreen();
    expect(nativeMock.startVideoCall).not.toHaveBeenCalled();
    mockPermissions(true);
    await press('error-primary');
    expect(nativeMock.startVideoCall).toHaveBeenCalledTimes(1);
  });

  it('permission blocked leads to Settings', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    mockPermissions(false, 'never_ask_again');
    await openApp();
    await session(inRoom);
    await press('start-call');
    expect(screen.getByTestId('screen-error-PERMISSION_BLOCKED')).toBeOnTheScreen();
    await press('error-primary');
    expect(openSettings).toHaveBeenCalled();
  });

  it('no Wi-Fi clears itself when Wi-Fi returns', async () => {
    await openApp();
    await act(async () => emitNative('onNetwork', {connected: false, address: ''}));
    await press('join-room');
    expect(screen.getByTestId('screen-error-NO_LOCAL_NETWORK')).toBeOnTheScreen();
    await act(async () => emitNative('onNetwork', {connected: true, address: '192.168.1.30'}));
    expect(screen.getByTestId('screen-home')).toBeOnTheScreen();
  });

  it('a dropped call can be rejoined', async () => {
    await openApp();
    const target = {host: '192.168.1.24', port: 8787, roomId: 'K7M-2QX'};
    useConnectionStore.setState({lastTarget: target});
    await session({lastCallReason: 'LOST', lastCallPeer: 'Rohan'});
    await error('RECONNECT_FAILED');
    await press('error-primary');
    expect(nativeMock.connectToHost).toHaveBeenCalledWith('192.168.1.24', 8787, 'K7M-2QX', 'Asha');
  });

  it('finding no rooms offers another search', async () => {
    await openApp();
    await error('DISCOVERY_EMPTY', '');
    await press('error-primary');
    expect(screen.getByTestId('screen-find-host')).toBeOnTheScreen();
  });

  it('a new incoming call replaces an old error', async () => {
    await openApp();
    await session({role: 'HOST', phase: 'IN_ROOM', peerName: 'Asha'});
    await error('RECONNECT_FAILED', 'Asha');
    await session({role: 'HOST', phase: 'INCOMING', callId: 'c2', peerName: 'Asha'});
    expect(screen.getByTestId('screen-incoming')).toBeOnTheScreen();
  });
});

describe('listeners', () => {
  it('subscribes once however often it is asked, and cleans up', async () => {
    const stop = connectNativeEvents();
    connectNativeEvents();
    expect(listenerCount('onSession')).toBe(1);
    stop();
    expect(listenerCount('onSession')).toBe(0);

    await openApp();
    expect(listenerCount('onSession')).toBe(1);
    await screen.unmount();
    expect(listenerCount('onSession')).toBe(0);
  });
});
