import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { THAI_PUBLIC_HOLIDAYS } from '@/src/data/thaiHolidays';
import { appNow, setAppTimeZone } from '@/src/utils/clock';
import type {
  CustomSound,
  ClassException,
  Makeup,
  Activity,
  ActivityLog,
  Alarm,
  ClassSession,
  FocusLog,
  Holiday,
  Note,
  Settings,
  Subject,
  Task,
  YMD,
} from '@/src/types';
import { setUse12h, uid, ymd } from '@/src/utils/time';

export const SUBJECT_COLORS = [
  '#5B5BD6', '#E5484D', '#30A46C', '#F76B15', '#0090FF',
  '#D6409F', '#12A594', '#FFC53D', '#8E4EC6', '#978365',
];

export const NOTE_COLORS = ['#FFF4B8', '#FFDCE0', '#D7F5E3', '#DCEBFF', '#EDE4FF', '#FFE6CC'];

export const DEFAULT_SETTINGS: Settings = {
  classReminderMin: 10,
  remindAtStart: false,
  classAlarmStyle: false,
  makeupRemind: true,
  makeupRemindTime: '18:00',
  skipClassOnHoliday: true,
  holidayNotify: true,
  holidayNotifyTime: '18:00',
  dailySummary: true,
  dailySummaryTime: '20:30',
  focusMinutes: 25,
  breakMinutes: 5,
  haptics: true,
  onboarded: false,
  themeMode: 'system',
  use12h: false,
  accent: 'indigo',
  customAccent: '#7C3AED',
  timeZone: 'device',
  alarmSound: 'alarm',
  alarmSoundFallback: 'alarm',
};

export interface AppData {
  subjects: Subject[];
  sessions: ClassSession[];
  notes: Note[];
  tasks: Task[];
  alarms: Alarm[];
  customSounds: CustomSound[];
  classExceptions: ClassException[];
  activities: Activity[];
  activityLogs: ActivityLog[];
  customHolidays: Holiday[];
  /** วันหยุดราชการที่ผู้ใช้ปิดไว้ (เช่น โรงเรียนไม่หยุดวันแรงงาน) */
  disabledHolidays: YMD[];
  focusLogs: FocusLog[];
  settings: Settings;
}

interface AppState extends AppData {
  /** รอบปลุกที่ผู้ใช้กดปิดแล้ว (กันไม่ให้ปลุกซ้ำ) */
  dismissedAlarms: string[];
  dismissAlarmOccurrence: (key: string) => void;

  saveSubject: (subject: Subject, sessions: ClassSession[]) => void;
  deleteSubject: (id: string) => void;
  importTimetable: (items: { subject: Omit<Subject, 'id'>; sessions: Omit<ClassSession, 'id' | 'subjectId'>[] }[]) => number;

  saveNote: (note: Note) => void;
  deleteNote: (id: string) => void;
  togglePinNote: (id: string) => void;

  saveTask: (task: Task) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;

  addCustomSound: (s: CustomSound) => void;
  removeCustomSound: (id: string) => void;
  cancelClass: (sessionId: string, date: YMD, reason: string, makeup?: Makeup) => void;
  /** ตั้ง/แก้/ล้างข้อมูลเรียนชดของคาบที่ยกไว้ (undefined = ไม่ต้องเรียนชด) */
  setMakeup: (sessionId: string, date: YMD, makeup: Makeup | undefined) => void;
  restoreClass: (sessionId: string, date: YMD) => void;
  saveActivity: (a: Activity) => void;
  deleteActivity: (id: string) => void;
  saveLog: (l: ActivityLog) => void;
  deleteLog: (id: string) => void;

  saveAlarm: (alarm: Alarm) => void;
  deleteAlarm: (id: string) => void;
  toggleAlarm: (id: string) => void;

  addCustomHoliday: (h: Omit<Holiday, 'kind'>) => void;
  removeCustomHoliday: (date: YMD, name: string) => void;
  togglePublicHoliday: (date: YMD) => void;

  logFocus: (minutes: number, subjectId?: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  replaceAll: (data: Partial<AppData>) => void;
  clearAll: () => void;
}

const EMPTY: AppData = {
  subjects: [],
  sessions: [],
  notes: [],
  tasks: [],
  alarms: [],
  customSounds: [],
  classExceptions: [],
  activities: [],
  activityLogs: [],
  customHolidays: [],
  disabledHolidays: [],
  focusLogs: [],
  settings: DEFAULT_SETTINGS,
};

const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      ...EMPTY,
      dismissedAlarms: [],
      dismissAlarmOccurrence: (key) =>
        set((s) => ({ dismissedAlarms: [...s.dismissedAlarms.slice(-30), key] })),

      saveSubject: (subject, sessions) =>
        set((s) => ({
          subjects: upsert(s.subjects, subject),
          sessions: [
            ...s.sessions.filter((x) => x.subjectId !== subject.id),
            ...sessions.map((x) => ({ ...x, subjectId: subject.id })),
          ],
        })),
      deleteSubject: (id) =>
        set((s) => ({
          subjects: s.subjects.filter((x) => x.id !== id),
          sessions: s.sessions.filter((x) => x.subjectId !== id),
          classExceptions: s.classExceptions.filter((e) => s.sessions.some((x) => x.id === e.sessionId && x.subjectId !== id)),
          notes: s.notes.map((n) => (n.subjectId === id ? { ...n, subjectId: undefined } : n)),
          tasks: s.tasks.map((t) => (t.subjectId === id ? { ...t, subjectId: undefined } : t)),
        })),
      importTimetable: (items) => {
        const s = get();
        const subjects = [...s.subjects];
        const sessions = [...s.sessions];
        let added = 0;
        items.forEach((item, i) => {
          // รวมกับวิชาเดิมถ้ารหัสหรือชื่อซ้ำ
          const key = (item.subject.code || item.subject.name).trim().toLowerCase();
          let subj = subjects.find((x) => (x.code || x.name).trim().toLowerCase() === key);
          if (!subj) {
            subj = {
              ...item.subject,
              id: uid(),
              color: item.subject.color || SUBJECT_COLORS[(subjects.length + i) % SUBJECT_COLORS.length],
            };
            subjects.push(subj);
          }
          for (const ses of item.sessions) {
            const dup = sessions.some(
              (x) => x.subjectId === subj!.id && x.day === ses.day && x.start === ses.start,
            );
            if (!dup) {
              sessions.push({ ...ses, id: uid(), subjectId: subj.id });
              added++;
            }
          }
        });
        set({ subjects, sessions });
        return added;
      },

      saveNote: (note) => set((s) => ({ notes: upsert(s.notes, note) })),
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((x) => x.id !== id) })),
      togglePinNote: (id) =>
        set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n)) })),

      saveTask: (task) => set((s) => ({ tasks: upsert(s.tasks, task) })),
      deleteTask: (id) => set((s) => ({ tasks: s.tasks.filter((x) => x.id !== id) })),
      toggleTask: (id) =>
        set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) })),

      addCustomSound: (snd) => set((s) => ({ customSounds: [...s.customSounds, snd] })),
      removeCustomSound: (id) =>
        set((s) => {
          const key = `custom:${id}`;
          return {
            customSounds: s.customSounds.filter((x) => x.id !== id),
            alarms: s.alarms.map((a) => (a.sound === key ? { ...a, sound: undefined } : a)),
            settings: s.settings.alarmSound === key ? { ...s.settings, alarmSound: s.settings.alarmSoundFallback } : s.settings,
          };
        }),
      cancelClass: (sessionId, date, reason, makeup) =>
        set((s) => {
          const cutoff = ymd(new Date(Date.now() - 60 * 86400000));
          // เก็บรายการเก่าไว้ถ้ายังมีเรียนชดที่ยังไม่ระบุวัน หรือวันเรียนชดยังไม่ผ่านพ้นไปนาน
          const keep = (e: ClassException) =>
            e.date >= cutoff || (!!e.makeup && (!e.makeup.date || e.makeup.date >= cutoff));
          return {
            classExceptions: [
              ...s.classExceptions.filter((e) => keep(e) && !(e.sessionId === sessionId && e.date === date)),
              { sessionId, date, reason, ...(makeup ? { makeup } : {}) },
            ],
          };
        }),
      setMakeup: (sessionId, date, makeup) =>
        set((s) => ({
          classExceptions: s.classExceptions.map((e) => {
            if (e.sessionId !== sessionId || e.date !== date) return e;
            const { makeup: _old, ...rest } = e;
            return makeup ? { ...rest, makeup } : rest;
          }),
        })),
      restoreClass: (sessionId, date) =>
        set((s) => ({ classExceptions: s.classExceptions.filter((e) => !(e.sessionId === sessionId && e.date === date)) })),
      saveActivity: (a) => set((s) => ({ activities: upsert(s.activities, a) })),
      deleteActivity: (id) =>
        set((s) => ({
          activities: s.activities.filter((x) => x.id !== id),
          activityLogs: s.activityLogs.map((l) => (l.activityId === id ? { ...l, activityId: undefined } : l)),
        })),
      saveLog: (l) => set((s) => ({ activityLogs: upsert(s.activityLogs, l).slice(-1000) })),
      deleteLog: (id) => set((s) => ({ activityLogs: s.activityLogs.filter((x) => x.id !== id) })),

      saveAlarm: (alarm) => set((s) => ({ alarms: upsert(s.alarms, alarm) })),
      deleteAlarm: (id) => set((s) => ({ alarms: s.alarms.filter((x) => x.id !== id) })),
      toggleAlarm: (id) =>
        set((s) => ({ alarms: s.alarms.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)) })),

      addCustomHoliday: (h) =>
        set((s) => ({
          customHolidays: [...s.customHolidays, { ...h, kind: 'custom' as const }].sort((a, b) =>
            a.date.localeCompare(b.date),
          ),
        })),
      removeCustomHoliday: (date, name) =>
        set((s) => ({
          customHolidays: s.customHolidays.filter((h) => !(h.date === date && h.name === name)),
        })),
      togglePublicHoliday: (date) =>
        set((s) => ({
          disabledHolidays: s.disabledHolidays.includes(date)
            ? s.disabledHolidays.filter((d) => d !== date)
            : [...s.disabledHolidays, date],
        })),

      logFocus: (minutes, subjectId) =>
        set((s) => ({
          focusLogs: [
            ...s.focusLogs.slice(-500),
            { id: uid(), date: ymd(appNow()), minutes, subjectId },
          ],
        })),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      replaceAll: (data) =>
        set(() => ({
          ...EMPTY,
          ...data,
          settings: { ...DEFAULT_SETTINGS, ...(data.settings ?? {}), onboarded: true },
        })),
      clearAll: () => set(() => ({ ...EMPTY, settings: { ...DEFAULT_SETTINGS, onboarded: true } })),
    }),
    {
      name: 'study-buddy-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s): AppData & { dismissedAlarms: string[] } => ({
        dismissedAlarms: s.dismissedAlarms,
        subjects: s.subjects,
        sessions: s.sessions,
        notes: s.notes,
        tasks: s.tasks,
        alarms: s.alarms,
        customSounds: s.customSounds,
        classExceptions: s.classExceptions,
        activities: s.activities,
        activityLogs: s.activityLogs,
        customHolidays: s.customHolidays,
        disabledHolidays: s.disabledHolidays,
        focusLogs: s.focusLogs,
        settings: s.settings,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppData>;
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
      },
    },
  ),
);

/** วันหยุดทั้งหมดที่มีผล (ราชการที่ไม่ได้ปิด + ที่เพิ่มเอง) */
export function getActiveHolidays(state: Pick<AppData, 'customHolidays' | 'disabledHolidays'>): Holiday[] {
  const disabled = new Set(state.disabledHolidays);
  return [...THAI_PUBLIC_HOLIDAYS.filter((h) => !disabled.has(h.date)), ...state.customHolidays].sort(
    (a, b) => a.date.localeCompare(b.date),
  );
}

export function holidayMap(state: Pick<AppData, 'customHolidays' | 'disabledHolidays'>): Map<YMD, Holiday[]> {
  const map = new Map<YMD, Holiday[]>();
  for (const h of getActiveHolidays(state)) {
    map.set(h.date, [...(map.get(h.date) ?? []), h]);
  }
  return map;
}

// ซิงก์เขตเวลาของแอปกับการตั้งค่า (ต้องทำก่อนคำนวณเวลาใด ๆ)
const syncTimeZone = () => {
  setAppTimeZone(useApp.getState().settings.timeZone);
  setUse12h(!!useApp.getState().settings.use12h);
};
syncTimeZone();
useApp.subscribe(syncTimeZone);
useApp.persist.onFinishHydration(syncTimeZone);
