import React from 'react';
import Svg, {Path} from 'react-native-svg';

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

const paths = {
  video:
    'M5.500 6h7a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3zM15.500 10.500l6-3.200v9.400l-6-3.200',
  videoOff:
    'M15.500 13.500l6 3.200V7.300l-6 3.200M11 6h1.500a3 3 0 0 1 3 3v3.500M14 17.500a3 3 0 0 1-1.500.500h-7a3 3 0 0 1-3-3V9a3 3 0 0 1 2-2.800M3 3l18 18',
  mic: 'M12 2.500a3 3 0 0 1 3 3V11a3 3 0 0 1-6 0V5.500a3 3 0 0 1 3-3zM5 11.500a7 7 0 0 0 14 0M12 18.500v3',
  micOff:
    'M15 9.500V5.500a3 3 0 0 0-5.800-1M9 9v2.500a3 3 0 0 0 4.500 2.600M5 11.500a7 7 0 0 0 11 5.700M19 11.500c0 .900-.200 1.800-.500 2.600M12 18.500v3M3 3l18 18',
  flip: 'M4 9a8.500 8.500 0 0 1 15-1.500M20 15a8.500 8.500 0 0 1-15 1.500M19.500 3v4.500H15M4.500 21v-4.500H9',
  hangUp:
    'M3 14.500c-.800-1-.800-2.700.300-3.600C5.600 9 8.700 8 12 8s6.400 1 8.700 2.900c1.100.900 1.100 2.600.300 3.600l-.600.700c-.500.600-1.300.700-2 .300l-2-1.100c-.600-.300-.900-.900-.900-1.600v-1.100a11 11 0 0 0-7 0v1.100c0 .700-.300 1.300-.900 1.600l-2 1.100c-.700.400-1.500.300-2-.300z',
  wifi: `M2.500 9a14 14 0 0 1 19 0M5.800 12.500a9 9 0 0 1 12.400 0M9 16a4.300 4.300 0 0 1 6 0${circle(
    12,
    19.3,
    0.8,
  )}`,
  wifiOff: `M2.500 9a14 14 0 0 1 4.500-2.800M11 5.300A14 14 0 0 1 21.500 9M5.800 12.500a9 9 0 0 1 4-2.300M15 10.600a9 9 0 0 1 3.200 1.900M9 16a4.300 4.300 0 0 1 6 0M3 3l18 18${circle(
    12,
    19.3,
    0.8,
  )}`,
  host: `M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 4a11.300 11.300 0 0 0 0 16M20 4a11.300 11.300 0 0 1 0 16${circle(
    12,
    12,
    2.5,
  )}`,
  join: 'M10 4h7a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-7M3.500 12H14M10 8l4 4-4 4',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  settings: `M4 7.500h8.400M17.600 7.500H20M4 16.500h2.400M11.600 16.500H20${circle(
    15,
    7.5,
    2.6,
  )}${circle(9, 16.5, 2.6)}`,
  copy: 'M11 8h6.500a3 3 0 0 1 3 3v6.500a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3V11a3 3 0 0 1 3-3zM16 8V6.500a3 3 0 0 0-3-3H6.500a3 3 0 0 0-3 3V13a3 3 0 0 0 3 3H8',
  check: 'M4.500 12.500l5 5 10-11',
  close: 'M6 6l12 12M18 6L6 18',
  phone:
    'M9 2.500h6a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-13a3 3 0 0 1 3-3zM10.500 18.500h3',
  bell: 'M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10zM10 20a2.200 2.200 0 0 0 4 0',
  warning: `M12 8v5M12 16.500v.200${circle(12, 12, 9.2)}`,
  retry: 'M20 12a8 8 0 1 1-2.500-5.800M20 3v4.500h-4.500',
  speaker:
    'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  earpiece: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 10l4.500 4.500M20.500 10L16 14.500',
  pause: 'M8.500 5v14M15.500 5v14',
  lock: 'M8 10.500h8a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-4a3 3 0 0 1 3-3zM8 10.500V7.500a4 4 0 0 1 8 0v3',
  clock: `M12 7v5.500l3.500 2${circle(12, 12, 9.2)}`,
} as const;

export type IconName = keyof typeof paths;

type Props = {name: IconName; size?: number; color: string};

/** Decorative: the control or text next to it carries the accessible name. */
export function Icon({name, size = 24, color}: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden>
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
