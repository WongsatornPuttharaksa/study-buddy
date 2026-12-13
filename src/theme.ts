import { useColorScheme, type ViewStyle } from 'react-native';

import { useApp } from '@/src/store';

export type ThemeMode = 'system' | 'light' | 'dark';
export type AccentKey = 'indigo' | 'mono' | 'blue' | 'green' | 'pink' | 'orange' | 'custom';

export const ACCENTS: { key: AccentKey; name: string; light: string; dark: string }[] = [
  { key: 'indigo', name: 'ม่วงคราม', light: '#5B5BD6', dark: '#8B8DFF' },
  { key: 'mono', name: 'ขาวดำ', light: '#16161D', dark: '#F4F4F8' },
  { key: 'blue', name: 'ฟ้า', light: '#0A7AFF', dark: '#4BA3FF' },
  { key: 'green', name: 'เขียว', light: '#16A34A', dark: '#3DD68C' },
  { key: 'pink', name: 'ชมพู', light: '#D6336C', dark: '#FF6BA6' },
  { key: 'orange', name: 'ส้ม', light: '#EA580C', dark: '#FF8B3E' },
];

/** สีพื้นจางจากสีหลัก (ใส่ alpha แบบ hex) */
export function tint(hex: string, alpha = 0.15): string {
  const a = Math.round(alpha * 255)
    .toString(16)
    .padStart(2, '0');
  return hex.length === 7 ? hex + a : hex;
}

/**
 * แปลงสีโปร่งแสง (#RRGGBBAA) ให้เป็นสีทึบโดยผสมกับสีพื้นหลัง
 * จำเป็นบน Android: ถ้าพื้นการ์ดโปร่งแสง เงา (elevation) จะทะลุขึ้นมาเป็นกรอบสีเข้ม
 */
export function opaque(color: string, over: string): string {
  if (!/^#[0-9a-fA-F]{8}$/.test(color) || !/^#[0-9a-fA-F]{6}/.test(over)) return color;
  const a = parseInt(color.slice(7, 9), 16) / 255;
  const ch = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  const mix = [1, 3, 5].map((i) => Math.round(ch(color, i) * a + ch(over, i) * (1 - a)));
  return '#' + mix.map((v) => v.toString(16).padStart(2, '0')).join('');
}

const base = {
  light: {
    bg: '#F3F4F8',
    card: '#FFFFFF',
    cardAlt: '#EEEFF4',
    text: '#15151C',
    sub: '#6E7080',
    border: '#E4E5EC',
    danger: '#E5484D',
    success: '#2F9E62',
    warning: '#E8590C',
    holiday: '#E93D82',
  },
  dark: {
    bg: '#0B0B10',
    card: '#17171F',
    cardAlt: '#22222C',
    text: '#F4F4F8',
    sub: '#9B9CAE',
    border: '#272733',
    danger: '#FF6369',
    success: '#3DD68C',
    warning: '#FF8B3E',
    holiday: '#FF6BA6',
  },
};

export type Theme = (typeof base)['light'] & {
  primary: string;
  primarySoft: string;
  onPrimary: string;
  dark: boolean;
  mono: boolean;
  shadow: ViewStyle;
};

/** ความสว่างของสี (0 = ดำ, 1 = ขาว) */
export function luminance(hex: string): number {
  if (!/^#[0-9a-fA-F]{6}/.test(hex)) return 0.5;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** ผสมสีกับขาว/ดำ เพื่อให้อ่านง่ายในโหมดมืด */
function lighten(hex: string, amt: number): string {
  return opaque(hex + Math.round((1 - amt) * 255).toString(16).padStart(2, '0'), '#FFFFFF');
}

export function buildTheme(dark: boolean, accent: AccentKey, customAccent = '#7C3AED'): Theme {
  const valid = /^#[0-9a-fA-F]{6}$/.test(customAccent) ? customAccent : '#7C3AED';
  const a = ACCENTS.find((x) => x.key === accent) ?? ACCENTS[0];
  const primary =
    accent === 'custom' ? (dark && luminance(valid) < 0.18 ? lighten(valid, 0.3) : valid) : dark ? a.dark : a.light;
  const mono = accent === 'mono';
  return {
    ...(dark ? base.dark : base.light),
    primary,
    primarySoft: tint(primary, dark ? 0.2 : 0.1),
    // ตัวหนังสือบนสีหลัก: สีหลักสว่างใช้ตัวดำ สีเข้มใช้ตัวขาว
    onPrimary: luminance(primary) > 0.45 ? '#0B0B10' : '#FFFFFF',
    dark,
    mono,
    shadow: dark
      ? {}
      : {
          shadowColor: '#1A1A40',
          shadowOpacity: 0.07,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 4 },
          elevation: 2,
        },
  };
}

export function useTheme(): Theme {
  // useColorScheme สะท้อนค่าที่ตั้งผ่าน Appearance.setColorScheme ใน _layout แล้ว
  const scheme = useColorScheme();
  const accent = useApp((s) => s.settings.accent);
  const custom = useApp((s) => s.settings.customAccent);
  return buildTheme(scheme === 'dark', accent, custom);
}
