import React from 'react';
import {Pressable, type StyleProp, StyleSheet, type ViewStyle} from 'react-native';
import {type Theme, useStyles, useTheme} from '@/theme/ThemeProvider';
import {AppText} from './AppText';
import {Icon, type IconName} from './Icon';

export type ButtonKind = 'host' | 'client' | 'glass' | 'text' | 'danger';

type Props = {
  label: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: IconName;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const textColor = {
  host: 'onHost',
  client: 'onClient',
  glass: 'text',
  text: 'text',
  danger: 'onDanger',
} as const;

export function Button({label, onPress, kind = 'client', icon, disabled, style, testID}: Props) {
  const styles = useStyles(createStyles);
  const {colors, size} = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{disabled: !!disabled}}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [
        styles.base,
        styles[kind],
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {icon && <Icon name={icon} size={size(21)} color={colors[textColor[kind]]} />}
      <AppText variant="label" color={textColor[kind]} align="center" style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const createStyles = ({colors, size}: Theme) =>
  StyleSheet.create({
    base: {
      minHeight: Math.max(48, size(56)),
      borderRadius: 32,
      paddingHorizontal: size(22),
      paddingVertical: size(12),
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: size(10),
      borderWidth: 1,
      borderColor: 'transparent',
    },
    host: {backgroundColor: colors.host},
    client: {backgroundColor: colors.client},
    glass: {backgroundColor: colors.glass, borderColor: colors.glassEdge},
    text: {backgroundColor: 'transparent'},
    danger: {backgroundColor: colors.danger},
    pressed: {opacity: 0.8, transform: [{scale: 0.985}]},
    disabled: {opacity: 0.45},
    label: {flexShrink: 1},
  });
