import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Field, haptic, Screen, SectionTitle, Segmented, T } from '@/src/components/ui';
import { useApp } from '@/src/store';
import { ACCENTS, buildTheme, luminance, useTheme } from '@/src/theme';

/** จานสี: เฉดสีรอบวง x ความเข้ม */
function hsl(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}
const HUES = [0, 15, 30, 45, 60, 90, 130, 160, 185, 200, 215, 235, 255, 275, 295, 320, 340];
const LIGHTS = [0.32, 0.45, 0.58];
const GRAYS = ['#111111', '#3F3F46', '#71717A', '#A1A1AA'];

export default function ThemeScreen() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const [hex, setHex] = useState(settings.customAccent);
  const pickCustom = (c: string) => {
    haptic();
    setHex(c);
    updateSettings({ accent: 'custom', customAccent: c });
  };

  return (
    <Screen>
      <SectionTitle title="โหมดสี" />
      <Segmented
        value={settings.themeMode}
        onChange={(v) => updateSettings({ themeMode: v })}
        options={[
          { key: 'system', label: 'ตามเครื่อง', icon: 'phone-portrait-outline' },
          { key: 'light', label: 'สว่าง', icon: 'sunny-outline' },
          { key: 'dark', label: 'มืด', icon: 'moon-outline' },
        ]}
      />

      <SectionTitle title="สีสำเร็จรูป" />
      <View style={styles.grid}>
        {ACCENTS.map((a) => {
          const on = settings.accent === a.key;
          const preview = buildTheme(t.dark, a.key);
          return (
            <Pressable
              key={a.key}
              onPress={() => {
                haptic('success');
                updateSettings({ accent: a.key });
                // ให้ช่องรหัสสีตรงกับสีที่เลือก กันกด "ใช้สีนี้" แล้วเด้งกลับเป็นสีเก่า
                setHex(preview.primary.toUpperCase());
              }}
              style={[styles.item, { backgroundColor: t.card, borderColor: on ? preview.primary : 'transparent' }]}
            >
              <View style={[styles.dot, { backgroundColor: preview.primary }]}>
                {a.key === 'mono' && <View style={[styles.half, { backgroundColor: t.dark ? '#16161D' : '#F4F4F8' }]} />}
              </View>
              <T size={12} weight={on ? '800' : '500'}>{a.name}</T>
              {on && <T size={10} weight="700" color={preview.primary}>✓ ใช้อยู่</T>}
            </Pressable>
          );
        })}
      </View>

      <SectionTitle title="🎨 จานสี (เลือกสีเอง)" />
      <Card style={{ gap: 6 }}>
        {LIGHTS.map((l) => (
          <View key={l} style={styles.row}>
            {HUES.map((h) => {
              const c = hsl(h, 0.75, l);
              const on = settings.accent === 'custom' && settings.customAccent.toUpperCase() === c;
              return (
                <Pressable key={h} onPress={() => pickCustom(c)} style={[styles.swatch, { backgroundColor: c }, on && styles.swatchOn]}>
                  {on && <Ionicons name="checkmark" size={14} color={luminance(c) > 0.45 ? '#000' : '#fff'} />}
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={styles.row}>
          {GRAYS.map((c) => (
            <Pressable
              key={c}
              onPress={() => pickCustom(c)}
              style={[styles.swatch, { backgroundColor: c, flex: 0, width: 36 }, settings.customAccent === c && settings.accent === 'custom' && styles.swatchOn]}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end', marginTop: 6 }}>
          <View style={{ flex: 1 }}>
            <Field
              label="รหัสสี (Hex)"
              value={hex}
              onChangeText={(v) => setHex(v.startsWith('#') ? v : '#' + v)}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={7}
              placeholder="#7C3AED"
            />
          </View>
          <View style={[styles.preview, { backgroundColor: /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : t.cardAlt }]} />
        </View>
        <Button
          small
          title={settings.accent === 'custom' && settings.customAccent.toUpperCase() === hex.toUpperCase() ? '✓ ใช้สีนี้อยู่' : 'ใช้สีนี้'}
          disabled={!/^#[0-9a-fA-F]{6}$/.test(hex) || (settings.accent === 'custom' && settings.customAccent.toUpperCase() === hex.toUpperCase())}
          onPress={() => pickCustom(hex.toUpperCase())}
        />
      </Card>

      <SectionTitle title="ตัวอย่าง" />
      <Card style={{ gap: 10 }}>
        <View style={[styles.sample, { backgroundColor: t.primary }]}>
          <T weight="800" size={18} color={t.onPrimary}>วันจันทร์</T>
          <T color={t.onPrimary}>เหลืออีก 3 คาบวันนี้</T>
        </View>
        <Button title="ปุ่มหลัก" onPress={() => undefined} />
        <Button variant="soft" title="ปุ่มรอง" onPress={() => undefined} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  item: { width: '31%', flexGrow: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 16, borderWidth: 2 },
  dot: { width: 30, height: 30, borderRadius: 15, overflow: 'hidden' },
  half: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 15 },
  row: { flexDirection: 'row', gap: 4 },
  swatch: { flex: 1, aspectRatio: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 2.5, borderColor: '#fff', transform: [{ scale: 1.15 }] },
  preview: { width: 48, height: 48, borderRadius: 14 },
  sample: { borderRadius: 18, padding: 16, gap: 2 },
});
