import React, {useState} from 'react';
import type {ScreenProps} from '@/app/navigation/types';
import {AppText, Button, GlassPanel, Screen, TextField} from '@/components';
import {useSettingsStore} from '@/store/settingsStore';
import {useTheme} from '@/theme/ThemeProvider';

export const MAX_NAME_LENGTH = 24;

export function YourNameScreen({navigation}: ScreenProps<'YourName'>) {
  const {size} = useTheme();
  const setName = useSettingsStore(s => s.setName);
  const [draft, setDraft] = useState(useSettingsStore.getState().name);
  const valid = draft.trim().length > 0;

  const next = () => {
    if (valid) {
      setName(draft);
      navigation.navigate('Permissions');
    }
  };

  return (
    <Screen
      tint="both"
      testID="screen-your-name"
      footer={<Button testID="continue" label="Continue" disabled={!valid} onPress={next} />}
    >
      <AppText variant="display" style={{marginTop: size(56)}}>
        What should people see?
      </AppText>
      <AppText>Your name shows on the other phone when you call. It stays on this device.</AppText>
      <GlassPanel>
        <TextField
          testID="name-input"
          label="Your name"
          placeholder="For example, Asha"
          value={draft}
          onChangeText={setDraft}
          maxLength={MAX_NAME_LENGTH}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={next}
        />
      </GlassPanel>
    </Screen>
  );
}
