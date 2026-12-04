import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { Alert, View } from 'react-native';

import { ColorPicker, DayPicker, TimeField } from '@/src/components/pickers';
import { Button, Card, Field, haptic, IconButton, Screen, SectionTitle, T } from '@/src/components/ui';
import { SUBJECT_COLORS, useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import type { ClassSession, Subject } from '@/src/types';
import { findConflicts } from '@/src/utils/schedule';
import { DAY_NAMES_TH, fromMinutes, toMinutes, uid } from '@/src/utils/time';

export default function SubjectEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const navigation = useNavigation();
  const { subjects, sessions: allSessions, saveSubject, deleteSubject, tasks, notes } = useApp();
  const existing = subjects.find((s) => s.id === id);
  const isNew = !existing;

  const [subject, setSubject] = useState<Subject>(
    () => existing ?? { id: uid(), name: '', color: SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length] },
  );
  const [sessions, setSessions] = useState<ClassSession[]>(() =>
    existing
      ? allSessions.filter((s) => s.subjectId === existing.id)
      : [{ id: uid(), subjectId: subject.id, day: 1, start: '09:00', end: '12:00' }],
  );

  useLayoutEffect(() => {
    navigation.setOptions({ title: isNew ? 'เพิ่มวิชา' : 'แก้ไขวิชา' });
  }, [navigation, isNew]);

  const set = (patch: Partial<Subject>) => setSubject((s) => ({ ...s, ...patch }));
  const setSession = (sid: string, patch: Partial<ClassSession>) =>
    setSessions((list) => list.map((s) => (s.id === sid ? { ...s, ...patch } : s)));

  const others = allSessions.filter((s) => s.subjectId !== subject.id);
  const conflicts = findConflicts([...others, ...sessions]);

  const save = () => {
    if (!subject.name.trim()) {
      Alert.alert('กรุณาใส่ชื่อวิชา');
      return;
    }
    const bad = sessions.find((s) => toMinutes(s.end) <= toMinutes(s.start));
    if (bad) {
      Alert.alert('เวลาไม่ถูกต้อง', `คาบวัน${DAY_NAMES_TH[bad.day]} เวลาเลิกต้องหลังเวลาเริ่ม`);
      return;
    }
    saveSubject(
      {
        ...subject,
        name: subject.name.trim(),
        code: subject.code?.trim() || undefined,
        room: subject.room?.trim() || undefined,
        teacher: subject.teacher?.trim() || undefined,
        link: subject.link?.trim() || undefined,
      },
      sessions,
    );
    haptic('success');
    router.back();
  };

  const remove = () =>
    Alert.alert('ลบวิชานี้?', `"${subject.name}" และคาบเรียนทั้งหมดจะถูกลบ`, [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบ',
        style: 'destructive',
        onPress: () => {
          deleteSubject(subject.id);
          router.back();
        },
      },
    ]);

  const relatedTasks = tasks.filter((x) => x.subjectId === subject.id && !x.done);
  const relatedNotes = notes.filter((x) => x.subjectId === subject.id);

  return (
    <Screen>
      <Field
        label="ชื่อวิชา * (แสดงในแอปแทนรหัสวิชา)"
        value={subject.name}
        onChangeText={(v) => set({ name: v })}
        placeholder="เช่น คณิตศาสตร์พื้นฐาน"
        autoFocus={isNew}
      />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Field label="รหัสวิชา" value={subject.code ?? ''} onChangeText={(v) => set({ code: v })} placeholder="ค21101" autoCapitalize="characters" />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="ห้องเรียน" value={subject.room ?? ''} onChangeText={(v) => set({ room: v })} placeholder="301" />
        </View>
      </View>
      <Field label="อาจารย์ผู้สอน" value={subject.teacher ?? ''} onChangeText={(v) => set({ teacher: v })} placeholder="อ.สมชาย" />
      <Field
        label="ลิงก์เรียนออนไลน์ (ถ้ามี)"
        value={subject.link ?? ''}
        onChangeText={(v) => set({ link: v })}
        placeholder="https://meet.google.com/..."
        autoCapitalize="none"
        keyboardType="url"
      />
      <T size={13} sub weight="600">สีประจำวิชา</T>
      <ColorPicker colors={SUBJECT_COLORS} value={subject.color} onChange={(c) => set({ color: c })} />

      <SectionTitle
        title="เวลาเรียน"
        action={
          <Button
            small
            variant="soft"
            icon="add"
            title="เพิ่มคาบ"
            onPress={() => {
              const last = sessions[sessions.length - 1];
              setSessions([
                ...sessions,
                {
                  id: uid(),
                  subjectId: subject.id,
                  day: last ? (((last.day + 1) % 7) as ClassSession['day']) : 1,
                  start: last?.start ?? '09:00',
                  end: last?.end ?? fromMinutes(toMinutes('09:00') + 120),
                },
              ]);
            }}
          />
        }
      />
      {sessions.length === 0 && <T sub>ยังไม่มีเวลาเรียน กด “เพิ่มคาบ”</T>}
      {sessions.map((s) => (
        <Card key={s.id} style={conflicts.has(s.id) ? { borderColor: t.warning, borderWidth: 1.5 } : undefined}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T weight="700">วัน{DAY_NAMES_TH[s.day]}</T>
            <IconButton icon="trash-outline" color={t.danger} onPress={() => setSessions(sessions.filter((x) => x.id !== s.id))} />
          </View>
          <DayPicker single value={[s.day]} onChange={(d) => setSession(s.id, { day: d[0] })} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TimeField label="เริ่ม" value={s.start} onChange={(v) => setSession(s.id, { start: v })} />
            <TimeField label="เลิก" value={s.end} onChange={(v) => setSession(s.id, { end: v })} />
          </View>
          <Field value={s.room ?? ''} onChangeText={(v) => setSession(s.id, { room: v || undefined })} placeholder="ห้องของคาบนี้ (ถ้าต่างจากห้องหลัก)" />
          {conflicts.has(s.id) && <T size={12} color={t.warning}>⚠️ เวลาชนกับคาบอื่น</T>}
          {!isNew && allSessions.some((x) => x.id === s.id) && (
            <Button
              small
              variant="ghost"
              icon="close-circle-outline"
              title="ยกคลาส / งดเรียนบางวัน"
              onPress={() => router.push({ pathname: '/class-cancel', params: { sessionId: s.id } })}
            />
          )}
        </Card>
      ))}

      <Field label="บันทึกเพิ่มเติม" value={subject.note ?? ''} onChangeText={(v) => set({ note: v })} multiline placeholder="เกณฑ์การให้คะแนน, หนังสือที่ใช้, ช่องทางติดต่ออาจารย์..." />

      {!isNew && (relatedTasks.length > 0 || relatedNotes.length > 0) && (
        <Card>
          <T weight="700">ที่เกี่ยวข้องกับวิชานี้</T>
          {relatedTasks.map((x) => (
            <T key={x.id} color={t.primary}>
              📌 {x.title}
            </T>
          ))}
          {relatedNotes.map((x) => (
            <T key={x.id} sub>🗒️ {x.title || 'โน้ต'}</T>
          ))}
        </Card>
      )}

      <Button icon="checkmark" title="บันทึก" onPress={save} />
      {!isNew && <Button icon="trash-outline" variant="danger" title="ลบวิชา" onPress={remove} />}
    </Screen>
  );
}
