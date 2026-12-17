export type ColorScheme = 'light' | 'dark';

const shared = {
  /** Amber is always the host, teal is always the client. */
  host: '#FFB454',
  onHost: '#231200',
  client: '#6FE3DC',
  onClient: '#04211F',
  danger: '#C9362F',
  onDanger: '#FFFFFF',
  /** Controls over live video. No blur: it must be readable on any picture and cost nothing. */
  overlay: 'rgba(8,24,29,0.68)',
  overlayStrong: 'rgba(8,24,29,0.86)',
  overlayEdge: 'rgba(255,255,255,0.22)',
  overlayButton: 'rgba(255,255,255,0.16)',
  onOverlay: '#F2F7F5',
  onOverlayMuted: '#DCE7E5',
  videoGround: '#0A1A1F',
};

export const palettes = {
  dark: {
    ...shared,
    ground: '#0A1A1F',
    text: '#F2F7F5',
    textMuted: '#C3D2D0',
    glass: 'rgba(8,24,29,0.46)',
    glassSolid: '#12292F',
    glassEdge: 'rgba(255,255,255,0.26)',
    line: 'rgba(255,255,255,0.16)',
    field: 'rgba(4,16,20,0.5)',
    errorText: '#FF9C8F',
    discHost: '#B65E17',
    discClient: '#0F777B',
    discOff: '#27434A',
    ring: 'rgba(255,255,255,0.15)',
    accentText: '#6FE3DC',
    track: 'rgba(255,255,255,0.2)',
  },
  light: {
    ...shared,
    ground: '#E4EEEC',
    text: '#0B2226',
    textMuted: '#36504F',
    glass: 'rgba(255,255,255,0.62)',
    glassSolid: '#FFFFFF',
    glassEdge: 'rgba(255,255,255,0.95)',
    line: 'rgba(11,34,38,0.16)',
    field: 'rgba(255,255,255,0.7)',
    errorText: '#A3261B',
    discHost: '#FFB969',
    discClient: '#7FD6D0',
    discOff: '#B9C9C8',
    ring: 'rgba(11,34,38,0.12)',
    accentText: '#0B5F62',
    track: 'rgba(11,34,38,0.24)',
  },
} as const;

export type Colors = {[K in keyof (typeof palettes)['dark']]: string};
