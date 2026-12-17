import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTheme} from '@/theme/ThemeProvider';
import {initialOf} from '@/utils/format';
import {AppText} from './AppText';

type Props = {name: string; role: 'host' | 'client'; diameter?: number};

export function Avatar({name, role, diameter = 48}: Props) {
  const {colors, size} = useTheme();
  const d = size(diameter);
  const fontSize = Math.round(d * 0.42);
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.circle,
        {width: d, height: d, borderRadius: d / 2, backgroundColor: colors[role]},
      ]}
    >
      <AppText
        variant="title"
        allowFontScaling={false}
        color={role === 'host' ? 'onHost' : 'onClient'}
        style={{fontSize, lineHeight: Math.round(fontSize * 1.25)}}
      >
        {initialOf(name)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({circle: {alignItems: 'center', justifyContent: 'center'}});
