import React from 'react';
import {StyleSheet, View} from 'react-native';
import {useTheme} from '@/theme/ThemeProvider';
import {AppText} from './AppText';
import {Avatar} from './Avatar';

type Props = {name: string; role: 'host' | 'client'; title: string; body: string; large?: boolean};

/** Centred avatar with a headline: incoming call, room, joining, call ended. */
export function PersonHero({name, role, title, body, large}: Props) {
  const {size} = useTheme();
  return (
    <View style={[styles.root, {gap: size(10), marginTop: size(24)}]}>
      <Avatar name={name} role={role} diameter={large ? 116 : 104} />
      <AppText
        variant={large ? 'display' : 'title'}
        align="center"
        numberOfLines={3}
        style={{marginTop: size(14)}}
      >
        {title}
      </AppText>
      <AppText color="text" align="center">
        {body}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({root: {alignItems: 'center'}});
