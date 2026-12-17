import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import type {ScreenProps} from '@/app/navigation/types';
import {AppText, GlassPanel, Header, Screen, TextField, Toggle} from '@/components';
import {MAX_NAME_LENGTH} from '@/features/onboarding/YourNameScreen';
import {type Appearance, useSettingsStore} from '@/store/settingsStore';
import {useTheme} from '@/theme/ThemeProvider';

const appearances: {value: Appearance; label: string}[] = [
  {value: 'system', label: 'System'},
  {value: 'light', label: 'Light'},
  {value: 'dark', label: 'Dark'},
];

export function SettingsScreen({navigation}: ScreenProps<'Settings'>) {
  const {colors, size} = useTheme();
  const settings = useSettingsStore();
  const [draft, setDraft] = useState(settings.name);
  const empty = draft.trim().length === 0;

  return (
    <Screen tint="both" testID="screen-settings">
      <Header onBack={() => navigation.goBack()} />
      <AppText variant="title">Settings</AppText>

      <GlassPanel>
        <TextField
          testID="name-input"
          label="Your name"
          value={draft}
          onChangeText={text => {
            setDraft(text);
            if (text.trim()) {
              settings.setName(text);
            }
          }}
          maxLength={MAX_NAME_LENGTH}
          autoCorrect={false}
          error={empty ? 'Enter a name so people know who’s calling' : null}
        />
      </GlassPanel>

      <GlassPanel style={{gap: size(14)}}>
        <AppText variant="label">Appearance</AppText>
        <View style={[styles.segments, {gap: size(8)}]} accessibilityRole="radiogroup">
          {appearances.map(({value, label}) => {
            const selected = settings.appearance === value;
            return (
              <Pressable
                key={value}
                testID={`appearance-${value}`}
                accessibilityRole="radio"
                accessibilityState={{checked: selected}}
                onPress={() => settings.setAppearance(value)}
                style={[
                  styles.segment,
                  {
                    borderColor: selected ? colors.client : colors.line,
                    backgroundColor: selected ? colors.client : 'transparent',
                  },
                ]}
              >
                <AppText variant="label" color={selected ? 'onClient' : 'text'} numberOfLines={1}>
                  {label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </GlassPanel>

      <GlassPanel style={{gap: size(18)}}>
        <Toggle
          title="Reduce transparency"
          hint="Solid panels instead of glass"
          value={settings.reduceTransparency}
          onChange={settings.setReduceTransparency}
        />
        <Toggle
          title="Start calls on speaker"
          hint="Use the earpiece when this is off"
          value={settings.startOnSpeaker}
          onChange={settings.setStartOnSpeaker}
        />
      </GlassPanel>
      <AppText variant="caption" color="text">
        LocalCall 1.0 · Calls stay on your network
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  segments: {flexDirection: 'row'},
  segment: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
