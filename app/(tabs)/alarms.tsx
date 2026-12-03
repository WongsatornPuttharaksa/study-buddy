import { router, useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useLayoutEffect, useState } from 'react';
import { Switch, View } from 'react-native';

import { Badge, Button, Card, EmptyState, haptic, IconButton, Screen, SectionTitle, T } from '@/src/components/ui';
import { useNow } from '@/src/hooks';
import { exactAlarmStatus, requestExactAlarm } from '@/src/services/notifications';
import { useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import type { Alarm } from '@/src/types';
import { nextAlarmTime } from '@/src/utils/schedule';
import { daysLabel, formatDuration, uid } from '@/src/utils/time';

export default function AlarmsScreen() {
  const t = useTheme();
  const navigation = useNavigation();
  const now = useNow(30000);
  const state = useApp();
  const { alarms, toggleAlarm, saveAlarm } = state;
  const [exact, setExact] = useState<'granted' | 'denied' | 'unsupported'>('granted');

  useFocusEffect(
    useCallback(() => {
      exactAlarmStatus().then(setExact);
    }, []),
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ marginRight: 12 }}>
          <IconButton icon="add-circle" size={26} onPress={() => router.push({ pathname: '/alarm/[id]', params: { id: 'new' } })} />
        </View>
      ),
    });
  });

  const quickAdd = (a: Partial<Alarm>) => {
    saveAlarm({
      id: uid(),
      label: '',
      enabled: true,
      mode: 'fixed',
      time: '06:00',
      smartOffsetMin: 60,
      days: [1, 2, 3, 4, 5],
      skipHolidays: true,
      snoozeMin: 5,
      challenge: false,
      ...a,
    });
    haptic('success');
  };

  return (
    <Screen>
      {exact === 'denied' && (
        <Card style={{ backgroundColor: tint(t.warning, 0.12), borderColor: tint(t.warning, 0.4) }}>
          <T weight="700" color={t.warning}>⚠️ ยังไม่ได้อนุญาต “นาฬิกาปลุกและการแจ้งเตือน”</T>
          <T size={13} sub>Android อาจปลุกช้ากว่าเวลาที่ตั้ง กดปุ่มด้านล่างแล้วเปิดสิทธิ์ให้แอป</T>
          <Button small title="เปิดสิทธิ์" onPress={() => requestExactAlarm().then(() => exactAlarmStatus().then(setExact))} />
        </Card>
      )}

      {alarms.length === 0 ? (
        <EmptyState icon="alarm-outline" title="ยังไม่มีนาฬิกาปลุก" subtitle="ตั้งปลุกเวลาเดิมทุกวัน หรือให้แอปปลุกอัตโนมัติก่อนคาบแรกของแต่ละวันก็ได้" />
      ) : (
        alarms.map((a) => {
          const next = nextAlarmTime(state, a, now);
          return (
            <Card key={a.id} onPress={() => router.push({ pathname: '/alarm/[id]', params: { id: a.id } })} style={{ opacity: a.enabled ? 1 : 0.55 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  {a.mode === 'smart' ? (
                    <T size={22} weight="800">ก่อนคาบแรก {formatDuration(a.smartOffsetMin)}</T>
                  ) : (
                    <T size={38} weight="800" style={{ letterSpacing: 1 }}>{a.time}</T>
                  )}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    {a.label ? <T weight="600">{a.label}</T> : null}
                    <T sub size={13}>{a.mode === 'smart' && !a.days.length ? 'ทุกวันที่มีเรียน' : daysLabel(a.days)}</T>
                    {a.mode === 'smart' && <Badge label="🧠 อัจฉริยะ" color={t.primary} />}
                    {a.skipHolidays && <Badge label="ข้ามวันหยุด" color={t.holiday} />}
                    {a.challenge && <Badge label="🧮 โจทย์เลข" color={t.warning} />}
                  </View>
                  {a.enabled && (
                    <T size={12} color={t.primary}>
                      {next
                        ? `ปลุกอีก ${formatDuration(Math.max(1, Math.round((next.getTime() - now.getTime()) / 60000)))}`
                        : 'ไม่มีรอบปลุกใน 2 สัปดาห์นี้'}
                    </T>
                  )}
                </View>
                <Switch
                  value={a.enabled}
                  onValueChange={() => {
                    haptic();
                    toggleAlarm(a.id);
                  }}
                  trackColor={{ true: t.primary, false: t.border }}
                  thumbColor="#fff"
                />
              </View>
            </Card>
          );
        })
      )}

      <SectionTitle title="⚡ ตั้งปลุกด่วน" />
      <View style={{ gap: 8 }}>
        <Button
          variant="soft"
          icon="sparkles-outline"
          title="ปลุกก่อนคาบแรก 1 ชม. (วันเรียน)"
          onPress={() => quickAdd({ mode: 'smart', smartOffsetMin: 60, days: [], label: 'ตื่นไปเรียน' })}
        />
        <Button variant="soft" icon="sunny-outline" title="06:00 จันทร์–ศุกร์ (ข้ามวันหยุด)" onPress={() => quickAdd({ time: '06:00', label: 'ตื่นนอน' })} />
        <Button variant="soft" icon="moon-outline" title="งีบ 20 นาที" onPress={() => {
          const d = new Date(Date.now() + 20 * 60000);
          quickAdd({ time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, days: [], skipHolidays: false, label: 'ตื่นจากงีบ 😴' });
        }} />
      </View>
      <T sub size={12}>
        💡 โหมดอัจฉริยะจะดูตารางเรียนแต่ละวัน แล้วปลุกก่อนคาบแรกตามที่ตั้งไว้ วันไหนไม่มีเรียนหรือเป็นวันหยุดจะไม่ปลุก
      </T>
    </Screen>
  );
}
