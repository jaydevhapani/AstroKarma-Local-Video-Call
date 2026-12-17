import React, {useEffect} from 'react';
import {AppState, Linking, StyleSheet, View} from 'react-native';
import {navigationRef} from '@/app/navigation/navigationRef';
import {AppText, Button, GlassPanel, Header, Icon, Screen} from '@/components';
import {useCallPermissions} from '@/hooks/useCallPermissions';
import {useHardwareBack} from '@/hooks/useHardwareBack';
import {localCall} from '@/native/localCall';
import {useConnectionStore} from '@/store/connectionStore';
import {useErrorStore} from '@/store/errorStore';
import {useSessionStore} from '@/store/sessionStore';
import {useTheme} from '@/theme/ThemeProvider';
import {describeError, type ErrorAction} from './catalogue';

export function ErrorScreen() {
  const {colors, size} = useTheme();
  const error = useErrorStore(s => s.current);
  const role = useSessionStore(s => s.role);
  const network = useConnectionStore(s => s.network);
  const {callOrAnswer, proceedIfGranted} = useCallPermissions();

  const dismiss = () => {
    localCall.clearLastCall();
    useErrorStore.getState().clear();
  };
  useHardwareBack(dismiss);

  // Coming back from Android's Settings with the problem fixed should need no extra tap.
  const code = error?.code;
  useEffect(() => {
    if (code !== 'PERMISSION_BLOCKED') {
      return;
    }
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        proceedIfGranted();
      }
    });
    return () => subscription.remove();
  }, [code, proceedIfGranted]);

  const fixed = code === 'NO_LOCAL_NETWORK' && network?.connected === true;
  useEffect(() => {
    if (fixed) {
      useErrorStore.getState().clear();
    }
  }, [fixed]);

  if (!error) {
    return null;
  }
  const content = describeError(error.code, error.peerName);

  const run = (action: ErrorAction) => {
    const target = useConnectionStore.getState().lastTarget;
    switch (action) {
      case 'openWifi':
        Linking.sendIntent('android.settings.WIFI_SETTINGS').catch(() => Linking.openSettings());
        return;
      case 'openAppSettings':
        Linking.openSettings();
        return;
      case 'allow':
      case 'callAgain':
        callOrAnswer();
        return;
      case 'retryJoin':
        dismiss();
        // The host side of a dropped call has nobody to dial; its room is still open.
        if (target && role === 'NONE') {
          localCall.join(target);
        }
        return;
      case 'retryHost':
        dismiss();
        localCall.startHosting();
        return;
      case 'search':
        dismiss();
        navigationRef.navigate('FindHost');
        return;
      case 'editAddress':
      case 'fixCode':
        dismiss();
        navigationRef.navigate('EnterAddress', {
          address: target ? `${target.host}:${target.port}` : undefined,
          code: target?.roomId,
          codeRejected: action === 'fixCode',
        });
        return;
      case 'home':
      case 'room':
        dismiss();
    }
  };

  // For the host a dropped call leaves the room open, so both exits lead back to it.
  const hostDrop = error.code === 'RECONNECT_FAILED' && role === 'HOST';
  const primary = hostDrop ? {label: 'Back to room', action: 'room' as const} : content.primary;
  const secondary = hostDrop ? null : content.secondary;

  return (
    <Screen
      tint="off"
      testID={`screen-error-${error.code}`}
      footer={
        <>
          <GlassPanel style={{gap: size(12)}}>
            <AppText variant="title">{content.title}</AppText>
            <AppText>{content.body}</AppText>
            {content.tips?.map((tip, i) => (
              <View key={tip} style={[styles.tip, {gap: size(10)}]}>
                <AppText variant="caption" color="accentText" style={{minWidth: size(14)}}>
                  {content.ordered ? `${i + 1}.` : '•'}
                </AppText>
                <AppText variant="caption" color="text" style={styles.tipText}>
                  {tip}
                </AppText>
              </View>
            ))}
          </GlassPanel>
          <Button
            testID="error-primary"
            label={primary.label}
            kind={role === 'HOST' || error.code === 'SERVER_START_FAILED' ? 'host' : 'client'}
            onPress={() => run(primary.action)}
          />
          {secondary && (
            <Button
              testID="error-secondary"
              label={secondary.label}
              kind="glass"
              onPress={() => run(secondary.action)}
            />
          )}
        </>
      }
    >
      <Header onBack={dismiss} />
      <View style={[styles.art, {minHeight: size(200)}]}>
        <View
          style={[
            styles.badge,
            {
              width: size(88),
              height: size(88),
              backgroundColor: colors.glass,
              borderColor: colors.glassEdge,
            },
          ]}
        >
          <Icon name={content.icon} size={size(40)} color={colors.text} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  art: {flex: 1, alignItems: 'center', justifyContent: 'center'},
  badge: {borderRadius: 30, borderWidth: 1, alignItems: 'center', justifyContent: 'center'},
  tip: {flexDirection: 'row'},
  tipText: {flex: 1},
});
