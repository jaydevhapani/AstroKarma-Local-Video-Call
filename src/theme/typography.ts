import type {TextStyle} from 'react-native';

/** Font files live in android/app/src/main/assets/fonts; Android matches them by file name. */
const sans = {
  regular: 'SchibstedGrotesk-Regular',
  medium: 'SchibstedGrotesk-Medium',
  semibold: 'SchibstedGrotesk-SemiBold',
  bold: 'SchibstedGrotesk-Bold',
};
const mono = {medium: 'SplineSansMono-Medium', semibold: 'SplineSansMono-SemiBold'};

/** Sizes for a 390 dp wide phone; AppText scales them to the device. */
export const typography = {
  display: {fontFamily: sans.bold, fontSize: 34, lineHeight: 40, letterSpacing: -0.6},
  title: {fontFamily: sans.bold, fontSize: 27, lineHeight: 33, letterSpacing: -0.4},
  heading: {fontFamily: sans.semibold, fontSize: 19, lineHeight: 25},
  body: {fontFamily: sans.regular, fontSize: 16, lineHeight: 23},
  label: {fontFamily: sans.semibold, fontSize: 16, lineHeight: 20},
  caption: {fontFamily: sans.medium, fontSize: 13, lineHeight: 18},
  code: {fontFamily: mono.semibold, fontSize: 40, lineHeight: 48, letterSpacing: 1.2},
  codeSmall: {fontFamily: mono.semibold, fontSize: 18, lineHeight: 24},
  codeCaption: {fontFamily: mono.medium, fontSize: 13, lineHeight: 18},
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof typography;
