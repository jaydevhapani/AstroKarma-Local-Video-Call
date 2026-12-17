import React, {createContext, useContext, useMemo} from 'react';
import {useColorScheme, useWindowDimensions} from 'react-native';
import {useSettingsStore} from '@/store/settingsStore';
import {type Colors, type ColorScheme, palettes} from './colors';
import {scaleFor} from './responsive';

export type Theme = {
  scheme: ColorScheme;
  colors: Colors;
  /** Scales a design size to this device. */
  size: (value: number) => number;
  isLandscape: boolean;
  reduceTransparency: boolean;
};

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({children}: {children: React.ReactNode}) {
  const system = useColorScheme();
  const {width, height} = useWindowDimensions();
  const appearance = useSettingsStore(s => s.appearance);
  const reduceTransparency = useSettingsStore(s => s.reduceTransparency);

  const scheme: ColorScheme =
    appearance === 'system' ? (system === 'light' ? 'light' : 'dark') : appearance;

  const theme = useMemo<Theme>(() => {
    const factor = scaleFor(width, height);
    return {
      scheme,
      colors: palettes[scheme],
      size: value => Math.round(value * factor),
      isLandscape: width > height,
      reduceTransparency,
    };
  }, [scheme, width, height, reduceTransparency]);

  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (!theme) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return theme;
}

/** Themed StyleSheet: `const styles = useStyles(createStyles)`, with createStyles at module level. */
export function useStyles<T>(create: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => create(theme), [create, theme]);
}
