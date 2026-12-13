import { hm } from '@/src/utils/time';
import { appNow } from '@/src/utils/clock';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { DateField, TimeField } from '@/src/components/pickers';
import { SubjectSelect } from '@/src/components/SubjectSelect';
import { Button, Card, Chip, Field, haptic, Screen, T, ToggleRow } from '@/src/components/ui';
import { useApp } from '@/src/store';
import type { Task, TaskKind } from '@/src/types';
import { nextClassOf } from '@/src/utils/schedule';
import { addDays, atTime, DAY_NAMES_TH, formatTime, parseYMD, relativeFromNow, uid, ymd } from '@/src/utils/time';

const KINDS: { kind: TaskKind; label: string }[] = [
  { kind: 'homework', label: '📌 การบ้าน' },
  { kind: 'exam', label: '📝 สอบ' },
  { kind: 'project', label: '🧩 โปรเจกต์' },
  { kind: 'other', label: '✨ อื่น ๆ' },
];

const REMINDERS: { min: number; label: string }[] = [
  { min: 0, label: 'ตอนถึงเวลา' },
  { min: 30, label: '30 นาที' },
  { min: 60, label: '1 ชม.' },
  { min: 180, label: '3 ชม.' },
  { min: 1440, label: '1 วัน' },
  { min: 2880, label: '2 วัน' },
  { min: 4320, label: '3 วัน' },
  { min: 10080, label: '1 สัปดาห์' },
];

export default function TaskEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const navigation = useNavigation();
  const state = useApp();
  const { tasks, saveTask, deleteTask } = state;
  const existing = tasks.find((x) => x.id === id);
  const [task, setTask] = useState<Task>(
    () =>
      existing ?? {
        id: uid(),
        title: '',
        kind: 'homework',
        due: atTime(addDays(appNow(), 1), '23:59').toISOString(),
        remindBefore: [1440, 180],
        done: false,
      },
  );
  const due = new Date(task.due);
  const nextClass = task.subjectId ? nextClassOf(state, task.subjectId) : undefined;
  const quick: { label: string; at: Date }[] = [
    ...(nextClass
      ? [{ label: `📚 คาบหน้า (${DAY_NAMES_TH[nextClass.start.getDay()]} ${hm(nextClass.session.start)})`, at: nextClass.start }]
      : []),
    { label: 'คืนนี้', at: atTime(appNow(), '23:59') },
    { label: 'พรุ่งนี้', at: atTime(addDays(appNow(), 1), '23:59') },
    { label: '3 วัน', at: atTime(addDays(appNow(), 3), '23:59') },
    { label: 'สัปดาห์หน้า', at: atTime(addDays(appNow(), 7), '23:59') },
  ];

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'แก้ไขงาน' : 'เพิ่มงาน / วันสอบ' });
  }, [navigation, existing]);

  const set = (patch: Partial<Task>) => setTask((x) => ({ ...x, ...patch }));

  const save = () => {
    if (!task.title.trim()) {
      Alert.alert('กรุณาใส่ชื่องาน');
      return;
    }
    saveTask({ ...task, title: task.title.trim() });
    haptic('success');
    router.back();
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {KINDS.map((k) => (
          <Chip
            key={k.kind}
            label={k.label}
            active={task.kind === k.kind}
            onPress={() =>
              set({
                kind: k.kind,
                // วันสอบ: ค่าเริ่มต้นให้เตือนล่วงหน้ามากขึ้น
                remindBefore: !existing && k.kind === 'exam' ? [10080, 1440, 120] : task.remindBefore,
              })
            }
          />
        ))}
      </View>
      <Field
        label={task.kind === 'exam' ? 'สอบอะไร' : 'ชื่องาน'}
        value={task.title}
        onChangeText={(v) => set({ title: v })}
        placeholder={task.kind === 'exam' ? 'เช่น สอบกลางภาค' : 'เช่น แบบฝึกหัดบทที่ 3'}
        autoFocus={!existing}
      />
      <T size={13} sub weight="600">วิชา</T>
      <SubjectSelect
        value={task.subjectId}
        onChange={(v) => {
          // งานใหม่: เลือกวิชาแล้วตั้งกำหนดส่งเป็นคาบหน้าให้อัตโนมัติ
          const nc = !existing && v ? nextClassOf(state, v) : undefined;
          set(nc ? { subjectId: v, due: nc.start.toISOString() } : { subjectId: v });
        }}
      />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {quick.map((q) => (
          <Chip
            key={q.label}
            label={q.label}
            active={Math.abs(due.getTime() - q.at.getTime()) < 60000}
            onPress={() => set({ due: q.at.toISOString() })}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <DateField
          label={task.kind === 'exam' ? 'วันสอบ' : 'กำหนดส่ง'}
          value={ymd(due)}
          onChange={(d) => set({ due: atTime(parseYMD(d), formatTime(due)).toISOString() })}
        />
        <TimeField label="เวลา" value={formatTime(due)} onChange={(v) => set({ due: atTime(due, v).toISOString() })} />
      </View>
      <T sub size={13}>⏳ {relativeFromNow(due)}</T>

      <Card>
        <T weight="700">🔔 เตือนล่วงหน้า</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {REMINDERS.map((r) => (
            <Chip
              key={r.min}
              label={r.label}
              active={task.remindBefore.includes(r.min)}
              onPress={() =>
                set({
                  remindBefore: task.remindBefore.includes(r.min)
                    ? task.remindBefore.filter((x) => x !== r.min)
                    : [...task.remindBefore, r.min].sort((a, b) => b - a),
                })
              }
            />
          ))}
        </View>
      </Card>

      <Field label="รายละเอียด" value={task.detail ?? ''} onChangeText={(v) => set({ detail: v })} multiline placeholder="หน้า/บทที่ต้องอ่าน, ส่งทางไหน, ของที่ต้องเตรียม..." />

      {existing && <ToggleRow icon="checkmark-done-outline" label="ทำเสร็จแล้ว" value={task.done} onChange={(v) => set({ done: v })} />}

      <Button icon="checkmark" title="บันทึก" onPress={save} />
      {existing && (
        <Button
          icon="trash-outline"
          variant="danger"
          title="ลบ"
          onPress={() =>
            Alert.alert('ลบรายการนี้?', undefined, [
              { text: 'ยกเลิก', style: 'cancel' },
              {
                text: 'ลบ',
                style: 'destructive',
                onPress: () => {
                  deleteTask(task.id);
                  router.back();
                },
              },
            ])
          }
        />
      )}
    </Screen>
  );
}
