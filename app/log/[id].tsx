import { appNow } from '@/src/utils/clock';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { ACTIVITY_PRESETS, MOODS } from '@/src/components/ActivityViews';
import { DateField, TimeField } from '@/src/components/pickers';
import { Button, Chip, Field, haptic, Screen, T } from '@/src/components/ui';
import { useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import type { ActivityLog } from '@/src/types';
import { formatTime, uid, ymd } from '@/src/utils/time';

const DURATIONS = [15, 30, 45, 60, 90, 120, 180];

export default function LogEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const navigation = useNavigation();
  const { activityLogs, activities, saveLog, deleteLog } = useApp();
  const existing = activityLogs.find((l) => l.id === id);
  const [log, setLog] = useState<ActivityLog>(
    () =>
      existing ?? {
        id: uid(),
        title: '',
        emoji: '✨',
        color: '#5B5BD6',
        date: ymd(appNow()),
        time: formatTime(appNow()),
        createdAt: appNow().toISOString(),
      },
  );
  const set = (patch: Partial<ActivityLog>) => setLog((x) => ({ ...x, ...patch }));

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'แก้ไขบันทึก' : 'บันทึกกิจกรรม' });
  }, [navigation, existing]);

  // ทางลัด: กิจกรรมที่ตั้งไว้ + ตัวอย่าง
  const shortcuts = [
    ...activities.map((a) => ({ key: a.id, emoji: a.emoji, title: a.title, color: a.color, activityId: a.id as string | undefined })),
    ...ACTIVITY_PRESETS.filter((p) => !activities.some((a) => a.title === p.title)).map((p) => ({ key: p.title, ...p, activityId: undefined })),
  ];

  const save = () => {
    if (!log.title.trim()) {
      Alert.alert('กรุณาใส่ชื่อกิจกรรม');
      return;
    }
    saveLog({ ...log, title: log.title.trim(), note: log.note?.trim() || undefined });
    haptic('success');
    router.back();
  };

  return (
    <Screen>
      {!existing && (
        <>
          <T size={13} sub weight="600">เลือกด่วน</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {shortcuts.map((s) => (
              <Pressable
                key={s.key}
                onPress={() => {
                  haptic();
                  set({ title: s.title, emoji: s.emoji, color: s.color, activityId: s.activityId });
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 14,
                  backgroundColor: log.title === s.title ? tint(s.color, 0.25) : t.cardAlt,
                }}
              >
                <T size={18}>{s.emoji}</T>
                <T size={13} weight="600">{s.title}</T>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      <Field label="ทำอะไร *" value={log.title} onChangeText={(v) => set({ title: v })} placeholder="เช่น วิ่ง 3 กม., อ่านบทที่ 4" />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <DateField label="วันที่" value={log.date} onChange={(v) => set({ date: v })} />
        <TimeField label="เวลา" value={log.time ?? '12:00'} onChange={(v) => set({ time: v })} />
      </View>

      <T size={13} sub weight="600">ใช้เวลา</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {DURATIONS.map((m) => (
          <Chip
            key={m}
            label={m < 60 ? `${m} นาที` : `${m / 60} ชม.`}
            active={log.minutes === m}
            onPress={() => set({ minutes: log.minutes === m ? undefined : m })}
          />
        ))}
      </View>

      <T size={13} sub weight="600">รู้สึกยังไง</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {MOODS.map((m) => (
          <Pressable
            key={m}
            onPress={() => {
              haptic();
              set({ mood: log.mood === m ? undefined : m });
            }}
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: log.mood === m ? t.primarySoft : t.cardAlt,
              borderWidth: 2,
              borderColor: log.mood === m ? t.primary : 'transparent',
            }}
          >
            <T size={26}>{m}</T>
          </Pressable>
        ))}
      </View>

      <Field label="บันทึก" value={log.note ?? ''} onChangeText={(v) => set({ note: v })} multiline placeholder="วันนี้ได้อะไรบ้าง..." />

      <Button icon="checkmark" title="บันทึก" onPress={save} />
      {existing && (
        <Button
          variant="danger"
          icon="trash-outline"
          title="ลบบันทึก"
          onPress={() => {
            deleteLog(log.id);
            router.back();
          }}
        />
      )}
    </Screen>
  );
}
