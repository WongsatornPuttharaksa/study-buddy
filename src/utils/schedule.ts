import type { AppData } from '@/src/store';
import { holidayMap } from '@/src/store';
import type { Alarm, ClassSession, Holiday, Subject } from '@/src/types';
import { addDays, atTime, fromMinutes, parseYMD, startOfDay, toMinutes, ymd } from '@/src/utils/time';

export interface ClassItem {
  session: ClassSession;
  subject: Subject;
  start: Date;
  end: Date;
  room?: string;
}

export function inSemester(data: Pick<AppData, 'settings'>, date: Date): boolean {
  const { semesterStart, semesterEnd } = data.settings;
  const d = startOfDay(date).getTime();
  if (semesterStart && d < parseYMD(semesterStart).getTime()) return false;
  if (semesterEnd && d > parseYMD(semesterEnd).getTime()) return false;
  return true;
}

export function classesOn(data: AppData, date: Date): ClassItem[] {
  const subjects = new Map(data.subjects.map((s) => [s.id, s]));
  return data.sessions
    .filter((s) => s.day === date.getDay() && subjects.has(s.subjectId))
    .map((session) => {
      const subject = subjects.get(session.subjectId)!;
      return {
        session,
        subject,
        start: atTime(date, session.start),
        end: atTime(date, session.end),
        room: session.room || subject.room,
      };
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime());
}

export function holidaysOn(data: AppData, date: Date): Holiday[] {
  return holidayMap(data).get(ymd(date)) ?? [];
}

/** คาบที่กำลังเรียนอยู่ และคาบถัดไป (ค้นหาล่วงหน้าสูงสุด 14 วัน ข้ามวันหยุด) */
export function nowAndNext(data: AppData, now = new Date()): { current?: ClassItem; next?: ClassItem } {
  const hmap = holidayMap(data);
  let current: ClassItem | undefined;
  for (let i = 0; i < 14; i++) {
    const day = addDays(startOfDay(now), i);
    if (!inSemester(data, day)) continue;
    if (data.settings.skipClassOnHoliday && hmap.has(ymd(day))) continue;
    for (const c of classesOn(data, day)) {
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
    if (!inSemester(data, day)) return null;
    const first = classesOn(data, day)[0];
    if (!first) return null;
    return atTime(day, fromMinutes(toMinutes(first.session.start) - alarm.smartOffsetMin));
  }
  if (alarm.days.length && !alarm.days.includes(day.getDay() as Alarm['days'][number])) return null;
  return atTime(day, alarm.time);
}

/** เวลาปลุกครั้งถัดไปของนาฬิกาปลุก */
export function nextAlarmTime(data: AppData, alarm: Alarm, now = new Date()): Date | null {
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
