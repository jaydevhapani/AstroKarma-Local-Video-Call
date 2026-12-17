import React, {useMemo} from 'react';
import {Text, type TextProps, type TextStyle} from 'react-native';
import type {Colors} from '@/theme/colors';
import {MAX_FONT_MULTIPLIER} from '@/theme/responsive';
import {useTheme} from '@/theme/ThemeProvider';
import {type TextVariant, typography} from '@/theme/typography';

type Props = TextProps & {
  variant?: TextVariant;
  color?: keyof Colors;
  align?: TextStyle['textAlign'];
};

const MUTED_BY_DEFAULT: ReadonlySet<TextVariant> = new Set(['body', 'caption', 'codeCaption']);
const HEADERS: ReadonlySet<TextVariant> = new Set(['display', 'title', 'heading']);

/** The only text component in the app: applies the text theme and scales it to the device. */
export function AppText({variant = 'body', color, align, style, ...rest}: Props) {
  const {colors, size} = useTheme();
  const themed = useMemo<TextStyle>(() => {
    const base = typography[variant];
    return {
      ...base,
      fontSize: size(base.fontSize),
      lineHeight: size(base.lineHeight),
      color: colors[color ?? (MUTED_BY_DEFAULT.has(variant) ? 'textMuted' : 'text')],
      textAlign: align,
    };
  }, [variant, color, align, colors, size]);

  return (
    <Text
      accessibilityRole={HEADERS.has(variant) ? 'header' : undefined}
      maxFontSizeMultiplier={MAX_FONT_MULTIPLIER}
      {...rest}
      style={[themed, style]}
    />
  );
}
