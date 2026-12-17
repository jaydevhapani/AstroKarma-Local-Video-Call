import React from 'react';
import {Button, GlassPanel, Icon, ListItem, Screen} from '@/components';
import {PersonHero} from '@/components/PersonHero';
import {useCallPermissions} from '@/hooks/useCallPermissions';
import {useHardwareBack} from '@/hooks/useHardwareBack';
import {localCall} from '@/native/localCall';
import {useSessionStore} from '@/store/sessionStore';
import {useTheme} from '@/theme/ThemeProvider';
import {formatDuration} from '@/utils/format';

export function CallEndedScreen() {
  const {colors, size} = useTheme();
  const {role, phase, lastCallPeer, lastCallDurationMs, lastCallReason} = useSessionStore();
  const {callOrAnswer} = useCallPermissions();
  const inRoom = phase === 'IN_ROOM';
  const isHost = role === 'HOST';
  useHardwareBack(localCall.clearLastCall);

  const roomNote = !inRoom
    ? isHost
      ? `${lastCallPeer} is no longer in your room`
      : 'You’re no longer in the room'
    : isHost
    ? `${lastCallPeer} can call again at any time`
    : 'You’re still in the same room';

  return (
    <Screen
      tint="both"
      testID="screen-call-ended"
      footer={
        <>
          <GlassPanel>
            <ListItem
              title="Camera and microphone are off"
              subtitle={roomNote}
              left={<Icon name="check" size={size(24)} color={colors.accentText} />}
            />
          </GlassPanel>
          {inRoom && !isHost && (
            <Button testID="call-again" label="Call again" icon="video" onPress={callOrAnswer} />
          )}
          <Button
            testID="done"
            label={role === 'NONE' ? 'Back to home' : 'Back to room'}
            kind={isHost ? 'host' : 'glass'}
            onPress={localCall.clearLastCall}
          />
        </>
      }
    >
      <PersonHero
        name={lastCallPeer}
        role={isHost ? 'client' : 'host'}
        title={lastCallReason === 'REMOTE' ? `${lastCallPeer} ended the call` : 'Call ended'}
        body={`You talked for ${formatDuration(lastCallDurationMs)}.`}
      />
    </Screen>
  );
}
