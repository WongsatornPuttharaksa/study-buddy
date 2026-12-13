import { hm } from '@/src/utils/time';
import { appNow } from '@/src/utils/clock';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { ACTIVITY_PRESETS, quickLog } from '@/src/components/ActivityViews';
import { ColorPicker, DateField, DayPicker, TimeField } from '@/src/components/pickers';
import { Button, Card, Chip, Field, haptic, Screen, Segmented, T, ToggleRow } from '@/src/components/ui';
import { ensurePermission } from '@/src/services/notifications';
import { SUBJECT_COLORS, useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import type { Activity } from '@/src/types';
import { activitiesOn } from '@/src/utils/schedule';
import { addDays, DAY_NAMES_TH, formatThaiDate, startOfDay, toMinutes, uid, ymd } from '@/src/utils/time';

const EMOJIS = ['🏃', '📖', '🎸', '👥', '💼', '⚽', '🧘', '🙋', '🎨', '🎮', '🍽️', '🏊', '🚌', '💊', '🛒', '✨'];
const REMIND = [-1, 0, 5, 10, 15, 30, 60];

export default function ActivityEditor() {
  const { id, preset } = useLocalSearchParams<{ id: string; preset?: string }>();
  const t = useTheme();
  const navigation = useNavigation();
  const state = useApp();
  const existing = state.activities.find((a) => a.id === id);
  const p = ACTIVITY_PRESETS.find((x) => x.title === preset);

  const [a, setA] = useState<Activity>(
    () =>
      existing ?? {
        id: uid(),
        title: p?.title ?? '',
        emoji: p?.emoji ?? '✨',
        color: p?.color ?? SUBJECT_COLORS[state.activities.length % SUBJECT_COLORS.length],
        repeat: 'weekly',
        date: ymd(appNow()),
        days: [appNow().getDay() as Activity['days'][number]],
        start: '17:00',
        end: '18:00',
        remindBefore: 10,
        alarmStyle: true,
        skipHolidays: false,
      },
  );
  const set = (patch: Partial<Activity>) => setA((x) => ({ ...x, ...patch }));

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'แก้ไขกิจกรรม' : 'เพิ่มกิจกรรม' });
  }, [navigation, existing]);

  // หาครั้งถัดไปเพื่อแสดงตัวอย่าง
  const preview = { ...state, activities: [a] };
  let nextAt: Date | null = null;
  for (let i = 0; i < 60 && !nextAt; i++) {
    const it = activitiesOn(preview, addDays(startOfDay(appNow()), i))[0];
    if (it && it.start > appNow()) nextAt = it.start;
  }

  const save = async () => {
    if (!a.title.trim()) {
      Alert.alert('กรุณาใส่ชื่อกิจกรรม');
      return;
    }
    if (a.repeat === 'weekly' && !a.days.length) {
      Alert.alert('เลือกวันอย่างน้อย 1 วัน');
      return;
    }
    if (a.end && toMinutes(a.end) <= toMinutes(a.start)) {
      Alert.alert('เวลาไม่ถูกต้อง', 'เวลาจบต้องหลังเวลาเริ่ม');
      return;
    }
    if (a.remindBefore >= 0) await ensurePermission();
    state.saveActivity({ ...a, title: a.title.trim(), location: a.location?.trim() || undefined, note: a.note?.trim() || undefined });
    haptic('success');
    router.back();
  };

  return (
    <Screen>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {EMOJIS.map((e) => (
          <Pressable
            key={e}
            onPress={() => {
              haptic();
              set({ emoji: e });
            }}
            style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: a.emoji === e ? tint(a.color, 0.25) : t.cardAlt,
              borderWidth: 2,
              borderColor: a.emoji === e ? a.color : 'transparent',
            }}
          >
            <T size={24}>{e}</T>
          </Pressable>
        ))}
      </ScrollView>

      <Field label="ชื่อกิจกรรม *" value={a.title} onChangeText={(v) => set({ title: v })} placeholder="เช่น ซ้อมฟุตบอล, ติวคณิต" />
      <Field label="สถานที่" value={a.location ?? ''} onChangeText={(v) => set({ location: v })} placeholder="เช่น สนามกีฬา, ห้องสมุด" />

      <Segmented
        value={a.repeat}
        onChange={(v) => set({ repeat: v })}
        options={[
          { key: 'weekly', label: 'ทุกสัปดาห์', icon: 'repeat' },
          { key: 'once', label: 'ครั้งเดียว', icon: 'calendar-outline' },
        ]}
      />
      {a.repeat === 'weekly' ? (
        <>
          <DayPicker value={a.days} onChange={(d) => set({ days: d })} />
          <ToggleRow label="งดในวันหยุดนักขัตฤกษ์" value={a.skipHolidays} onChange={(v) => set({ skipHolidays: v })} />
        </>
      ) : (
        <DateField label="วันที่" value={a.date} onChange={(v) => set({ date: v })} />
      )}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <TimeField label="เริ่ม" value={a.start} onChange={(v) => set({ start: v })} />
        <TimeField label="จบ" value={a.end ?? a.start} onChange={(v) => set({ end: v })} />
      </View>

      <Card>
        <T weight="700">🔔 เตือนก่อนเริ่ม</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {REMIND.map((m) => (
            <Chip
              key={m}
              label={m < 0 ? 'ไม่เตือน' : m === 0 ? 'ตรงเวลา' : `${m} นาที`}
              active={a.remindBefore === m}
              onPress={() => set({ remindBefore: m })}
            />
          ))}
        </View>
        {a.remindBefore >= 0 && (
          <ToggleRow
            icon="alarm-outline"
            label="ปลุกแบบนาฬิกาปลุก"
            hint="เสียงปลุก + หน้าจอปลุกเต็มจอ + ปลุกซ้ำทุก 2 นาทีจนกว่าจะกดปิด"
            value={a.alarmStyle}
            onChange={(v) => set({ alarmStyle: v })}
          />
        )}
      </Card>

      <T size={13} sub weight="600">สี</T>
      <ColorPicker colors={SUBJECT_COLORS} value={a.color} onChange={(c) => set({ color: c })} />
      <Field label="บันทึก" value={a.note ?? ''} onChangeText={(v) => set({ note: v })} multiline placeholder="ของที่ต้องเตรียม, รายละเอียด..." />

      <Card style={{ backgroundColor: t.primarySoft, borderColor: t.primarySoft }}>
        <T weight="700" color={t.primary}>
          {nextAt ? `ครั้งถัดไป: วัน${DAY_NAMES_TH[nextAt.getDay()]} ${formatThaiDate(nextAt)} เวลา ${hm(a.start)}` : 'ไม่มีรอบถัดไป'}
        </T>
      </Card>

      <Button icon="checkmark" title="บันทึก" onPress={save} />
      {existing && (
        <>
          <Button
            variant="soft"
            icon="checkmark-done-outline"
            title="บันทึกว่าทำกิจกรรมนี้แล้ววันนี้"
            onPress={() => {
              quickLog(existing);
              Alert.alert('บันทึกแล้ว ✅', 'ดูได้ที่แท็บ ตาราง → บันทึก');
            }}
          />
          <Button
            variant="danger"
            icon="trash-outline"
            title="ลบกิจกรรม"
            onPress={() =>
              Alert.alert('ลบกิจกรรมนี้?', 'บันทึกที่เคยจดไว้จะยังอยู่', [
                { text: 'ยกเลิก', style: 'cancel' },
                {
                  text: 'ลบ',
                  style: 'destructive',
                  onPress: () => {
                    state.deleteActivity(a.id);
                    router.back();
                  },
                },
              ])
            }
          />
        </>
      )}
    </Screen>
  );
}
