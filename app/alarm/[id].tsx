import { hm } from '@/src/utils/time';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { DayPicker, TimeField } from '@/src/components/pickers';
import { Button, Card, Chip, Field, haptic, Screen, T, ToggleRow } from '@/src/components/ui';
import { ensurePermission } from '@/src/services/notifications';
import { BUILTIN_SOUNDS } from '@/src/data/sounds';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import type { Alarm } from '@/src/types';
import { nextAlarmTime } from '@/src/utils/schedule';
import { DAY_NAMES_TH, formatThaiDate, formatTime, uid } from '@/src/utils/time';

const OFFSETS = [30, 45, 60, 90, 120];
const SNOOZES = [3, 5, 10, 15];

export default function AlarmEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const navigation = useNavigation();
  const state = useApp();
  const existing = state.alarms.find((a) => a.id === id);
  const [alarm, setAlarm] = useState<Alarm>(
    () =>
      existing ?? {
        id: uid(),
        label: '',
        enabled: true,
        mode: 'fixed',
        time: '06:30',
        smartOffsetMin: 60,
        days: [1, 2, 3, 4, 5],
        skipHolidays: true,
        snoozeMin: 5,
        challenge: false,
      },
  );
  const set = (patch: Partial<Alarm>) => setAlarm((a) => ({ ...a, ...patch }));
  const next = nextAlarmTime(state, { ...alarm, enabled: true });

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'แก้ไขปลุก' : 'ตั้งปลุกใหม่' });
  }, [navigation, existing]);

  const save = async () => {
    const ok = await ensurePermission();
    if (!ok) Alert.alert('ยังไม่ได้อนุญาตการแจ้งเตือน', 'เปิดการแจ้งเตือนให้แอปในการตั้งค่าเครื่อง ไม่อย่างนั้นนาฬิกาปลุกจะไม่ดัง');
    state.saveAlarm({ ...alarm, enabled: true, label: alarm.label.trim() });
    haptic('success');
    router.back();
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="⏰ ตั้งเวลาเอง" active={alarm.mode === 'fixed'} onPress={() => set({ mode: 'fixed' })} />
        <Chip label="🧠 ปลุกก่อนคาบแรก" active={alarm.mode === 'smart'} onPress={() => set({ mode: 'smart' })} />
      </View>

      {alarm.mode === 'fixed' ? (
        <TimeField label="เวลาปลุก" value={alarm.time} onChange={(v) => set({ time: v })} />
      ) : (
        <Card>
          <T weight="700">ปลุกก่อนคาบแรกของวัน</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {OFFSETS.map((m) => (
              <Chip key={m} label={m < 60 ? `${m} นาที` : `${m / 60} ชม.`} active={alarm.smartOffsetMin === m} onPress={() => set({ smartOffsetMin: m })} />
            ))}
          </View>
          <T sub size={12}>วันที่ไม่มีเรียนจะไม่ปลุก ถ้าเลือกวันด้านล่างจะปลุกเฉพาะวันนั้น ๆ</T>
        </Card>
      )}

      <T size={13} sub weight="600">{alarm.mode === 'smart' ? 'เฉพาะวัน (ไม่เลือก = ทุกวันที่มีเรียน)' : 'ปลุกซ้ำทุก (ไม่เลือก = ครั้งเดียว)'}</T>
      <DayPicker value={alarm.days} onChange={(d) => set({ days: d })} />
      <View style={{ flexDirection: 'row', gap: 6 }}>
        <Chip label="จ–ศ" onPress={() => set({ days: [1, 2, 3, 4, 5] })} />
        <Chip label="ทุกวัน" onPress={() => set({ days: [0, 1, 2, 3, 4, 5, 6] })} />
        <Chip label="ล้าง" onPress={() => set({ days: [] })} />
      </View>

      <Field label="ชื่อการปลุก" value={alarm.label} onChangeText={(v) => set({ label: v })} placeholder="เช่น ตื่นไปเรียน 🏫" />

      <Card>
        <ToggleRow icon="sparkles-outline" label="ไม่ปลุกในวันหยุดนักขัตฤกษ์" hint="รวมวันหยุดที่คุณเพิ่มเอง" value={alarm.skipHolidays} onChange={(v) => set({ skipHolidays: v })} />
        <ToggleRow icon="calculator-outline" label="ต้องแก้โจทย์เลขก่อนปิด" hint="กันกดปิดแล้วหลับต่อ 😆" value={alarm.challenge} onChange={(v) => set({ challenge: v })} />
        <T size={13} sub weight="600">เสียงปลุก</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Chip label="ตามค่าหลัก" active={!alarm.sound} onPress={() => set({ sound: undefined })} />
          {BUILTIN_SOUNDS.map((s) => (
            <Chip key={s.id} label={`${s.emoji} ${s.name}`} active={alarm.sound === s.id} onPress={() => set({ sound: s.id })} />
          ))}
          {state.customSounds.map((s) => (
            <Chip key={s.id} label={`🎵 ${s.name}`} active={alarm.sound === `custom:${s.id}`} onPress={() => set({ sound: `custom:${s.id}` })} />
          ))}
          <Chip label="+ นำเข้าเสียง" onPress={() => router.push('/sounds')} />
        </View>
        <T size={13} sub weight="600">เลื่อนปลุก (Snooze)</T>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {SNOOZES.map((m) => (
            <Chip key={m} label={`${m} นาที`} active={alarm.snoozeMin === m} onPress={() => set({ snoozeMin: m })} />
          ))}
        </View>
      </Card>

      <Card style={{ backgroundColor: t.primarySoft, borderColor: t.primarySoft }}>
        <T weight="700" color={t.primary}>
          {next ? `จะปลุกครั้งถัดไป: วัน${DAY_NAMES_TH[next.getDay()]} ${formatThaiDate(next)} เวลา ${hm(next)}` : 'ไม่มีรอบปลุกใน 2 สัปดาห์ข้างหน้า'}
        </T>
        {alarm.mode === 'smart' && state.sessions.length === 0 && <T size={12} sub>ยังไม่มีตารางเรียน เพิ่มตารางก่อนนะ</T>}
      </Card>

      <Button icon="checkmark" title="บันทึก" onPress={save} />
      <Button
        variant="soft"
        icon="volume-high-outline"
        title="ทดสอบหน้าปลุก"
        onPress={() => router.push({ pathname: '/alarm-ring', params: { preview: '1', label: alarm.label, challenge: alarm.challenge ? '1' : '', sound: alarm.sound ?? '' } })}
      />
      {existing && (
        <Button
          variant="danger"
          icon="trash-outline"
          title="ลบนาฬิกาปลุก"
          onPress={() => {
            state.deleteAlarm(alarm.id);
            router.back();
          }}
        />
      )}
    </Screen>
  );
}
