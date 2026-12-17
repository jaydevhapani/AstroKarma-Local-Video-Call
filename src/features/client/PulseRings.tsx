import React, {useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, Animated, Easing, StyleSheet, View} from 'react-native';
import {Icon} from '@/components';
import {useTheme} from '@/theme/ThemeProvider';

/** This phone sending out a search. Still when the system asks for reduced motion. */
export function PulseRings() {
  const {colors, size} = useTheme();
  const progress = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(false);
  const d = size(100);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(on => mounted && setReduceMotion(on));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 2200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [progress, reduceMotion]);

  const circle = {width: d, height: d, borderRadius: d / 2, borderColor: colors.glassEdge};
  return (
    <View
      style={[styles.root, {height: size(250)}]}
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[
          styles.ring,
          circle,
          {
            opacity: progress.interpolate({inputRange: [0, 1], outputRange: [0.9, 0]}),
            transform: [{scale: progress.interpolate({inputRange: [0, 1], outputRange: [1, 2.5]})}],
          },
        ]}
      />
      <View style={[styles.phone, circle, {backgroundColor: colors.glass}]}>
        <Icon name="phone" size={size(42)} color={colors.text} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {alignItems: 'center', justifyContent: 'center'},
  ring: {position: 'absolute', borderWidth: 2},
  phone: {alignItems: 'center', justifyContent: 'center', borderWidth: 1},
});
