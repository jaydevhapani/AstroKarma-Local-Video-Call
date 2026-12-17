import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import type {ScreenProps} from '@/app/navigation/types';
import {
  AppText,
  GlassPanel,
  Icon,
  type IconName,
  ListItem,
  RoundButton,
  Screen,
} from '@/components';
import {StatusPill} from '@/components/Header';
import {localCall} from '@/native/localCall';
import {useConnectionStore} from '@/store/connectionStore';
import {useErrorStore} from '@/store/errorStore';
import {useTheme} from '@/theme/ThemeProvider';

type ChoiceProps = {
  icon: IconName;
  role: 'host' | 'client';
  title: string;
  body: string;
  onPress: () => void;
  testID: string;
};

function Choice({icon, role, title, body, onPress, testID}: ChoiceProps) {
  const {colors, size} = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      onPress={onPress}
      style={({pressed}) => pressed && styles.pressed}
    >
      <GlassPanel>
        <ListItem
          title={title}
          subtitle={body}
          left={
            <View
              style={[
                styles.tile,
                {width: size(56), height: size(56), backgroundColor: colors[role]},
              ]}
            >
              <Icon
                name={icon}
                size={size(28)}
                color={role === 'host' ? colors.onHost : colors.onClient}
              />
            </View>
          }
          right={<Icon name="next" size={size(20)} color={colors.text} />}
        />
      </GlassPanel>
    </Pressable>
  );
}

export function HomeScreen({navigation}: ScreenProps<'Home'>) {
  const {size} = useTheme();
  const network = useConnectionStore(s => s.network);
  const online = network?.connected ?? true;

  const join = () => {
    if (online) {
      navigation.navigate('FindHost');
    } else {
      useErrorStore.getState().show('NO_LOCAL_NETWORK');
    }
  };

  return (
    <Screen
      tint="both"
      testID="screen-home"
      footer={
        <>
          <Choice
            testID="host-room"
            icon="host"
            role="host"
            title="Host a room"
            body="Start a room here and share its code"
            onPress={localCall.startHosting}
          />
          <Choice
            testID="join-room"
            icon="join"
            role="client"
            title="Join a room"
            body="Find a host nearby or type its address"
            onPress={join}
          />
          <StatusPill
            label={online ? 'Local network ready' : 'Not on Wi-Fi'}
            tone={online ? 'client' : 'off'}
          />
        </>
      }
    >
      <View style={styles.top}>
        <AppText variant="heading" accessibilityRole="text">
          LocalCall
        </AppText>
        <RoundButton
          testID="settings"
          icon="settings"
          label="Settings"
          onPress={() => navigation.navigate('Settings')}
        />
      </View>
      <AppText variant="display" style={{marginTop: size(16)}}>
        Video call someone nearby
      </AppText>
      <AppText color="text">
        Put both phones on the same Wi-Fi or hotspot. You don’t need internet.
      </AppText>
      {/* Keeps the two lamps visible between the headline and the choices. */}
      <View style={{minHeight: size(48)}} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  tile: {borderRadius: 20, alignItems: 'center', justifyContent: 'center'},
  pressed: {opacity: 0.8, transform: [{scale: 0.985}]},
});
