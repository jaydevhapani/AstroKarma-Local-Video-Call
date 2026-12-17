import React, {useLayoutEffect, useRef, useState} from 'react';
import {
  Platform,
  type StyleProp,
  StyleSheet,
  View,
  type ViewInstance,
  type ViewStyle,
} from 'react-native';
import {type Theme, useStyles, useTheme} from '@/theme/ThemeProvider';
import {Backdrop} from './Backdrop';
import {useBackdrop} from './Screen';

/** The blur style filter needs RenderEffect (Android 12). Older phones get clear, tinted glass. */
const CAN_BLUR = Platform.OS === 'android' && Platform.Version >= 31;
const BLUR = 18;

type Props = {children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string};

/**
 * Frosted glass.
 *
 * Android has no cheap "blur what is behind this view". Our backdrop is just a few shapes, though,
 * so the panel draws a second copy of it, shifted to line up with the real one, and blurs that.
 * It is static, needs no library, and costs nothing while the screen is idle.
 */
export function GlassPanel({children, style, testID}: Props) {
  const styles = useStyles(createStyles);
  const {reduceTransparency} = useTheme();
  const backdrop = useBackdrop();
  const ref = useRef<ViewInstance>(null);
  const [offset, setOffset] = useState<{x: number; y: number} | null>(null);
  const frosted = CAN_BLUR && !reduceTransparency && backdrop != null && backdrop.width > 0;

  // Runs after every render on purpose: a panel can be moved by its neighbours changing size.
  useLayoutEffect(() => {
    const root = backdrop?.root.current;
    if (!frosted || !root || !ref.current) {
      return;
    }
    ref.current.measureLayout(root, (x, y) =>
      setOffset(o => (o && Math.abs(o.x - x) < 0.5 && Math.abs(o.y - y) < 0.5 ? o : {x, y})),
    );
  });

  return (
    <View ref={ref} collapsable={false} testID={testID} style={styles.panel}>
      {frosted && offset && (
        <View
          pointerEvents="none"
          style={[
            styles.blur,
            {left: -offset.x, top: -offset.y, width: backdrop.width, height: backdrop.height},
          ]}
        >
          <Backdrop tint={backdrop.tint} width={backdrop.width} height={backdrop.height} />
        </View>
      )}
      <View pointerEvents="none" style={styles.tint} />
      <View style={[styles.content, style]}>{children}</View>
    </View>
  );
}

const createStyles = ({colors, size, reduceTransparency}: Theme) =>
  StyleSheet.create({
    panel: {
      borderRadius: size(26),
      borderWidth: 1,
      borderColor: colors.glassEdge,
      overflow: 'hidden',
    },
    blur: {position: 'absolute', filter: [{blur: BLUR}]},
    tint: {
      ...StyleSheet.absoluteFill,
      backgroundColor: reduceTransparency ? colors.glassSolid : colors.glass,
    },
    content: {padding: size(20)},
  });
