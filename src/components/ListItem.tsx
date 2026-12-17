import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTheme} from '@/theme/ThemeProvider';
import type {TextVariant} from '@/theme/typography';
import {AppText} from './AppText';
import {Icon} from './Icon';

type Props = {
  left?: React.ReactNode;
  title: string;
  subtitle?: string;
  subtitleVariant?: TextVariant;
  right?: React.ReactNode;
  onPress?: () => void;
  testID?: string;
};

/** Icon or avatar, title, hint. Tappable when `onPress` is given. */
export function ListItem(props: Props) {
  const {left, title, subtitle, subtitleVariant = 'caption', right, onPress, testID} = props;
  const {colors, size} = useTheme();
  const body = (
    <>
      {left}
      <View style={styles.texts}>
        <AppText variant="label">{title}</AppText>
        {!!subtitle && <AppText variant={subtitleVariant}>{subtitle}</AppText>}
      </View>
      {right ?? (onPress && <Icon name="next" size={size(20)} color={colors.text} />)}
    </>
  );
  const rowStyle = [styles.row, {gap: size(14)}];
  if (!onPress) {
    return (
      <View testID={testID} style={rowStyle}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({pressed}) => [rowStyle, styles.tappable, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  );
}

export function Divider() {
  const {colors, size} = useTheme();
  return (
    <View style={[styles.divider, {backgroundColor: colors.line, marginVertical: size(14)}]} />
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center'},
  tappable: {minHeight: 48},
  pressed: {opacity: 0.6},
  texts: {flex: 1, gap: 2},
  divider: {height: 1},
});
