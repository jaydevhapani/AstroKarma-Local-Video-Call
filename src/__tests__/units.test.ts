import {sessionRoute} from '@/app/navigation/sessionRoute';
import {describeCall} from '@/features/call/callView';
import {describeError} from '@/features/errors/catalogue';
import {scaleFor} from '@/theme/responsive';
import type {ErrorCode} from '@/types/errors';
import {IDLE_SESSION, type Session} from '@/types/session';
import {formatRoomCode, isRoomCode, parseAddress} from '@/utils/address';
import {formatDuration, formatTimer, initialOf} from '@/utils/format';

const session = (change: Partial<Session>): Session => ({...IDLE_SESSION, ...change});

describe('parseAddress', () => {
  it.each([
    ['192.168.1.24', {host: '192.168.1.24', port: 8787}],
    [' 192.168.1.24:9000 ', {host: '192.168.1.24', port: 9000}],
    ['10.0.0.1:65535', {host: '10.0.0.1', port: 65535}],
  ])('accepts %s', (input, expected) => expect(parseAddress(input)).toEqual(expected));

  it.each([
    '',
    '192.168.1',
    '192.168.1.256',
    '192.168.1.1:0',
    '192.168.1.1:70000',
    'a.b.c.d',
    '1.2.3.4:',
  ])('rejects "%s"', input => expect(parseAddress(input)).toBeNull());
});

describe('room code', () => {
  it('is formatted while typing', () => {
    expect(formatRoomCode('k7')).toBe('K7');
    expect(formatRoomCode('k7m2')).toBe('K7M-2');
    expect(formatRoomCode('k7m 2qx extra')).toBe('K7M-2QX');
  });
  it('is complete at six characters', () => {
    expect(isRoomCode('K7M-2QX')).toBe(true);
    expect(isRoomCode('K7M-2Q')).toBe(false);
  });
});

describe('format', () => {
  it('shows the call timer', () => {
    expect(formatTimer(0)).toBe('00:00');
    expect(formatTimer(252_000)).toBe('04:12');
    expect(formatTimer(3_852_000)).toBe('1:04:12');
    expect(formatTimer(-500)).toBe('00:00');
  });
  it('describes a duration', () => {
    expect(formatDuration(8_000)).toBe('8 s');
    expect(formatDuration(728_000)).toBe('12 min 8 s');
    expect(formatDuration(3_600_000)).toBe('1 h');
  });
  it('takes a whole character as initial', () => {
    expect(initialOf(' asha')).toBe('A');
    expect(initialOf('👋 hi')).toBe('👋');
    expect(initialOf('')).toBe('?');
  });
});

describe('scaleFor', () => {
  it('ignores rotation and is clamped', () => {
    expect(scaleFor(390, 844)).toBe(1);
    expect(scaleFor(844, 390)).toBe(1);
    expect(scaleFor(320, 640)).toBe(0.84);
    expect(scaleFor(1200, 1920)).toBe(1.2);
  });
});

describe('sessionRoute', () => {
  const error = {code: 'CALL_DECLINED' as const, peerName: 'Rohan'};

  it.each<[string, Partial<Session>, string | null]>([
    ['idle', {}, null],
    ['host waiting', {role: 'HOST', phase: 'HOST_WAITING'}, 'HostLobby'],
    ['host with guest', {role: 'HOST', phase: 'IN_ROOM'}, 'HostLobby'],
    ['host ringing', {role: 'HOST', phase: 'INCOMING', callId: 'c'}, 'Incoming'],
    ['client joining', {role: 'CLIENT', phase: 'JOINING'}, 'Joining'],
    ['client in room', {role: 'CLIENT', phase: 'IN_ROOM'}, 'ClientRoom'],
    ['client reconnecting without a call', {role: 'CLIENT', phase: 'RECONNECTING'}, 'ClientRoom'],
    ['client ringing', {role: 'CLIENT', phase: 'OUTGOING', callId: 'c'}, 'Calling'],
    ['media connecting', {role: 'HOST', phase: 'CONNECTING_MEDIA', callId: 'c'}, 'InCall'],
    ['in call', {role: 'CLIENT', phase: 'IN_CALL', callId: 'c'}, 'InCall'],
    ['call reconnecting', {role: 'CLIENT', phase: 'RECONNECTING', callId: 'c'}, 'InCall'],
    ['after hanging up', {role: 'CLIENT', phase: 'IN_ROOM', lastCallReason: 'LOCAL'}, 'CallEnded'],
    [
      'after a lost call',
      {role: 'HOST', phase: 'HOST_WAITING', lastCallReason: 'LOST'},
      'HostLobby',
    ],
  ])('%s', (_, change, expected) => expect(sessionRoute(session(change), null)).toBe(expected));

  it('shows errors over everything except a live call', () => {
    expect(sessionRoute(session({}), error)).toBe('Error');
    expect(sessionRoute(session({phase: 'INCOMING', callId: 'c'}), error)).toBe('Error');
    expect(sessionRoute(session({phase: 'IN_CALL', callId: 'c'}), error)).toBe('InCall');
  });
});

describe('describeCall', () => {
  const now = 1_000_000;
  const live = session({
    phase: 'IN_CALL',
    callId: 'c',
    peerName: 'Asha',
    callStartedAt: now - 252_000,
  });

  it('shows the timer when all is well', () => {
    expect(describeCall(live, false, now)).toEqual({
      status: '04:12',
      tone: 'good',
      notice: null,
      hint: null,
      showRemoteVideo: true,
    });
  });
  it('counts down while reconnecting, ahead of other problems', () => {
    const view = describeCall(
      {...live, phase: 'RECONNECTING', reconnectDeadline: now + 23_400, audioHeld: true},
      true,
      now,
    );
    expect(view.notice?.title).toBe('Reconnecting…');
    expect(view.notice?.body).toContain('24 seconds');
  });
  it('explains each interruption', () => {
    expect(describeCall({...live, audioHeld: true}, false, now).notice?.title).toBe('Audio paused');
    expect(describeCall({...live, peerPaused: true}, false, now).notice?.title).toBe(
      'Asha’s video is paused',
    );
    expect(describeCall(live, true, now).notice?.title).toBe('Another app has your camera');
    expect(describeCall({...live, weakNetwork: true}, false, now).hint).not.toBeNull();
    expect(describeCall({...live, peerMicOn: false}, false, now).hint?.text).toBe('Asha is muted');
  });
  it('replaces the picture when the other camera is off', () => {
    expect(describeCall({...live, peerCameraOn: false}, false, now).showRemoteVideo).toBe(false);
  });
});

describe('error catalogue', () => {
  const codes: ErrorCode[] = [
    'NO_LOCAL_NETWORK',
    'HOST_UNREACHABLE',
    'ROOM_MISMATCH',
    'ROOM_FULL',
    'ROOM_CLOSED',
    'VERSION_MISMATCH',
    'SERVER_START_FAILED',
    'CALL_DECLINED',
    'CALL_TIMEOUT',
    'PERMISSION_DENIED',
    'PERMISSION_BLOCKED',
    'CAMERA_IN_USE',
    'ICE_FAILED',
    'RECONNECT_FAILED',
    'DISCOVERY_EMPTY',
  ];
  it.each(codes)('%s has a message and two different exits, with or without a name', code => {
    for (const name of ['Rohan', '']) {
      const content = describeError(code, name);
      expect(content.title.length).toBeGreaterThan(5);
      expect(`${content.title} ${content.body}`).not.toMatch(/undefined|null/);
      expect(content.primary.action).not.toBe(content.secondary.action);
    }
  });
});
