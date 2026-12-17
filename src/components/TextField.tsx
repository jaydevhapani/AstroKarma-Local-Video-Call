import React, {useState} from 'react';
import {StyleSheet, TextInput, type TextInputProps, View} from 'react-native';
import {MAX_FONT_MULTIPLIER} from '@/theme/responsive';
import {useTheme} from '@/theme/ThemeProvider';
import {typography} from '@/theme/typography';
import {AppText} from './AppText';
import {Icon} from './Icon';

type Props = Omit<TextInputProps, 'style'> & {label: string; error?: string | null; code?: boolean};

export function TextField({label, error, code, onFocus, onBlur, ...input}: Props) {
  const {colors, size, scheme} = useTheme();
  const [focused, setFocused] = useState(false);
  const font = code ? typography.codeSmall : typography.heading;
  const borderColor = error ? colors.errorText : focused ? colors.accentText : colors.line;

  return (
    <View style={{gap: size(7)}}>
      <AppText variant="caption" color="text">
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error ?? undefined}
        maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.accentText}
        cursorColor={colors.accentText}
        keyboardAppearance={scheme}
        {...input}
        onFocus={e => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={e => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[
          styles.input,
          {
            minHeight: size(56),
            paddingHorizontal: size(16),
            fontFamily: font.fontFamily,
            fontSize: size(18),
            color: colors.text,
            backgroundColor: colors.field,
            borderColor,
          },
        ]}
      />
      {!!error && (
        <View style={styles.error} accessibilityLiveRegion="polite">
          <Icon name="warning" size={size(18)} color={colors.errorText} />
          <AppText variant="caption" color="errorText" style={styles.errorText}>
            {error}
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {borderRadius: 16, borderWidth: 1.5},
  error: {flexDirection: 'row', gap: 7},
  errorText: {flex: 1},
});
