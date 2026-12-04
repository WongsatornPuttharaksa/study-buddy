import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { haptic } from '@/src/components/ui';
import { useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import { needsName, subjectLabel } from '@/src/utils/subject';

export function SubjectSelect({ value, onChange }: { value?: string; onChange: (id?: string) => void }) {
  const t = useTheme();
  const subjects = useApp((s) => s.subjects);

  const pill = (key: string, label: string, color: string | undefined, active: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={() => {
        haptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: active ? tint(color ?? t.primary, t.dark ? 0.3 : 0.16) : t.card,
          borderColor: active ? (color ?? t.primary) : t.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      {color ? <View style={[styles.dot, { backgroundColor: color }]} /> : null}
      <Text numberOfLines={1} style={{ color: t.text, fontSize: 13, fontWeight: active ? '700' : '500', maxWidth: 180 }}>
        {label}
      </Text>
      {active && <Ionicons name="checkmark" size={14} color={color ?? t.primary} />}
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      {pill('none', 'ไม่ระบุวิชา', undefined, !value, () => onChange(undefined))}
      {subjects.map((s) => pill(s.id, subjectLabel(s), s.color, value === s.id, () => onChange(s.id)))}
      {subjects.some(needsName) &&
        pill('rename', '✏️ ตั้งชื่อวิชา', undefined, false, () => router.push('/rename-subjects'))}
      {subjects.length === 0 &&
        pill('add', '+ เพิ่มวิชา', undefined, false, () => router.push({ pathname: '/subject/[id]', params: { id: 'new' } }))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
