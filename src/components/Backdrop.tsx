import React, {memo} from 'react';
import {StyleSheet, View} from 'react-native';
import {useTheme} from '@/theme/ThemeProvider';

/**
 * Two lamps, one per phone. Amber is the host, teal is the client; both are lit when the two are
 * together, and on error screens the light is out.
 */
export type BackdropTint = 'both' | 'host' | 'client' | 'off';

type Disc = {x: number; y: number; r: number; color: 'discHost' | 'discClient' | 'discOff'};
type Ring = {x: number; y: number; r: number; dashed?: boolean};

const rings = (x: number, y: number, radii: number[], dashed = false): Ring[] =>
  radii.map(r => ({x, y, r, dashed}));

/** Drawn on a 390 × 844 artboard, then scaled to cover the screen. */
const ART = {width: 390, height: 844};
const scenes: Record<BackdropTint, {discs: Disc[]; rings: Ring[]}> = {
  both: {
    discs: [
      {x: 100, y: 452, r: 168, color: 'discClient'},
      {x: 296, y: 600, r: 168, color: 'discHost'},
    ],
    rings: [...rings(100, 452, [210, 252]), ...rings(296, 600, [210, 252])],
  },
  host: {
    discs: [
      {x: 300, y: 452, r: 188, color: 'discHost'},
      {x: 34, y: 770, r: 92, color: 'discClient'},
    ],
    rings: rings(300, 452, [236, 284, 334]),
  },
  client: {
    discs: [
      {x: 84, y: 462, r: 188, color: 'discClient'},
      {x: 362, y: 778, r: 92, color: 'discHost'},
    ],
    rings: rings(84, 462, [236, 284, 334]),
  },
  off: {
    discs: [{x: 195, y: 300, r: 132, color: 'discOff'}],
    rings: rings(195, 300, [172, 214, 258], true),
  },
};

type Props = {tint: BackdropTint; width: number; height: number};

/** Plain views instead of SVG or images: cheap to draw, and cheap to draw again behind glass. */
export const Backdrop = memo(function BackdropView({tint, width, height}: Props) {
  const {colors} = useTheme();
  const scale = Math.max(width / ART.width, height / ART.height);
  const dx = (width - ART.width * scale) / 2;
  const dy = (height - ART.height * scale) / 2;
  const box = ({x, y, r}: {x: number; y: number; r: number}) => ({
    left: dx + (x - r) * scale,
    top: dy + (y - r) * scale,
    width: 2 * r * scale,
    height: 2 * r * scale,
    borderRadius: r * scale,
  });

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={[styles.root, {width, height, backgroundColor: colors.ground}]}
    >
      {scenes[tint].discs.map((disc, i) => (
        <View key={i} style={[styles.shape, box(disc), {backgroundColor: colors[disc.color]}]} />
      ))}
      {scenes[tint].rings.map((ring, i) => (
        <View
          key={i}
          style={[
            styles.shape,
            styles.ring,
            box(ring),
            {borderColor: colors.ring, borderStyle: ring.dashed ? 'dashed' : 'solid'},
          ]}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  root: {position: 'absolute', overflow: 'hidden'},
  shape: {position: 'absolute'},
  ring: {borderWidth: 1.5},
});
