import { hm } from '@/src/utils/time';
import { appNow } from '@/src/utils/clock';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, Button, Card, EmptyState, haptic, T } from '@/src/components/ui';
import { useNow } from '@/src/hooks';
import { useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import type { Activity, ActivityLog } from '@/src/types';
import { activitiesOn } from '@/src/utils/schedule';
import {
  addDays,
  DAY_NAMES_TH,
  daysLabel,
  formatDuration,
  formatThaiDate,
  parseYMD,
  relativeFromNow,
  startOfDay,
  toMinutes,
  uid,
  ymd,
} from '@/src/utils/time';

export const ACTIVITY_PRESETS: { emoji: string; title: string; color: string }[] = [
  { emoji: '🏃', title: 'ออกกำลังกาย', color: '#30A46C' },
  { emoji: '📖', title: 'ติวหนังสือ', color: '#0090FF' },
  { emoji: '🎸', title: 'ชมรม', color: '#8E4EC6' },
  { emoji: '👥', title: 'ประชุมกลุ่ม', color: '#F76B15' },
  { emoji: '💼', title: 'ทำงานพาร์ทไทม์', color: '#978365' },
  { emoji: '⚽', title: 'กีฬา', color: '#12A594' },
  { emoji: '🧘', title: 'พักผ่อน / สมาธิ', color: '#D6409F' },
  { emoji: '🙋', title: 'จิตอาสา', color: '#E5484D' },
];

/** บันทึกกิจกรรมนี้ว่าทำแล้ววันนี้ */
export function quickLog(a: Activity) {
  const minutes = a.end ? Math.max(0, toMinutes(a.end) - toMinutes(a.start)) : undefined;
  useApp.getState().saveLog({
    id: uid(),
    title: a.title,
    emoji: a.emoji,
    color: a.color,
    activityId: a.id,
    date: ymd(appNow()),
    time: a.start,
    minutes: minutes || undefined,
    createdAt: appNow().toISOString(),
  });
  haptic('success');
}

function ActivityCard({ a, at, now, logged }: { a: Activity; at?: Date; now: Date; logged?: boolean }) {
  const t = useTheme();
  return (
    <Card accent={a.color} onPress={() => router.push({ pathname: '/activity/[id]', params: { id: a.id } })}>
      <View style={styles.row}>
        <View style={[styles.emoji, { backgroundColor: tint(a.color, t.dark ? 0.25 : 0.14) }]}>
          <T size={22}>{a.emoji}</T>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="700" numberOfLines={1}>{a.title}</T>
          <T sub size={13} numberOfLines={1}>
            {hm(a.start)}
            {a.end ? `–${hm(a.end)}` : ''}
            {a.repeat === 'weekly' ? ` • ${daysLabel(a.days)}` : a.date ? ` • ${formatThaiDate(parseYMD(a.date))}` : ''}
            {a.location ? ` • 📍${a.location}` : ''}
          </T>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
            {a.remindBefore >= 0 && (
              <Badge
                label={`${a.alarmStyle ? '⏰ ปลุก' : '🔔 เตือน'}${a.remindBefore ? ` ก่อน ${a.remindBefore} นาที` : 'ตรงเวลา'}`}
                color={a.alarmStyle ? t.warning : t.primary}
              />
            )}
            {at && at > now && <Badge label={relativeFromNow(at, now)} color={t.sub} />}
          </View>
        </View>
        {at && (
          <Pressable
            hitSlop={8}
            disabled={logged}
            onPress={() => quickLog(a)}
            style={[styles.check, { backgroundColor: logged ? t.success : t.cardAlt }]}
          >
            <Ionicons name="checkmark" size={20} color={logged ? '#fff' : t.sub} />
          </Pressable>
        )}
      </View>
    </Card>
  );
}

export function ActivitySchedule() {
  const t = useTheme();
  const now = useNow(60000);
  const state = useApp();
  const today = startOfDay(now);
  const loggedToday = new Set(state.activityLogs.filter((l) => l.date === ymd(today)).map((l) => l.activityId));

  const week = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => ({ d, items: activitiesOn(state, d) })),
    [state.activities, state.customHolidays, state.disabledHolidays, ymd(today)],
  );

  if (!state.activities.length) {
    return (
      <>
        <EmptyState
          icon="flag-outline"
          title="ยังไม่มีกิจกรรม"
          subtitle="เพิ่มชมรม กีฬา ติวหนังสือ งานพาร์ทไทม์ หรืออะไรก็ได้ ตั้งให้ปลุกเหมือนนาฬิกาปลุกได้ด้วย"
          action={<Button icon="add" title="เพิ่มกิจกรรม" onPress={() => router.push({ pathname: '/activity/[id]', params: { id: 'new' } })} />}
        />
        <T size={13} sub weight="600">หรือเริ่มจากตัวอย่าง</T>
        <View style={styles.presets}>
          {ACTIVITY_PRESETS.map((p) => (
            <Pressable
              key={p.title}
              onPress={() => router.push({ pathname: '/activity/[id]', params: { id: 'new', preset: p.title } })}
              style={[styles.preset, { backgroundColor: tint(p.color, t.dark ? 0.22 : 0.12) }]}
            >
              <T size={22}>{p.emoji}</T>
              <T size={12} weight="700" numberOfLines={1}>{p.title}</T>
            </Pressable>
          ))}
        </View>
      </>
    );
  }

  const later = state.activities
    .filter((a) => a.repeat === 'once' && a.date && parseYMD(a.date) > addDays(today, 6))
    .sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));

  return (
    <>
      {week.map(({ d, items }, i) =>
        items.length === 0 && i > 0 ? null : (
          <View key={ymd(d)} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <T weight="800" size={16}>{i === 0 ? 'วันนี้' : i === 1 ? 'พรุ่งนี้' : `วัน${DAY_NAMES_TH[d.getDay()]}`}</T>
              <T sub size={13}>{formatThaiDate(d)}</T>
            </View>
            {items.length === 0 ? (
              <T sub size={13}>ไม่มีกิจกรรมวันนี้ ✨</T>
            ) : (
              items.map((it) => (
                <ActivityCard key={it.activity.id + ymd(d)} a={it.activity} at={it.start} now={now} logged={i === 0 && loggedToday.has(it.activity.id)} />
              ))
            )}
          </View>
        ),
      )}
      {later.length > 0 && (
        <>
          <T weight="800" size={16} style={{ marginTop: 4 }}>หลังจากนั้น</T>
          {later.map((a) => (
            <ActivityCard key={a.id} a={a} now={now} />
          ))}
        </>
      )}
      <T sub size={12} style={{ textAlign: 'center' }}>กด ✓ เพื่อบันทึกว่าทำกิจกรรมนี้แล้ววันนี้</T>
    </>
  );
}

export const MOODS = ['😄', '🙂', '😐', '😩', '🔥'];

export function ActivityLogList() {
  const t = useTheme();
  const logs = useApp((s) => s.activityLogs);
  const today = startOfDay(appNow());
  const weekStart = ymd(addDays(today, -6));
  const weekLogs = logs.filter((l) => l.date >= weekStart);
  const weekMin = weekLogs.reduce((s, l) => s + (l.minutes ?? 0), 0);

  // นับวันต่อเนื่องที่มีบันทึก (streak)
  const days = new Set(logs.map((l) => l.date));
  let streak = 0;
  for (let d = today; days.has(ymd(d)); d = addDays(d, -1)) streak++;

  const groups = useMemo(() => {
    const map = new Map<string, ActivityLog[]>();
    for (const l of [...logs].sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''))) {
      map.set(l.date, [...(map.get(l.date) ?? []), l]);
    }
    return [...map.entries()].slice(0, 60);
  }, [logs]);

  return (
    <>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="กิจกรรม 7 วัน" value={String(weekLogs.length)} icon="flag-outline" color={t.primary} />
        <Stat label="เวลารวม" value={weekMin ? formatDuration(weekMin) : '—'} icon="time-outline" color={t.success} />
        <Stat label="ต่อเนื่อง" value={`${streak} วัน`} icon="flame-outline" color={t.warning} />
      </View>
      <Button icon="add" title="บันทึกกิจกรรม" onPress={() => router.push({ pathname: '/log/[id]', params: { id: 'new' } })} />
      {groups.length === 0 && (
        <EmptyState icon="journal-outline" title="ยังไม่มีบันทึก" subtitle="จดว่าวันนี้ทำอะไรไปบ้าง ใช้เวลาเท่าไหร่ รู้สึกยังไง" />
      )}
      {groups.map(([date, items]) => {
        const d = parseYMD(date);
        return (
          <View key={date} style={{ gap: 8 }}>
            <T weight="800" size={15} style={{ marginTop: 4 }}>
              {date === ymd(today) ? 'วันนี้' : date === ymd(addDays(today, -1)) ? 'เมื่อวาน' : `วัน${DAY_NAMES_TH[d.getDay()]}`}{' '}
              <T sub size={13}>{formatThaiDate(d)}</T>
            </T>
            {items.map((l) => (
              <Card key={l.id} onPress={() => router.push({ pathname: '/log/[id]', params: { id: l.id } })}>
                <View style={styles.row}>
                  <View style={[styles.emoji, { backgroundColor: tint(l.color, t.dark ? 0.25 : 0.14) }]}>
                    <T size={22}>{l.emoji}</T>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T weight="700" numberOfLines={1}>{l.title}</T>
                    <T sub size={13} numberOfLines={2}>
                      {[l.time, l.minutes ? formatDuration(l.minutes) : null, l.note].filter(Boolean).join(' • ') || 'แตะเพื่อเพิ่มรายละเอียด'}
                    </T>
                  </View>
                  {l.mood ? <T size={22}>{l.mood}</T> : null}
                </View>
              </Card>
            ))}
          </View>
        );
      })}
    </>
  );
}

function Stat({ label, value, icon, color }: { label: string; value: string; icon: 'flag-outline' | 'time-outline' | 'flame-outline'; color: string }) {
  return (
    <Card style={{ flex: 1, padding: 12, gap: 2 }}>
      <Ionicons name={icon} size={18} color={color} />
      <T weight="800" size={17} numberOfLines={1}>{value}</T>
      <T sub size={11}>{label}</T>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  emoji: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  check: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  preset: { width: '23%', flexGrow: 1, alignItems: 'center', gap: 4, paddingVertical: 12, borderRadius: 16 },
});
