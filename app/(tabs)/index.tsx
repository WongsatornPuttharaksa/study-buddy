import { MakeupBanner } from '@/src/components/MakeupBanner';
import { is12h } from '@/src/utils/time';
import { hm } from '@/src/utils/time';
import { getAppTimeZone, ZONES } from '@/src/utils/clock';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { subjectLabel } from '@/src/utils/subject';
import { Badge, Button, Card, EmptyState, haptic, ProgressBar, Screen, SectionTitle, T, type IconName } from '@/src/components/ui';
import { useNow } from '@/src/hooks';
import { getActiveHolidays, useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import { activitiesOn, classesOn, holidaysOn, inSemester, nextAlarmTime, nowAndNext } from '@/src/utils/schedule';
import {
  addDays,
  DAY_COLORS,
  DAY_NAMES_TH,
  daysBetween,
  formatDuration,
  formatThaiDate,
  formatTime,
  greeting,
  parseYMD,
  relativeFromNow,
  startOfDay,
  ymd,
} from '@/src/utils/time';

export default function TodayScreen() {
  const t = useTheme();
  const now = useNow(20000);
  const state = useApp();
  const today = startOfDay(now);
  const holidaysToday = holidaysOn(state, today);
  const isOff = holidaysToday.length > 0 && state.settings.skipClassOnHoliday;
  // คาบเรียนชดแสดงเสมอ แม้อยู่นอกภาคเรียนหรือตรงวันหยุด
  const todaysAll = classesOn(state, today).filter((c) => c.makeup || (inSemester(state, today) && !isOff));
  const todays = todaysAll.filter((c) => !c.cancelled);
  const { current, next } = nowAndNext(state, now);

  const upcomingTasks = state.tasks
    .filter((x) => !x.done && new Date(x.due).getTime() > now.getTime() - 86400000)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 4);
  const nextHoliday = getActiveHolidays(state).find((h) => parseYMD(h.date) > today);
  const nextAlarm = state.alarms
    .map((a) => ({ a, at: nextAlarmTime(state, a, now) }))
    .filter((x): x is { a: (typeof state.alarms)[number]; at: Date } => !!x.at)
    .sort((x, y) => x.at.getTime() - y.at.getTime())[0];
  const focusToday = state.focusLogs.filter((f) => f.date === ymd(now)).reduce((s, f) => s + f.minutes, 0);
  const pinned = state.notes.filter((n) => n.pinned);
  const todayActs = activitiesOn(state, today);
  const subjects = new Map(state.subjects.map((s) => [s.id, s]));

  return (
    <Screen>
      <View style={[styles.hero, { backgroundColor: t.primary }, t.shadow]}>
        <View pointerEvents="none" style={[styles.blob, { backgroundColor: tint(t.onPrimary, 0.08), width: 220, height: 220, top: -90, right: -60 }]} />
        <View pointerEvents="none" style={[styles.blob, { backgroundColor: tint(t.onPrimary, 0.06), width: 140, height: 140, bottom: -50, left: -30 }]} />
        <View style={styles.rowBetween}>
          <T size={14} weight="600" color={tint(t.onPrimary, 0.8)}>{greeting(now)}</T>
          <View style={[styles.dayChip, { backgroundColor: tint(t.onPrimary, 0.16) }]}>
            <View style={[styles.dayDot, { backgroundColor: DAY_COLORS[now.getDay()], borderColor: t.onPrimary }]} />
            <T size={12} weight="700" color={t.onPrimary}>{formatThaiDate(now)}</T>
          </View>
        </View>
        {getAppTimeZone() && (
          <Pressable onPress={() => router.push('/timezone')} style={[styles.dayChip, { backgroundColor: tint(t.onPrimary, 0.16), alignSelf: 'flex-start', marginTop: 6 }]}>
            <T size={11} weight="700" color={t.onPrimary}>🌐 เวลา{ZONES.find((z) => z.id === getAppTimeZone())?.name ?? getAppTimeZone()} • {hm(now)}</T>
          </Pressable>
        )}
        <T size={30} weight="800" color={t.onPrimary} style={{ marginTop: 6 }}>
          วัน{DAY_NAMES_TH[now.getDay()]}
        </T>
        <T size={14} color={tint(t.onPrimary, 0.85)}>
          {current
            ? `กำลังเรียน ${current.subject.name}`
            : todays.filter((c) => c.start > now).length
              ? `เหลืออีก ${todays.filter((c) => c.start > now).length} คาบวันนี้`
              : todays.length
                ? 'เรียนครบทุกคาบแล้ววันนี้ 🎉'
                : 'วันนี้ไม่มีเรียน'}
        </T>
        <View style={styles.heroStats}>
          <HeroStat icon="book-outline" label="คาบวันนี้" value={String(todays.length)} />
          <HeroStat icon="checkbox-outline" label="งานค้าง" value={String(state.tasks.filter((x) => !x.done).length)} />
          <HeroStat icon="flame-outline" label="นาทีโฟกัส" value={String(focusToday)} />
        </View>
      </View>

      <View style={styles.quickRow}>
        <QuickAction icon="add-circle-outline" label="การบ้าน" color={t.primary} onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new' } })} />
        <QuickAction icon="create-outline" label="โน้ต" color="#E5A50A" onPress={() => router.push({ pathname: '/note/[id]', params: { id: 'new' } })} />
        <QuickAction icon="flag-outline" label="กิจกรรม" color={t.success} onPress={() => router.push({ pathname: '/activity/[id]', params: { id: 'new' } })} />
        <QuickAction icon="journal-outline" label="บันทึก" color={t.holiday} onPress={() => router.push({ pathname: '/log/[id]', params: { id: 'new' } })} />
        <QuickAction icon="timer-outline" label="โฟกัส" color={t.warning} onPress={() => router.push('/focus')} />
      </View>

      <MakeupBanner />

      {holidaysToday.length > 0 && (
        <Card style={{ backgroundColor: tint(t.holiday, 0.14), borderColor: tint(t.holiday, 0.4) }}>
          <T weight="800" color={t.holiday}>🎉 วันนี้วันหยุด</T>
          <T>{holidaysToday.map((h) => h.name).join(' • ')}</T>
          {isOff && <T sub size={13}>ไม่มีการแจ้งเตือนคาบเรียนวันนี้ พักผ่อนให้เต็มที่!</T>}
        </Card>
      )}

      {current && (
        <Card accent={current.subject.color} onPress={() => router.push({ pathname: '/subject/[id]', params: { id: current.subject.id } })}>
          <View style={styles.rowBetween}>
            <Badge label="● กำลังเรียน" color={t.success} />
            <T sub size={13}>เหลืออีก {formatDuration(Math.ceil((current.end.getTime() - now.getTime()) / 60000))}</T>
          </View>
          <T size={20} weight="800">{current.subject.name}</T>
          <T sub>
            {hm(current.session.start)}–{hm(current.session.end)}
            {current.room ? ` • ห้อง ${current.room}` : ''}
            {current.subject.teacher ? ` • ${current.subject.teacher}` : ''}
          </T>
          <ProgressBar
            color={current.subject.color}
            value={(now.getTime() - current.start.getTime()) / (current.end.getTime() - current.start.getTime())}
          />
          {current.subject.link ? (
            <Button small variant="soft" icon="videocam-outline" title="เข้าห้องเรียนออนไลน์" onPress={() => Linking.openURL(current.subject.link!)} />
          ) : null}
        </Card>
      )}

      {next ? (
        <Card accent={next.subject.color} onPress={() => router.push({ pathname: '/subject/[id]', params: { id: next.subject.id } })}>
          <View style={styles.rowBetween}>
            <Badge label="คาบถัดไป" color={t.primary} />
            <T weight="700" color={t.primary}>{relativeFromNow(next.start, now)}</T>
          </View>
          <T size={18} weight="800">{next.subject.name}</T>
          <T sub>
            {daysBetween(now, next.start) > 0 ? `วัน${DAY_NAMES_TH[next.start.getDay()]} ` : ''}
            {hm(next.session.start)}–{hm(next.session.end)}
            {next.room ? ` • ห้อง ${next.room}` : ''}
          </T>
          <Button
            small
            variant="soft"
            icon="close-circle-outline"
            title="ยกคลาส / อาจารย์ไม่สอน"
            onPress={() => router.push({ pathname: '/class-cancel', params: { sessionId: next.session.id, date: ymd(next.start) } })}
          />
        </Card>
      ) : (
        !current &&
        state.subjects.length === 0 && (
          <Card>
            <EmptyState
              icon="calendar-outline"
              title="ยังไม่มีตารางเรียน"
              subtitle="ถ่ายรูปตารางเรียน หรือเพิ่มวิชาเองก็ได้"
              action={
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button icon="camera-outline" title="นำเข้าจากรูป" onPress={() => router.push('/import')} />
                  <Button variant="soft" icon="add" title="เพิ่มเอง" onPress={() => router.push({ pathname: '/subject/[id]', params: { id: 'new' } })} />
                </View>
              }
            />
          </Card>
        )
      )}

      {todaysAll.length > 0 && (
        <>
          <SectionTitle title="ตารางวันนี้" action={<T sub size={12}>แตะคาบเพื่อยกคลาส</T>} />
          <Card style={{ gap: 0 }}>
            {todaysAll.map((c, i) => {
              const past = c.end <= now;
              const live = !c.cancelled && c.start <= now && c.end > now;
              return (
                <Pressable
                  key={c.session.id}
                  onPress={() => router.push({ pathname: '/class-cancel', params: { sessionId: c.session.id, date: ymd(today) } })}
                  style={[styles.timelineRow, { opacity: past || c.cancelled ? 0.45 : 1 }]}
                >
                  <View style={{ width: is12h() ? 74 : 52 }}>
                    <T weight="700" size={14} numberOfLines={1}>{hm(c.session.start)}</T>
                    <T sub size={12} numberOfLines={1}>{hm(c.session.end)}</T>
                  </View>
                  <View style={styles.timelineDotCol}>
                    <View style={[styles.timelineDot, { backgroundColor: c.subject.color, transform: [{ scale: live ? 1.4 : 1 }] }]} />
                    {i < todaysAll.length - 1 && <View style={[styles.timelineLine, { backgroundColor: t.border }]} />}
                  </View>
                  <View style={{ flex: 1, paddingBottom: 14 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <T weight="700" numberOfLines={1} style={[{ flexShrink: 1 }, c.cancelled ? { textDecorationLine: 'line-through' } : null]}>
                        {subjectLabel(c.subject)}
                      </T>
                      {c.makeup && !c.cancelled && <Badge label="เรียนชด" color={t.warning} />}
                      {c.cancelled && <Badge label={`🚫 ${c.cancelled}`} color={t.danger} />}
                    </View>
                    <T sub size={13} numberOfLines={1}>
                      {[c.room && `ห้อง ${c.room}`, c.subject.teacher].filter(Boolean).join(' • ') || '—'}
                    </T>
                  </View>
                </Pressable>
              );
            })}
          </Card>
        </>
      )}

      {todayActs.length > 0 && (
        <>
          <SectionTitle
            title="กิจกรรมวันนี้"
            action={<Button small variant="ghost" title="ดูทั้งหมด" onPress={() => router.push('/timetable')} />}
          />
          {todayActs.map(({ activity: a, start }) => (
            <Card key={a.id} accent={a.color} onPress={() => router.push({ pathname: '/activity/[id]', params: { id: a.id } })} style={{ opacity: start < now ? 0.55 : 1 }}>
              <View style={styles.rowBetween}>
                <T weight="700" style={{ flex: 1 }} numberOfLines={1}>{a.emoji} {a.title}</T>
                <T weight="700" color={a.color}>{hm(a.start)}{a.end ? `–${hm(a.end)}` : ''}</T>
              </View>
              <T sub size={13}>
                {[a.location && `📍 ${a.location}`, a.alarmStyle && a.remindBefore >= 0 ? '⏰ ปลุก' : null, start > now ? relativeFromNow(start, now) : 'ผ่านไปแล้ว']
                  .filter(Boolean)
                  .join(' • ')}
              </T>
            </Card>
          ))}
        </>
      )}

      <SectionTitle
        title="งานที่ต้องส่ง / สอบ"
        action={<Button small variant="ghost" icon="add" title="เพิ่ม" onPress={() => router.push({ pathname: '/task/[id]', params: { id: 'new' } })} />}
      />
      {upcomingTasks.length === 0 ? (
        <Card>
          <T sub>ไม่มีงานค้าง เยี่ยมมาก! 🎉</T>
        </Card>
      ) : (
        upcomingTasks.map((task) => {
          const due = new Date(task.due);
          const subj = task.subjectId ? subjects.get(task.subjectId) : undefined;
          const overdue = due < now;
          const urgent = !overdue && due.getTime() - now.getTime() < 86400000;
          return (
            <Card key={task.id} accent={subj?.color ?? t.sub} onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}>
              <View style={styles.rowBetween}>
                <T weight="700" style={{ flex: 1 }} numberOfLines={1}>
                  {task.kind === 'exam' ? '📝 ' : task.kind === 'project' ? '🧩 ' : '📌 '}
                  {task.title}
                </T>
                <Badge label={relativeFromNow(due, now)} color={overdue ? t.danger : urgent ? t.warning : t.primary} />
              </View>
              <T sub size={13}>
                {subj ? `${subj.name} • ` : ''}
                {formatThaiDate(due, { weekday: true })} {hm(due)}
              </T>
            </Card>
          );
        })
      )}

      {pinned.length > 0 && (
        <>
          <SectionTitle title="📌 โน้ตที่ปักหมุด" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {pinned.map((n) => (
              <Pressable
                key={n.id}
                onPress={() => router.push({ pathname: '/note/[id]', params: { id: n.id } })}
                style={[styles.noteCard, { backgroundColor: t.dark ? tint(n.color, 0.25) : n.color }]}
              >
                <T weight="700" numberOfLines={1} color={t.dark ? t.text : '#1C1C28'}>{n.title || 'ไม่มีชื่อ'}</T>
                <T size={13} numberOfLines={4} color={t.dark ? t.sub : '#45455A'}>
                  {n.body || n.checklist.map((c) => `${c.done ? '☑' : '☐'} ${c.text}`).join('\n')}
                </T>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1 }} onPress={() => router.push('/holidays')}>
          <Ionicons name="sparkles-outline" size={20} color={t.holiday} />
          <T size={12} sub>วันหยุดถัดไป</T>
          {nextHoliday ? (
            <>
              <T weight="700" numberOfLines={2}>{nextHoliday.name}</T>
              <T size={12} color={t.holiday}>
                {formatThaiDate(parseYMD(nextHoliday.date))} • {relativeFromNow(parseYMD(nextHoliday.date), today)}
              </T>
            </>
          ) : (
            <T weight="700">—</T>
          )}
        </Card>
        <Card style={{ flex: 1 }} onPress={() => router.push('/alarms')}>
          <Ionicons name="alarm-outline" size={20} color={t.warning} />
          <T size={12} sub>ปลุกครั้งถัดไป</T>
          {nextAlarm ? (
            <>
              <T weight="800" size={20}>{hm(nextAlarm.at)}</T>
              <T size={12} sub numberOfLines={1}>
                {ymd(nextAlarm.at) === ymd(now) ? 'วันนี้' : ymd(nextAlarm.at) === ymd(addDays(now, 1)) ? 'พรุ่งนี้' : `วัน${DAY_NAMES_TH[nextAlarm.at.getDay()]}`}
                {nextAlarm.a.label ? ` • ${nextAlarm.a.label}` : ''}
              </T>
            </>
          ) : (
            <T weight="700">ยังไม่ได้ตั้ง</T>
          )}
        </Card>
      </View>

      <Button icon="timer-outline" title="เริ่มโหมดโฟกัส (Pomodoro)" variant="soft" onPress={() => router.push('/focus')} />
    </Screen>
  );
}

function QuickAction({ icon, label, color, onPress }: { icon: IconName; label: string; color: string; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic();
        onPress();
      }}
      style={({ pressed }) => [styles.quick, { opacity: pressed ? 0.7 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] }]}
    >
      <View style={[styles.quickIcon, { backgroundColor: tint(color, t.dark ? 0.24 : 0.13) }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <T size={11} weight="600">{label}</T>
    </Pressable>
  );
}

function HeroStat({ icon, label, value }: { icon: 'book-outline' | 'checkbox-outline' | 'flame-outline'; label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={[styles.heroStat, { backgroundColor: tint(t.onPrimary, 0.14) }]}>
      <Ionicons name={icon} size={16} color={tint(t.onPrimary, 0.85)} />
      <T weight="800" size={22} color={t.onPrimary}>{value}</T>
      <T size={11} weight="600" color={tint(t.onPrimary, 0.75)}>{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 28, padding: 20, gap: 2, overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 999 },
  dayChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99 },
  heroStats: { flexDirection: 'row', gap: 8, marginTop: 16 },
  heroStat: { flex: 1, borderRadius: 18, padding: 12, gap: 2 },
  dayDot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  timelineRow: { flexDirection: 'row', gap: 10 },
  timelineDotCol: { alignItems: 'center', width: 14, paddingTop: 4 },
  timelineDot: { width: 12, height: 12, borderRadius: 6 },
  timelineLine: { width: 2, flex: 1, marginTop: 2 },
  quickRow: { flexDirection: 'row', justifyContent: 'space-between' },
  quick: { alignItems: 'center', gap: 6, flex: 1 },
  quickIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  noteCard: { width: 170, minHeight: 110, borderRadius: 16, padding: 12, gap: 4 },
});
