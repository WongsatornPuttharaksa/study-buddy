import { ScrollView } from 'react-native';

import { Chip } from '@/src/components/ui';
import { useApp } from '@/src/store';

export function SubjectSelect({ value, onChange }: { value?: string; onChange: (id?: string) => void }) {
  const subjects = useApp((s) => s.subjects);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      <Chip label="ไม่ระบุวิชา" active={!value} onPress={() => onChange(undefined)} />
      {subjects.map((s) => (
        <Chip key={s.id} label={s.code || s.name} color={s.color} active={value === s.id} onPress={() => onChange(s.id)} />
      ))}
    </ScrollView>
  );
}
