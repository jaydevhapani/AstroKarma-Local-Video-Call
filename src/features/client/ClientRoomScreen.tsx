import React, {useState} from 'react';
import {
  Button,
  ConfirmSheet,
  GlassPanel,
  Header,
  Icon,
  ListItem,
  Screen,
  StatusPill,
} from '@/components';
import {PersonHero} from '@/components/PersonHero';
import {useCallPermissions} from '@/hooks/useCallPermissions';
import {useHardwareBack} from '@/hooks/useHardwareBack';
import {localCall} from '@/native/localCall';
import {useSessionStore} from '@/store/sessionStore';
import {useTheme} from '@/theme/ThemeProvider';

export function ClientRoomScreen() {
  const {colors, size} = useTheme();
  const {phase, peerName} = useSessionStore();
  const reconnecting = phase === 'RECONNECTING';
  const {callOrAnswer} = useCallPermissions();
  const [confirming, setConfirming] = useState(false);
  const askToLeave = () => setConfirming(true);
  useHardwareBack(askToLeave);

  return (
    <Screen
      tint="client"
      testID="screen-client-room"
      footer={
        <>
          <GlassPanel>
            <ListItem
              title={reconnecting ? 'Connection lost' : 'Only on your network'}
              subtitle={
                reconnecting
                  ? 'Trying to get back into the room'
                  : 'Video goes straight from phone to phone'
              }
              left={
                <Icon
                  name={reconnecting ? 'wifiOff' : 'lock'}
                  size={size(24)}
                  color={colors.text}
                />
              }
            />
          </GlassPanel>
          <Button
            testID="start-call"
            label="Start video call"
            icon="video"
            disabled={reconnecting}
            onPress={callOrAnswer}
          />
          <Button testID="leave-room" label="Leave room" kind="glass" onPress={askToLeave} />
        </>
      }
    >
      <Header
        onBack={askToLeave}
        right={
          <StatusPill
            label={reconnecting ? 'Reconnecting…' : 'Connected'}
            tone={reconnecting ? 'off' : 'client'}
          />
        }
      />
      <PersonHero
        name={peerName}
        role="host"
        title={`You’re in ${peerName}’s room`}
        body="Call when you’re both ready."
      />
      <ConfirmSheet
        visible={confirming}
        title={`Leave ${peerName}’s room?`}
        body="You can join again while the room is open."
        confirmLabel="Leave room"
        cancelLabel="Stay"
        onConfirm={() => {
          setConfirming(false);
          localCall.leaveRoom();
        }}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
}
