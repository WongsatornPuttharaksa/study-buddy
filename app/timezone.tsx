import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Card, Field, haptic, Screen, SectionTitle, T } from '@/src/components/ui';
import { rescheduleAll } from '@/src/services/notifications';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { deviceZone, isValidZone, offsetLabel, timeIn, ZONES } from '@/src/utils/clock';

export default function TimeZoneScreen() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const [q, setQ] = useState('');
  const dev = deviceZone();

  const choose = (z: string) => {
    if (z !== 'device' && !isValidZone(z)) {
      Alert.alert('ใช้เขตเวลานี้ไม่ได้', 'เครื่องนี้ไม่รองรับเขตเวลานี้');
      return;
    }
    haptic('success');
    updateSettings({ timeZone: z });
    // ตั้งแจ้งเตือนใหม่ตามเวลาของเขตใหม่
    setTimeout(() => rescheduleAll(useApp.getState()), 50);
  };

  const query = q.trim().toLowerCase();
  const list = ZONES.filter((z) => !query || z.name.toLowerCase().includes(query) || z.id.toLowerCase().includes(query));
  const customOk = query.includes('/') && isValidZone(q.trim()) && !ZONES.some((z) => z.id.toLowerCase() === query);

  const Row = ({ id, flag, name, sub }: { id: string; flag: string; name: string; sub: string }) => {
    const on = settings.timeZone === id;
    return (
      <Pressable
        onPress={() => choose(id)}
        style={[styles.row, { backgroundColor: on ? t.primarySoft : t.card, borderColor: on ? t.primary : t.border }]}
      >
        <T size={24}>{flag}</T>
        <View style={{ flex: 1 }}>
          <T weight="700">{name}</T>
          <T sub size={12}>{sub}</T>
        </View>
        <T weight="800" size={16}>{timeIn(id === 'device' ? dev : id)}</T>
        <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? t.primary : t.sub} />
      </Pressable>
    );
  };

  return (
    <Screen>
      <Card style={{ gap: 4 }}>
        <T sub size={13}>
          ตารางเรียน นาฬิกาปลุก และการแจ้งเตือนทั้งหมดจะใช้เวลาตามเขตที่เลือก เหมาะกับคนที่เรียนออนไลน์กับต่างประเทศ หรือเดินทางแต่อยากใช้เวลาไทยต่อ
        </T>
      </Card>
      <Row id="device" flag="📱" name="ตามเครื่อง" sub={`${dev} • ${offsetLabel(dev)}`} />
      <Field value={q} onChangeText={setQ} placeholder="🔍 ค้นหาประเทศ หรือพิมพ์ เช่น Europe/Rome" autoCapitalize="none" />
      {customOk && <Row id={q.trim()} flag="🌐" name={q.trim()} sub={offsetLabel(q.trim())} />}
      <SectionTitle title="ประเทศ" />
      {list.map((z) => (
        <Row key={z.id} id={z.id} flag={z.flag} name={z.name} sub={`${z.id} • ${offsetLabel(z.id)}`} />
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1 },
});
