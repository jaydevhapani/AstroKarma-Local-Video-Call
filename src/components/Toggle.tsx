import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useTheme} from '@/theme/ThemeProvider';
import {AppText} from './AppText';

type Props = {title: string; hint: string; value: boolean; onChange: (value: boolean) => void};

/** The whole row is the target, not just the switch. */
export function Toggle({title, hint, value, onChange}: Props) {
  const {colors, size} = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={hint}
      accessibilityState={{checked: value}}
      onPress={() => onChange(!value)}
      style={[styles.row, {gap: size(12)}]}
    >
      <View style={styles.texts}>
        <AppText variant="label">{title}</AppText>
        <AppText variant="caption">{hint}</AppText>
      </View>
      <View
        style={[
          styles.track,
          {backgroundColor: value ? colors.client : colors.track},
          value ? styles.on : styles.off,
        ]}
      >
        <View style={[styles.thumb, {backgroundColor: value ? colors.onClient : '#F2F7F5'}]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', minHeight: 48},
  texts: {flex: 1, gap: 2},
  track: {width: 52, height: 32, borderRadius: 16, padding: 4},
  on: {alignItems: 'flex-end'},
  off: {alignItems: 'flex-start'},
  thumb: {width: 24, height: 24, borderRadius: 12},
});
