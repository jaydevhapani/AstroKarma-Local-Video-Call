import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import type {ScreenProps} from '@/app/navigation/types';
import {
  AppText,
  Button,
  GlassPanel,
  Header,
  Icon,
  type IconName,
  ListItem,
  Screen,
} from '@/components';
import {requestCallPermissions, requestNotifications} from '@/hooks/useCallPermissions';
import {useSettingsStore} from '@/store/settingsStore';
import {useTheme} from '@/theme/ThemeProvider';

const reasons: {icon: IconName; title: string; body: string}[] = [
  {icon: 'video', title: 'Camera', body: 'So the other person can see you'},
  {icon: 'mic', title: 'Microphone', body: 'So the other person can hear you'},
  {icon: 'bell', title: 'Notifications', body: 'So a call can reach you in another app'},
];

/** Explains before Android asks. Saying no here is fine: the call itself asks again. */
export function PermissionsScreen({navigation}: ScreenProps<'Permissions'>) {
  const {colors, size} = useTheme();
  const finishOnboarding = useSettingsStore(s => s.finishOnboarding);
  const [asking, setAsking] = useState(false);

  const finish = () => {
    finishOnboarding();
    navigation.reset({index: 0, routes: [{name: 'Home'}]});
  };

  const ask = async () => {
    setAsking(true);
    try {
      await requestCallPermissions();
      await requestNotifications();
    } finally {
      finish();
    }
  };

  return (
    <Screen
      tint="both"
      testID="screen-permissions"
      footer={
        <>
          <Button testID="continue" label="Continue" disabled={asking} onPress={ask} />
          <Button testID="not-now" label="Not now" kind="text" onPress={finish} />
        </>
      }
    >
      <Header onBack={() => navigation.goBack()} />
      <AppText variant="display">Allow your camera and microphone</AppText>
      <AppText>Android will ask you next. LocalCall uses them only while you’re in a call.</AppText>
      <GlassPanel style={{gap: size(20)}}>
        {reasons.map(reason => (
          <ListItem
            key={reason.title}
            title={reason.title}
            subtitle={reason.body}
            left={
              <View
                style={[
                  styles.tile,
                  {
                    width: size(48),
                    height: size(48),
                    backgroundColor: colors.glass,
                    borderColor: colors.glassEdge,
                  },
                ]}
              >
                <Icon name={reason.icon} size={size(24)} color={colors.text} />
              </View>
            }
          />
        ))}
      </GlassPanel>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tile: {borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center'},
});
