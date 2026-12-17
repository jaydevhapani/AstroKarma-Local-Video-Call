import React from 'react';
import {StatusBar, StyleSheet, useWindowDimensions, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg, {Defs, LinearGradient, Rect, Stop} from 'react-native-svg';
import {useTheme} from '@/theme/ThemeProvider';

type Props = {background: React.ReactNode; children: React.ReactNode; testID: string};

/** Full-bleed video with controls on top, clear of cutouts and gesture areas. */
export function VideoStage({background, children, testID}: Props) {
  const {colors, size} = useTheme();
  const insets = useSafeAreaInsets();
  const {width} = useWindowDimensions();
  const scrimHeight = insets.top + size(40);
  return (
    <View testID={testID} style={[styles.root, {backgroundColor: colors.videoGround}]}>
      <StatusBar barStyle="light-content" />
      <View style={StyleSheet.absoluteFill}>{background}</View>
      {/* Keeps the white status bar icons readable on a bright picture. */}
      <View pointerEvents="none" style={[styles.scrim, {height: scrimHeight}]}>
        {/* Numbers, not percentages: those are not updated on rotation. */}
        <Svg width={width} height={scrimHeight}>
          <Defs>
            <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.videoGround} stopOpacity={0.7} />
              <Stop offset="1" stopColor={colors.videoGround} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width={width} height={scrimHeight} fill="url(#scrim)" />
        </Svg>
      </View>
      <View
        pointerEvents="box-none"
        style={[
          styles.content,
          {
            paddingTop: insets.top + size(12),
            paddingBottom: insets.bottom + size(16),
            paddingLeft: insets.left + size(16),
            paddingRight: insets.right + size(16),
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1},
  content: {flex: 1},
  scrim: {position: 'absolute', top: 0, left: 0, right: 0},
});
