import { router, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';

import { ActivityLogList, ActivitySchedule } from '@/src/components/ActivityViews';
import { Badge, Button, Card, EmptyState, IconButton, Screen, Segmented, T } from '@/src/components/ui';
import { useNow } from '@/src/hooks';
import { useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import type { ClassSession, Weekday } from '@/src/types';
import { findConflicts, weeklyHours } from '@/src/utils/schedule';
import { DAY_COLORS, DAY_NAMES_TH, DAY_SHORT_TH, toMinutes, WEEK_ORDER } from '@/src/utils/time';
import { needsName, subjectLabel } from '@/src/utils/subject';

const HOUR_H = 56;

type Section = 'class' | 'activity' | 'log';

export default function ScheduleTab() {
  const navigation = useNavigation();
  const [section, setSection] = useState<Section>('class');
  const hasSessions = useApp((s) => s.sessions.length > 0);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={{ flexDirection: 'row', gap: 4, marginRight: 12 }}>
          {section === 'class' && <IconButton icon="camera-outline" onPress={() => router.push('/import')} />}
          <IconButton
            icon="add-circle"
            size={26}
            onPress={() =>
              section === 'class'
                ? router.push({ pathname: '/subject/[id]', params: { id: 'new' } })
                : section === 'activity'
                  ? router.push({ pathname: '/activity/[id]', params: { id: 'new' } })
                  : router.push({ pathname: '/log/[id]', params: { id: 'new' } })
            }
          />
        </View>
      ),
    });
  }, [navigation, section, hasSessions]);

  return (
    <Screen>
      <Segmented
        value={section}
        onChange={setSection}
        options={[
          { key: 'class', label: 'เรียน', icon: 'school-outline' },
          { key: 'activity', label: 'กิจกรรม', icon: 'flag-outline' },
          { key: 'log', label: 'บันทึก', icon: 'journal-outline' },
        ]}
      />
      {section === 'class' ? <ClassTimetable /> : section === 'activity' ? <ActivitySchedule /> : <ActivityLogList />}
    </Screen>
  );
}

function ClassTimetable() {
  const t = useTheme();
  const now = useNow(60000);
  const { subjects, sessions } = useApp();
  const [view, setView] = useState<'list' | 'grid'>('list');
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const conflicts = useMemo(() => findConflicts(sessions), [sessions]);

  const shareTimetable = () => {
    const lines: string[] = ['📚 ตารางเรียนของฉัน (StudyBuddy)', ''];
    for (const d of WEEK_ORDER) {
      const list = sessions.filter((s) => s.day === d).sort((a, b) => a.start.localeCompare(b.start));
      if (!list.length) continue;
      lines.push(`วัน${DAY_NAMES_TH[d]}`);
      for (const s of list) {
        const subj = subjectMap.get(s.subjectId);
        if (!subj) continue;
        const room = s.room || subj.room;
        lines.push(`  ${s.start}-${s.end} ${subj.code ? subj.code + ' ' : ''}${subj.name}${room ? ` (ห้อง ${room})` : ''}`);
      }
      lines.push('');
    }
    Share.share({ message: lines.join('\n') });
  };

  if (subjects.length === 0) {
    return (
      <>
        <EmptyState
          icon="grid-outline"
          title="ยังไม่มีรายวิชา"
          subtitle="อัปโหลดรูปตารางเรียน แอปจะอ่านวิชาและเวลาให้อัตโนมัติ หรือจะกรอกเองก็ได้"
          action={
            <View style={{ gap: 8, alignSelf: 'stretch' }}>
              <Button icon="camera-outline" title="นำเข้าจากรูป / ข้อความ" onPress={() => router.push('/import')} />
              <Button variant="soft" icon="create-outline" title="เพิ่มวิชาเอง" onPress={() => router.push({ pathname: '/subject/[id]', params: { id: 'new' } })} />
            </View>
          }
        />
      </>
    );
  }

  const hasWeekend = sessions.some((s) => s.day === 0 || s.day === 6);
  const days = WEEK_ORDER.filter((d) => hasWeekend || (d !== 0 && d !== 6));

  return (
    <>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { key: 'list', label: 'รายวัน', icon: 'list' },
              { key: 'grid', label: 'สัปดาห์', icon: 'grid' },
            ]}
          />
        </View>
        <T sub size={12} style={{ textAlign: 'right' }}>
          {subjects.length} วิชา{'\n'}{weeklyHours(sessions).toFixed(1)} ชม./สัปดาห์
        </T>
      </View>

      {subjects.some(needsName) && (
        <Card onPress={() => router.push('/rename-subjects')} style={{ backgroundColor: t.primarySoft, borderColor: t.primarySoft }}>
          <T weight="700" color={t.primary}>✏️ มี {subjects.filter(needsName).length} วิชาที่ยังเป็นรหัสวิชา</T>
          <T size={13} sub>แตะเพื่อตั้งชื่อวิชาให้จำง่าย ทีเดียวทุกวิชา</T>
        </Card>
      )}

      {conflicts.size > 0 && (
        <Card style={{ backgroundColor: tint(t.warning, 0.12), borderColor: tint(t.warning, 0.4) }}>
          <T weight="700" color={t.warning}>⚠️ มีคาบเรียนเวลาชนกัน {conflicts.size} คาบ</T>
          <T size={13} sub>คาบที่ชนกันจะมีกรอบสีส้ม ตรวจสอบอีกครั้งนะ</T>
        </Card>
      )}

      {view === 'list' ? (
        days.map((d) => {
          const list = sessions.filter((s) => s.day === d).sort((a, b) => a.start.localeCompare(b.start));
          const isToday = now.getDay() === d;
          return (
            <View key={d} style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                <View style={[styles.dayPill, { backgroundColor: DAY_COLORS[d] }]} />
                <T weight="800" size={16}>วัน{DAY_NAMES_TH[d]}</T>
                {isToday && <Badge label="วันนี้" color={t.primary} />}
              </View>
              {list.length === 0 ? (
                <T sub size={13} style={{ marginLeft: 18 }}>ว่าง ✨</T>
              ) : (
                list.map((s) => <SessionCard key={s.id} session={s} conflict={conflicts.has(s.id)} />)
              )}
            </View>
          );
        })
      ) : (
        <WeekGrid days={days} sessions={sessions} conflicts={conflicts} />
      )}

      <Button small variant="soft" icon="share-outline" title="แชร์ตารางเรียน" onPress={shareTimetable} />
      <T sub size={12} style={{ textAlign: 'center' }}>แตะที่วิชาเพื่อแก้ไข • กดปุ่ม 📷 ด้านบนเพื่อนำเข้าเพิ่ม</T>
    </>
  );
}

function SessionCard({ session, conflict }: { session: ClassSession; conflict: boolean }) {
  const t = useTheme();
  const subj = useApp((s) => s.subjects.find((x) => x.id === session.subjectId));
  if (!subj) return null;
  const room = session.room || subj.room;
  return (
    <Card
      accent={subj.color}
      style={conflict ? { borderColor: t.warning, borderWidth: 1.5 } : undefined}
      onPress={() => router.push({ pathname: '/subject/[id]', params: { id: subj.id } })}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <T weight="700" style={{ flex: 1 }} numberOfLines={1}>{subjectLabel(subj)}</T>
        <T weight="700" color={subj.color}>{session.start}–{session.end}</T>
      </View>
      <T sub size={13} numberOfLines={1}>
        {[subj.code, room && `ห้อง ${room}`, subj.teacher].filter(Boolean).join(' • ') || 'แตะเพื่อเพิ่มรายละเอียด'}
      </T>
    </Card>
  );
}

function WeekGrid({ days, sessions, conflicts }: { days: Weekday[]; sessions: ClassSession[]; conflicts: Set<string> }) {
  const t = useTheme();
  const subjects = useApp((s) => s.subjects);
  const map = new Map(subjects.map((s) => [s.id, s]));
  const startH = Math.min(8, ...sessions.map((s) => Math.floor(toMinutes(s.start) / 60)));
  const endH = Math.max(17, ...sessions.map((s) => Math.ceil(toMinutes(s.end) / 60)));
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);
  const colW = days.length > 5 ? 92 : 108;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View>
        <View style={{ flexDirection: 'row', marginLeft: 40 }}>
          {days.map((d) => (
            <View key={d} style={{ width: colW, alignItems: 'center', paddingVertical: 6 }}>
              <Text style={{ color: DAY_COLORS[d], fontWeight: '800' }}>{DAY_SHORT_TH[d]}</Text>
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: 40 }}>
            {hours.map((h) => (
              <View key={h} style={{ height: HOUR_H }}>
                <T size={11} sub>{String(h).padStart(2, '0')}:00</T>
              </View>
            ))}
          </View>
          {days.map((d) => (
            <View key={d} style={{ width: colW, height: hours.length * HOUR_H, borderLeftWidth: StyleSheet.hairlineWidth, borderColor: t.border }}>
              {hours.map((h, i) => (
                <View key={h} style={{ position: 'absolute', top: i * HOUR_H, left: 0, right: 0, borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border }} />
              ))}
              {sessions
                .filter((s) => s.day === d)
                .map((s) => {
                  const subj = map.get(s.subjectId);
                  if (!subj) return null;
                  const top = ((toMinutes(s.start) - startH * 60) / 60) * HOUR_H;
                  const height = Math.max(24, ((toMinutes(s.end) - toMinutes(s.start)) / 60) * HOUR_H - 2);
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => router.push({ pathname: '/subject/[id]', params: { id: subj.id } })}
                      style={[
                        styles.block,
                        { top, height, backgroundColor: tint(subj.color, t.dark ? 0.35 : 0.2), borderColor: conflicts.has(s.id) ? t.warning : subj.color },
                      ]}
                    >
                      <Text numberOfLines={2} style={{ fontSize: 11, fontWeight: '800', color: t.text }}>
                        {subjectLabel(subj)}
                      </Text>
                      <Text numberOfLines={1} style={{ fontSize: 10, color: t.sub }}>
                        {s.start}-{s.end}
                      </Text>
                      {(s.room || subj.room) && height > 50 ? (
                        <Text numberOfLines={1} style={{ fontSize: 10, color: t.sub }}>{s.room || subj.room}</Text>
                      ) : null}
                    </Pressable>
                  );
                })}
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dayPill: { width: 10, height: 22, borderRadius: 5 },
  block: { position: 'absolute', left: 3, right: 3, borderRadius: 8, padding: 4, borderLeftWidth: 3, borderWidth: 1 },
});
