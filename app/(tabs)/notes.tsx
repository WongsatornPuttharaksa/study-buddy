import { hm } from '@/src/utils/time';
import { appNow } from '@/src/utils/clock';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { animate, Badge, Card, Chip, EmptyState, Field, haptic, IconButton, Screen, Segmented, T } from '@/src/components/ui';
import { useNow } from '@/src/hooks';
import { useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import type { Task } from '@/src/types';
import { daysBetween, formatThaiDate, formatTime, relativeFromNow } from '@/src/utils/time';
import { subjectLabel } from '@/src/utils/subject';

export default function NotesTab() {
  const navigation = useNavigation();
  const [tab, setTab] = useState<'tasks' | 'notes'>('tasks');

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ marginRight: 12 }}>
          <IconButton
            icon="add-circle"
            size={26}
            onPress={() =>
              router.push({ pathname: tab === 'tasks' ? '/task/[id]' : '/note/[id]', params: { id: 'new' } })
            }
          />
        </View>
      ),
    });
  });

  return (
    <Screen>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { key: 'tasks', label: 'งาน / สอบ', icon: 'checkbox-outline' },
          { key: 'notes', label: 'โน้ตช่วยจำ', icon: 'document-text-outline' },
        ]}
      />
      {tab === 'tasks' ? <TaskList /> : <NoteGrid />}
    </Screen>
  );
}

function TaskList() {
  const t = useTheme();
  const now = useNow(60000);
  const { tasks, subjects, toggleTask } = useApp();
  const [showDone, setShowDone] = useState(false);
  const subj = new Map(subjects.map((s) => [s.id, s]));

  const groups = useMemo(() => {
    const pending = tasks.filter((x) => !x.done).sort((a, b) => a.due.localeCompare(b.due));
    const g: { title: string; color?: string; items: Task[] }[] = [
      { title: '⏰ เลยกำหนด', color: t.danger, items: [] },
      { title: '🔥 วันนี้', color: t.warning, items: [] },
      { title: '📅 พรุ่งนี้', items: [] },
      { title: '🗓️ 7 วันข้างหน้า', items: [] },
      { title: '🔭 หลังจากนั้น', items: [] },
    ];
    for (const task of pending) {
      const due = new Date(task.due);
      const d = daysBetween(now, due);
      if (due < now) g[0].items.push(task);
      else if (d === 0) g[1].items.push(task);
      else if (d === 1) g[2].items.push(task);
      else if (d <= 7) g[3].items.push(task);
      else g[4].items.push(task);
    }
    return g.filter((x) => x.items.length);
  }, [tasks, now, t]);

  const done = tasks.filter((x) => x.done);

  if (!tasks.length) {
    return (
      <EmptyState
        icon="checkbox-outline"
        title="ยังไม่มีงานหรือวันสอบ"
        subtitle="เพิ่มการบ้าน โปรเจกต์ หรือวันสอบ แอปจะเตือนล่วงหน้าให้"
      />
    );
  }

  const row = (task: Task) => {
    const s = task.subjectId ? subj.get(task.subjectId) : undefined;
    const due = new Date(task.due);
    return (
      <Card key={task.id} accent={s?.color} onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}>
        <View style={styles.taskRow}>
          <Pressable
            hitSlop={10}
            onPress={() => {
              haptic(task.done ? 'light' : 'success');
              animate();
              toggleTask(task.id);
            }}
          >
            <Ionicons name={task.done ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={task.done ? t.success : t.sub} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <T weight="700" style={task.done ? { textDecorationLine: 'line-through', opacity: 0.6 } : undefined} numberOfLines={2}>
              {task.title}
            </T>
            <T sub size={12}>
              {s ? `${s.name} • ` : ''}
              {formatThaiDate(due, { weekday: true })} {hm(due)}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            {task.kind === 'exam' && <Badge label="สอบ" color={t.danger} />}
            {task.kind === 'project' && <Badge label="โปรเจกต์" color={t.primary} />}
            {!task.done && <T size={12} weight="700" color={due < now ? t.danger : t.primary}>{relativeFromNow(due, now)}</T>}
          </View>
        </View>
      </Card>
    );
  };

  return (
    <>
      {groups.length === 0 && <T sub>ไม่มีงานค้าง เก่งมาก! 🎉</T>}
      {groups.map((g) => (
        <View key={g.title} style={{ gap: 8 }}>
          <T weight="800" color={g.color}>{g.title} ({g.items.length})</T>
          {g.items.map(row)}
        </View>
      ))}
      {done.length > 0 && (
        <>
          <Chip label={`${showDone ? 'ซ่อน' : 'แสดง'}ที่ทำเสร็จแล้ว (${done.length})`} onPress={() => setShowDone(!showDone)} />
          {showDone && done.map(row)}
        </>
      )}
    </>
  );
}

function NoteGrid() {
  const t = useTheme();
  const { notes, subjects } = useApp();
  const [q, setQ] = useState('');
  const subj = new Map(subjects.map((s) => [s.id, s]));
  const filtered = notes
    .filter((n) => !q || `${n.title} ${n.body} ${n.checklist.map((c) => c.text).join(' ')}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));

  if (!notes.length) {
    return (
      <EmptyState
        icon="document-text-outline"
        title="ยังไม่มีโน้ต"
        subtitle="จดสรุปบทเรียน เช็กลิสต์ของที่ต้องเตรียม หรือตั้งเตือนความจำก็ได้"
      />
    );
  }

  return (
    <>
      <Field value={q} onChangeText={setQ} placeholder="🔍 ค้นหาโน้ต" />
      <View style={styles.grid}>
        {filtered.map((n) => {
          const s = n.subjectId ? subj.get(n.subjectId) : undefined;
          const doneCount = n.checklist.filter((c) => c.done).length;
          return (
            <Pressable
              key={n.id}
              onPress={() => router.push({ pathname: '/note/[id]', params: { id: n.id } })}
              style={({ pressed }) => [
                styles.note,
                { backgroundColor: t.dark ? tint(n.color, 0.22) : n.color, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 4 }}>
                <T weight="800" numberOfLines={2} style={{ flex: 1 }} color={t.dark ? t.text : '#1C1C28'}>
                  {n.title || 'ไม่มีชื่อ'}
                </T>
                {n.pinned && <Ionicons name="pin" size={14} color={t.dark ? t.text : '#1C1C28'} />}
              </View>
              {!!n.body && (
                <T size={13} numberOfLines={6} color={t.dark ? t.sub : '#45455A'}>{n.body}</T>
              )}
              {n.checklist.length > 0 && (
                <T size={12} weight="600" color={t.dark ? t.sub : '#45455A'}>
                  ☑ {doneCount}/{n.checklist.length} รายการ
                </T>
              )}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 'auto' }}>
                {s && <Badge label={subjectLabel(s)} color={s.color} />}
                {n.remindAt && new Date(n.remindAt) > appNow() && <Badge label="⏰ เตือน" color={t.primary} />}
              </View>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  taskRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  note: { width: '48%', flexGrow: 1, minHeight: 130, borderRadius: 18, padding: 12, gap: 6 },
});
