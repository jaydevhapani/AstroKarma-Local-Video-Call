import React from 'react';
import {StyleSheet, View} from 'react-native';
import {AppText, GlassPanel, RoundButton, Screen} from '@/components';
import {PersonHero} from '@/components/PersonHero';
import {useCallPermissions} from '@/hooks/useCallPermissions';
import {useHardwareBack} from '@/hooks/useHardwareBack';
import {localCall} from '@/native/localCall';
import {useSessionStore} from '@/store/sessionStore';
import {useTheme} from '@/theme/ThemeProvider';

export function IncomingScreen() {
  const {size} = useTheme();
  const peerName = useSessionStore(s => s.peerName);
  const {callOrAnswer} = useCallPermissions();
  // Back must not answer or decline by accident.
  useHardwareBack(() => {});

  return (
    <Screen
      tint="host"
      testID="screen-incoming"
      footer={
        <GlassPanel style={{gap: size(20)}}>
          <AppText variant="caption" color="text" align="center">
            Your camera turns on only after you accept
          </AppText>
          <View style={styles.actions}>
            <RoundButton
              testID="decline"
              icon="close"
              label="Decline"
              kind="danger"
              diameter={76}
              onPress={localCall.rejectCall}
            />
            <RoundButton
              testID="accept"
              icon="video"
              label="Accept"
              kind="accept"
              diameter={76}
              onPress={callOrAnswer}
            />
          </View>
          <View style={styles.actions} importantForAccessibility="no-hide-descendants">
            <AppText variant="caption" color="text" align="center" style={styles.label}>
              Decline
            </AppText>
            <AppText variant="caption" color="text" align="center" style={styles.label}>
              Accept
            </AppText>
          </View>
        </GlassPanel>
      }
    >
      <PersonHero large name={peerName} role="client" title={peerName} body="wants to video call" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: {flexDirection: 'row', justifyContent: 'space-around'},
  label: {width: 100},
});
