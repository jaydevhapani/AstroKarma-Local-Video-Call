import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {type Theme, useStyles, useTheme} from '@/theme/ThemeProvider';
import {AppText} from './AppText';
import {Icon, type IconName} from './Icon';

type Props = {
  icon: IconName;
  label: string;
  onPress: () => void;
  kind?: 'glass' | 'overlay' | 'selected' | 'accept' | 'danger';
  diameter?: number;
  showLabel?: boolean;
  /** Shorter text to show in place of the label; screen readers still get the label. */
  caption?: string;
  /** Take an equal share of the row, so label length doesn't shift the buttons. */
  fill?: boolean;
  disabled?: boolean;
  testID?: string;
};

/** Round icon button; always has an accessible name, visible or not. */
export function RoundButton(props: Props) {
  const {
    icon,
    label,
    onPress,
    kind = 'glass',
    diameter = 48,
    showLabel,
    caption = label,
    fill,
    disabled,
    testID,
  } = props;
  const styles = useStyles(createStyles);
  const {colors, size} = useTheme();
  const d = Math.max(48, size(diameter));
  const iconColor = {
    glass: colors.text,
    overlay: colors.onOverlay,
    selected: colors.videoGround,
    accept: colors.onClient,
    danger: colors.onDanger,
  }[kind];

  return (
    <View style={[styles.wrap, fill && styles.fill]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{selected: kind === 'selected', disabled: !!disabled}}
        disabled={disabled}
        hitSlop={6}
        onPress={onPress}
        style={({pressed}) => [
          styles.button,
          styles[kind],
          {width: d, height: d, borderRadius: d / 2},
          (pressed || disabled) && styles.dim,
        ]}
      >
        <Icon name={icon} size={Math.round(d * 0.47)} color={iconColor} />
      </Pressable>
      {showLabel && (
        <AppText
          variant="caption"
          color="onOverlay"
          numberOfLines={1}
          maxFontSizeMultiplier={1.1}
          importantForAccessibility="no"
        >
          {caption}
        </AppText>
      )}
    </View>
  );
}

const createStyles = ({colors, size}: Theme) =>
  StyleSheet.create({
    wrap: {alignItems: 'center', gap: size(6)},
    fill: {flex: 1},
    button: {alignItems: 'center', justifyContent: 'center', borderWidth: 1},
    glass: {backgroundColor: colors.glass, borderColor: colors.glassEdge},
    overlay: {backgroundColor: colors.overlayButton, borderColor: colors.overlayEdge},
    selected: {backgroundColor: colors.onOverlay, borderColor: colors.onOverlay},
    accept: {backgroundColor: colors.client, borderColor: colors.client},
    danger: {backgroundColor: colors.danger, borderColor: colors.danger},
    dim: {opacity: 0.6},
  });
