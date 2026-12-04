import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Field, haptic, Screen, T } from '@/src/components/ui';
import { useApp } from '@/src/store';
import { DAY_SHORT_TH } from '@/src/utils/time';
import { needsName } from '@/src/utils/subject';

/** ตั้งชื่อวิชาทีเดียวหลายวิชา (เช่น หลังนำเข้าจากรูปที่มีแต่รหัสวิชา) */
export default function RenameSubjects() {
  const { subjects, sessions, saveSubject } = useApp();
  const [showAll, setShowAll] = useState(() => !subjects.some(needsName));
  const list = subjects.filter((s) => showAll || needsName(s));
  const [names, setNames] = useState<Record<string, string>>(() =>
    Object.fromEntries(subjects.map((s) => [s.id, needsName(s) ? '' : s.name])),
  );

  const save = () => {
    for (const s of subjects) {
      const name = names[s.id]?.trim();
      if (name && name !== s.name) {
        saveSubject({ ...s, name, code: s.code || (needsName(s) ? s.name : undefined) }, sessions.filter((x) => x.subjectId === s.id));
      }
    }
    haptic('success');
    router.back();
  };

  return (
    <Screen>
      <T sub>ใส่ชื่อวิชาที่จำง่าย แอปจะแสดงชื่อนี้ทุกที่แทนรหัสวิชา (รหัสยังเก็บไว้ให้)</T>
      {list.map((s) => {
        const days = [...new Set(sessions.filter((x) => x.subjectId === s.id).map((x) => x.day))];
        return (
          <Card key={s.id} accent={s.color}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T weight="700">{s.code || s.name}</T>
              <T sub size={12}>{days.map((d) => DAY_SHORT_TH[d]).join(' ')}</T>
            </View>
            <Field
              value={names[s.id] ?? ''}
              onChangeText={(v) => setNames((n) => ({ ...n, [s.id]: v }))}
              placeholder="เช่น คณิตศาสตร์, ภาษาอังกฤษ"
              returnKeyType="next"
            />
          </Card>
        );
      })}
      {!showAll && <Button small variant="ghost" title="แสดงทุกวิชา" onPress={() => setShowAll(true)} />}
      <Button icon="checkmark" title="บันทึกชื่อวิชา" onPress={save} />
    </Screen>
  );
}
