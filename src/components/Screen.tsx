import React, {createContext, useContext, useMemo, useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  type ViewInstance,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {MAX_CONTENT_WIDTH} from '@/theme/responsive';
import {useTheme} from '@/theme/ThemeProvider';
import {Backdrop, type BackdropTint} from './Backdrop';

type BackdropInfo = {
  tint: BackdropTint;
  width: number;
  height: number;
  root: React.RefObject<ViewInstance | null>;
};

/** Lets GlassPanel redraw the piece of backdrop that lies behind it. */
export const BackdropContext = createContext<BackdropInfo | null>(null);
export const useBackdrop = () => useContext(BackdropContext);

type Props = {
  tint: BackdropTint;
  children: React.ReactNode;
  /** Actions, pinned to the bottom when there is room and scrolled to when there is not. */
  footer?: React.ReactNode;
  testID?: string;
};

/** Page frame: backdrop, safe areas, scrolling on small screens, a readable width on tablets. */
export function Screen({tint, children, footer, testID}: Props) {
  const {colors, size, scheme} = useTheme();
  const insets = useSafeAreaInsets();
  const root = useRef<ViewInstance>(null);
  const [box, setBox] = useState({width: 0, height: 0});
  const backdrop = useMemo(() => ({tint, root, ...box}), [tint, box]);

  return (
    <KeyboardAvoidingView
      testID={testID}
      behavior="padding"
      style={[styles.fill, {backgroundColor: colors.ground}]}
    >
      <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />
      <ScrollView
        contentContainerStyle={styles.grow}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
      >
        {/* The backdrop scrolls with the content, so glass stays aligned with what is behind it. */}
        <View
          ref={root}
          collapsable={false}
          style={styles.grow}
          onLayout={e => {
            const {width, height} = e.nativeEvent.layout;
            setBox(b => (b.width === width && b.height === height ? b : {width, height}));
          }}
        >
          {box.width > 0 && <Backdrop tint={tint} {...box} />}
          <BackdropContext.Provider value={backdrop}>
            <View
              style={[
                styles.content,
                {
                  paddingTop: insets.top + size(12),
                  paddingBottom: insets.bottom + size(20),
                  paddingLeft: insets.left + size(22),
                  paddingRight: insets.right + size(22),
                  gap: size(16),
                },
              ]}
            >
              {children}
              {footer != null && (
                <View style={[styles.footer, {gap: size(12), paddingTop: size(8)}]}>{footer}</View>
              )}
            </View>
          </BackdropContext.Provider>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: {flex: 1},
  grow: {flexGrow: 1},
  content: {flexGrow: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center'},
  footer: {marginTop: 'auto'},
});
