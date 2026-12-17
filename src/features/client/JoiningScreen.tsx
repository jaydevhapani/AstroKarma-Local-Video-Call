import React from 'react';
import {ActivityIndicator} from 'react-native';
import {Button, GlassPanel, ListItem, Screen} from '@/components';
import {PersonHero} from '@/components/PersonHero';
import {useHardwareBack} from '@/hooks/useHardwareBack';
import {localCall} from '@/native/localCall';
import {useConnectionStore} from '@/store/connectionStore';
import {useSessionStore} from '@/store/sessionStore';
import {useTheme} from '@/theme/ThemeProvider';

export function JoiningScreen() {
  const {colors} = useTheme();
  const {address, port, roomId} = useSessionStore();
  const known = useConnectionStore(s => s.rooms.find(r => r.roomId === roomId));
  useHardwareBack(localCall.leaveRoom);

  return (
    <Screen
      tint="client"
      testID="screen-joining"
      footer={
        <>
          <GlassPanel>
            <ListItem
              title="Connecting to phone"
              subtitle={`${address}:${port}`}
              subtitleVariant="codeCaption"
              left={<ActivityIndicator color={colors.accentText} />}
            />
          </GlassPanel>
          <Button testID="cancel-join" label="Cancel" kind="glass" onPress={localCall.leaveRoom} />
        </>
      }
    >
      <PersonHero
        name={known?.name ?? roomId}
        role="host"
        title={known ? `Joining ${known.name}’s room` : `Joining ${roomId}`}
        body="This usually takes a second or two."
      />
    </Screen>
  );
}
