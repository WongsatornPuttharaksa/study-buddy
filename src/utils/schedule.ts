import { hm } from '@/src/utils/time';
import { appNow } from '@/src/utils/clock';
import type { AppData } from '@/src/store';
import { holidayMap } from '@/src/store';
import type { Activity, Alarm, ClassException, ClassSession, Holiday, Subject, Weekday } from '@/src/types';
import { addDays, atTime, fromMinutes, parseYMD, startOfDay, toMinutes, ymd } from '@/src/utils/time';

export interface ClassItem {
  session: ClassSession;
  subject: Subject;
  start: Date;
  end: Date;
  room?: string;
  /** เหตุผลถ้าคาบนี้ถูกยกคลาสในวันนั้น */
  cancelled?: string;
  /** คาบนี้คือการเรียนชด (ไม่ใช่คาบปกติของสัปดาห์) */
  makeup?: boolean;
}

export function inSemester(data: Pick<AppData, 'settings'>, date: Date): boolean {
  const { semesterStart, semesterEnd } = data.settings;
  const d = startOfDay(date).getTime();
  if (semesterStart && d < parseYMD(semesterStart).getTime()) return false;
  if (semesterEnd && d > parseYMD(semesterEnd).getTime()) return false;
  return true;
}

/** คาบเรียนของวันนั้นทั้งหมด (รวมคาบที่ยกคลาส ซึ่งมี cancelled) */
export function classesOn(data: AppData, date: Date): ClassItem[] {
  const subjects = new Map(data.subjects.map((s) => [s.id, s]));
  const key = ymd(date);
  const exceptions = data.classExceptions ?? [];
  const cancelled = new Map(exceptions.filter((e) => e.date === key).map((e) => [e.sessionId, e.reason]));
  const regular: ClassItem[] = data.sessions
    .filter((s) => s.day === date.getDay() && subjects.has(s.subjectId))
    .map((session) => {
      const subject = subjects.get(session.subjectId)!;
      return {
        session,
        subject,
        start: atTime(date, session.start),
        end: atTime(date, session.end),
        room: session.room || subject.room,
        cancelled: cancelled.get(session.id),
      };
    });
  // คาบเรียนชดที่กำหนดวันไว้ตรงกับวันนี้
  const makeups: ClassItem[] = exceptions.flatMap((e) => {
    if (e.makeup?.date !== key) return [];
    const session = data.sessions.find((s) => s.id === e.sessionId);
    const subject = session && subjects.get(session.subjectId);
    if (!session || !subject) return [];
    const mk = e.makeup;
    return [
      {
        session: { ...session, day: date.getDay() as Weekday, start: mk.start, end: mk.end, room: mk.room || session.room },
        subject,
        start: atTime(date, mk.start),
        end: atTime(date, mk.end),
        room: mk.room || session.room || subject.room,
        cancelled: cancelled.get(session.id),
        makeup: true,
      },
    ];
  });
  return [...regular, ...makeups].sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** เฉพาะคาบที่ยังเรียนจริง (ไม่ได้ยกคลาส) */
export function activeClassesOn(data: AppData, date: Date): ClassItem[] {
  return classesOn(data, date).filter((c) => !c.cancelled);
}

/**
 * คาบที่เรียนจริงในวันนั้น: ตัดคาบที่ยกคลาส
 * คาบปกติจะถูกข้ามถ้าอยู่นอกภาคเรียนหรือตรงวันหยุด (ตามตั้งค่า) แต่คาบเรียนชดนับเสมอ
 */
export function liveClassesOn(data: AppData, date: Date): ClassItem[] {
  const regularOk = inSemester(data, date) && !(data.settings.skipClassOnHoliday && holidayMap(data).has(ymd(date)));
  return classesOn(data, date).filter((c) => !c.cancelled && (c.makeup || regularOk));
}

export interface MakeupEntry {
  exception: ClassException;
  session: ClassSession;
  subject: Subject;
}

function withSessions(data: AppData, list: ClassException[]): MakeupEntry[] {
  const subjects = new Map(data.subjects.map((s) => [s.id, s]));
  return list.flatMap((exception) => {
    const session = data.sessions.find((s) => s.id === exception.sessionId);
    const subject = session && subjects.get(session.subjectId);
    return session && subject ? [{ exception, session, subject }] : [];
  });
}

/** เรียนชดที่ยังไม่ระบุวัน (เรียงตามวันที่ยกคลาส) */
export function pendingMakeups(data: AppData): MakeupEntry[] {
  return withSessions(data, (data.classExceptions ?? []).filter((e) => e.makeup && !e.makeup.date)).sort((a, b) =>
    a.exception.date.localeCompare(b.exception.date),
  );
}

/** เรียนชดที่กำหนดวันแล้วและยังไม่ถึงเวลาเลิกเรียน */
export function upcomingMakeups(data: AppData, from = appNow()): MakeupEntry[] {
  return withSessions(
    data,
    (data.classExceptions ?? []).filter((e) => e.makeup?.date && atTime(parseYMD(e.makeup.date), e.makeup.end) > from),
  ).sort((a, b) => (a.exception.makeup?.date ?? '').localeCompare(b.exception.makeup?.date ?? ''));
}

/** วันที่จะมีคาบนี้ครั้งถัด ๆ ไป (ข้ามวันหยุดตามที่ตั้งไว้) */
export function upcomingDatesOf(data: AppData, session: ClassSession, count = 6, from = appNow()): Date[] {
  const out: Date[] = [];
  const hmap = holidayMap(data);
  for (let i = 0; i < 70 && out.length < count; i++) {
    const day = addDays(startOfDay(from), i);
    if (day.getDay() !== session.day || !inSemester(data, day)) continue;
    if (data.settings.skipClassOnHoliday && hmap.has(ymd(day))) continue;
    if (i === 0 && atTime(day, session.end) <= from) continue;
    out.push(day);
  }
  return out;
}

export function holidaysOn(data: AppData, date: Date): Holiday[] {
  return holidayMap(data).get(ymd(date)) ?? [];
}

/** คาบที่กำลังเรียนอยู่ และคาบถัดไป (ค้นหาล่วงหน้าสูงสุด 14 วัน ข้ามวันหยุด) */
export function nowAndNext(data: AppData, now = appNow()): { current?: ClassItem; next?: ClassItem } {
  let current: ClassItem | undefined;
  for (let i = 0; i < 14; i++) {
    const day = addDays(startOfDay(now), i);
    for (const c of liveClassesOn(data, day)) {
      if (i === 0 && c.start <= now && c.end > now) current = c;
      else if (c.start > now) return { current, next: c };
    }
  }
  return { current };
}

/** หาเวลาปลุกของวันที่กำหนด (null = ไม่ต้องปลุกวันนี้) */
export function alarmTimeOn(data: AppData, alarm: Alarm, day: Date): Date | null {
  if (!alarm.enabled) return null;
  if (alarm.skipHolidays && holidayMap(data).has(ymd(day))) return null;
  if (alarm.mode === 'smart') {
    if (alarm.days.length && !alarm.days.includes(day.getDay() as Alarm['days'][number])) return null;
    const first = activeClassesOn(data, day).find((c) => c.makeup || inSemester(data, day));
    if (!first) return null;
    return atTime(day, fromMinutes(toMinutes(first.session.start) - alarm.smartOffsetMin));
  }
  if (alarm.days.length && !alarm.days.includes(day.getDay() as Alarm['days'][number])) return null;
  return atTime(day, alarm.time);
}

/** เวลาปลุกครั้งถัดไปของนาฬิกาปลุก */
export function nextAlarmTime(data: AppData, alarm: Alarm, now = appNow()): Date | null {
  for (let i = 0; i < 15; i++) {
    const t = alarmTimeOn(data, alarm, addDays(startOfDay(now), i));
    if (t && t > now) return t;
  }
  return null;
}

/** ตรวจหาคาบที่เวลาชนกัน */
export function findConflicts(sessions: ClassSession[]): Set<string> {
  const ids = new Set<string>();
  for (let i = 0; i < sessions.length; i++) {
    for (let j = i + 1; j < sessions.length; j++) {
      const a = sessions[i];
      const b = sessions[j];
      if (a.day !== b.day) continue;
      if (toMinutes(a.start) < toMinutes(b.end) && toMinutes(b.start) < toMinutes(a.end)) {
        ids.add(a.id);
        ids.add(b.id);
      }
    }
  }
  return ids;
}

export function weeklyHours(sessions: ClassSession[]): number {
  return sessions.reduce((sum, s) => sum + Math.max(0, toMinutes(s.end) - toMinutes(s.start)), 0) / 60;
}

export interface ActivityItem {
  activity: Activity;
  start: Date;
  end?: Date;
}

/** กิจกรรมที่เกิดขึ้นในวันที่กำหนด */
export function activitiesOn(data: AppData, date: Date): ActivityItem[] {
  const key = ymd(date);
  const isHoliday = holidayMap(data).has(key);
  return data.activities
    .filter((a) => {
      if (a.repeat === 'once') return a.date === key;
      if (!a.days.includes(date.getDay() as Weekday)) return false;
      return !(a.skipHolidays && isHoliday);
    })
    .map((activity) => ({
      activity,
      start: atTime(date, activity.start),
      end: activity.end ? atTime(date, activity.end) : undefined,
    }))
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

/** สิ่งที่ "ปลุก" ได้: นาฬิกาปลุก, กิจกรรม (act:<id>) หรือคาบเรียน (class:<sessionId>) */
export function findRingable(data: AppData, id?: string, date?: string): (Alarm & { kind: 'alarm' | 'activity' | 'class'; detail?: string }) | undefined {
  if (!id) return undefined;
  const base = {
    enabled: true,
    mode: 'fixed' as const,
    time: '00:00',
    smartOffsetMin: 0,
    days: [] as Weekday[],
    skipHolidays: false,
    snoozeMin: 5,
    challenge: false,
  };
  if (id.startsWith('act:')) {
    const a = data.activities.find((x) => x.id === id.slice(4));
    if (!a) return undefined;
    return {
      ...base,
      id,
      kind: 'activity',
      label: `${a.emoji} ${a.title}`,
      detail: [`${hm(a.start)}${a.end ? `–${hm(a.end)}` : ''}`, a.location && `📍 ${a.location}`, a.note].filter(Boolean).join('\n'),
    };
  }
  if (id.startsWith('class:')) {
    const s = data.sessions.find((x) => x.id === id.slice(6));
    const subj = s && data.subjects.find((x) => x.id === s.subjectId);
    if (!s || !subj) return undefined;
    // ถ้าเป็นการปลุกของวันเรียนชด ให้ใช้เวลา/ห้องของการเรียนชด
    const mk = date ? data.classExceptions?.find((e) => e.sessionId === s.id && e.makeup?.date === date)?.makeup : undefined;
    const room = mk?.room || s.room || subj.room;
    return {
      ...base,
      id,
      kind: 'class',
      label: `📚 ${subj.name}${mk ? ' (เรียนชด)' : ''}`,
      detail: [`${hm(mk?.start ?? s.start)}–${hm(mk?.end ?? s.end)}`, room && `ห้อง ${room}`, subj.teacher].filter(Boolean).join(' • '),
    };
  }
  const alarm = data.alarms.find((x) => x.id === id);
  return alarm ? { ...alarm, kind: 'alarm' } : undefined;
}

/** คาบถัดไปของวิชา (ข้ามวันหยุดถ้าตั้งไว้) ค้นหาล่วงหน้า 28 วัน */
export function nextClassOf(data: AppData, subjectId: string, after = appNow()): ClassItem | undefined {
  for (let i = 0; i < 28; i++) {
    const day = addDays(startOfDay(after), i);
    const c = liveClassesOn(data, day).find((x) => x.subject.id === subjectId && x.start > after);
    if (c) return c;
  }
  return undefined;
}
