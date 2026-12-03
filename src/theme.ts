import { useColorScheme } from 'react-native';

const light = {
  bg: '#F6F6FB',
  card: '#FFFFFF',
  cardAlt: '#F0F0F7',
  text: '#1C1C28',
  sub: '#6B6B80',
  border: '#E4E4EE',
  primary: '#5B5BD6',
  primarySoft: '#EDEDFC',
  danger: '#E5484D',
  success: '#30A46C',
  warning: '#F76B15',
  holiday: '#E93D82',
  onPrimary: '#FFFFFF',
};

const dark: typeof light = {
  bg: '#111118',
  card: '#1C1C26',
  cardAlt: '#262633',
  text: '#F2F2F7',
  sub: '#A0A0B4',
  border: '#2E2E3D',
  primary: '#8B8DFF',
  primarySoft: '#2A2A4A',
  danger: '#FF6369',
  success: '#3DD68C',
  warning: '#FF8B3E',
  holiday: '#FF6BA6',
  onPrimary: '#FFFFFF',
};

export type Theme = typeof light;

export function useTheme(): Theme & { dark: boolean } {
  const scheme = useColorScheme();
  return scheme === 'dark' ? { ...dark, dark: true } : { ...light, dark: false };
}

/** สีพื้นจางจากสีหลัก (ใส่ alpha แบบ hex) */
export function tint(hex: string, alpha = 0.15): string {
  const a = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0');
  return hex.length === 7 ? hex + a : hex;
}
