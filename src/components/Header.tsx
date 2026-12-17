import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTheme} from '@/theme/ThemeProvider';
import {AppText} from './AppText';
import {RoundButton} from './RoundButton';

type Props = {onBack?: () => void; right?: React.ReactNode};

export function Header({onBack, right}: Props) {
  return (
    <View style={styles.row}>
      {onBack ? <RoundButton testID="back" icon="back" label="Back" onPress={onBack} /> : <View />}
      {right}
    </View>
  );
}

type StatusPillProps = {label: string; tone: 'host' | 'client' | 'off'};

export function StatusPill({label, tone}: StatusPillProps) {
  const {colors, size} = useTheme();
  const dot = {host: colors.discHost, client: colors.discClient, off: colors.errorText}[tone];
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.pill,
        {
          backgroundColor: colors.glass,
          borderColor: colors.glassEdge,
          paddingHorizontal: size(14),
          paddingVertical: size(8),
          gap: size(8),
        },
      ]}
    >
      <View style={[styles.dot, {backgroundColor: dot, borderColor: colors.glassEdge}]} />
      <AppText variant="caption" color="text">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48},
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 24,
    borderWidth: 1,
  },
  dot: {width: 10, height: 10, borderRadius: 5, borderWidth: 1},
});
