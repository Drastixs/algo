import { useColorScheme } from 'react-native';

/** One spacing scale. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** One type scale. */
export const type = {
  caption: { fontSize: 12, lineHeight: 16 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' as const, letterSpacing: 0.6 },
  body: { fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600' as const },
  display: { fontSize: 40, lineHeight: 46, fontWeight: '600' as const, letterSpacing: -0.5 },
} as const;

export const radius = { sm: 8, md: 12, lg: 16 } as const;

export interface Colors {
  bg: string;
  surface: string;
  surfaceStrong: string;
  text: string;
  muted: string;
  border: string;
  accent: string;
  onAccent: string;
  danger: string;
}

const light: Colors = {
  bg: '#FFFFFF',
  surface: '#F4F4F5',
  surfaceStrong: '#E7E7EA',
  text: '#111214',
  muted: '#6B6F76',
  border: '#E6E7EA',
  accent: '#111214',
  onAccent: '#FFFFFF',
  danger: '#C4321C',
};

const dark: Colors = {
  bg: '#0E0F11',
  surface: '#1A1B1E',
  surfaceStrong: '#26272B',
  text: '#ECEEF1',
  muted: '#9AA0A8',
  border: '#2A2C30',
  accent: '#ECEEF1',
  onAccent: '#0E0F11',
  danger: '#F07A65',
};

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

export function useIsDark(): boolean {
  return useColorScheme() === 'dark';
}
