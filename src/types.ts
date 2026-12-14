/** 0 = อาทิตย์ ... 6 = เสาร์ (เหมือน Date.getDay()) */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** เวลาในรูปแบบ "HH:MM" (24 ชม.) */
export type HHMM = string;

/** วันที่ในรูปแบบ "YYYY-MM-DD" (เวลาท้องถิ่น) */
export type YMD = string;

export interface Subject {
  id: string;
  name: string;
  code?: string;
  teacher?: string;
  room?: string;
  color: string;
  /** ลิงก์เรียนออนไลน์ เช่น Zoom / Google Meet */
  link?: string;
  note?: string;
}

export interface ClassSession {
  id: string;
  subjectId: string;
  day: Weekday;
  start: HHMM;
  end: HHMM;
  /** ถ้าห้องของคาบนี้ต่างจากห้องหลักของวิชา */
  room?: string;
}

/** ยกคลาสเฉพาะวัน (อาจารย์ไม่สอน ฯลฯ) */
export interface ClassException {
  sessionId: string;
  date: YMD;
  reason: string;
  /** มีค่า = คาบนี้ต้องเรียนชด (date ว่าง = ยังไม่ระบุวัน) */
  makeup?: Makeup;
}

/** รายละเอียดการเรียนชด */
export interface Makeup {
  /** วันที่เรียนชด ว่าง = ยังไม่ระบุ */
  date?: YMD;
  start: HHMM;
  end: HHMM;
  room?: string;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  subjectId?: string;
  color: string;
  pinned: boolean;
  /** ISO datetime ถ้าต้องการให้เตือน */
  remindAt?: string;
  checklist: { id: string; text: string; done: boolean }[];
  createdAt: string;
  updatedAt: string;
}

export type TaskKind = 'homework' | 'exam' | 'project' | 'other';

export interface Task {
  id: string;
  title: string;
  kind: TaskKind;
  subjectId?: string;
  /** ISO datetime กำหนดส่ง / วันสอบ */
  due: string;
  /** เตือนก่อนกี่นาที (หลายค่าได้) */
  remindBefore: number[];
  done: boolean;
  detail?: string;
}

export type AlarmMode = 'fixed' | 'smart';

export interface Alarm {
  id: string;
  label: string;
  enabled: boolean;
  mode: AlarmMode;
  /** สำหรับ mode fixed */
  time: HHMM;
  /** สำหรับ mode smart: ปลุกก่อนคาบแรกของวันกี่นาที */
  smartOffsetMin: number;
  /** วันที่ให้ปลุก ถ้าว่าง = ปลุกครั้งเดียว (เฉพาะ fixed) */
  days: Weekday[];
  /** ไม่ปลุกในวันหยุดนักขัตฤกษ์ / วันหยุดที่เพิ่มเอง */
  skipHolidays: boolean;
  snoozeMin: number;
  /** ต้องแก้โจทย์เลขก่อนปิดปลุก (กันกดปิดแล้วหลับต่อ) */
  challenge: boolean;
  /** เสียงปลุกเฉพาะของนาฬิกานี้ (ว่าง = ใช้เสียงหลัก) */
  sound?: string;
}

export interface CustomSound {
  id: string;
  name: string;
  /** ไฟล์ที่คัดลอกไว้ในแอป */
  uri: string;
}

export interface Activity {
  id: string;
  title: string;
  emoji: string;
  color: string;
  location?: string;
  note?: string;
  /** once = ครั้งเดียว (ใช้ date), weekly = ทุกสัปดาห์ (ใช้ days) */
  repeat: 'once' | 'weekly';
  date?: YMD;
  days: Weekday[];
  start: HHMM;
  end?: HHMM;
  /** เตือนล่วงหน้ากี่นาที, -1 = ไม่เตือน */
  remindBefore: number;
  /** เตือนแบบนาฬิกาปลุก (เสียงปลุก + หน้าจอปลุก + ปลุกซ้ำจนกว่าจะปิด) */
  alarmStyle: boolean;
  skipHolidays: boolean;
}

export interface ActivityLog {
  id: string;
  title: string;
  emoji: string;
  color: string;
  activityId?: string;
  date: YMD;
  time?: HHMM;
  minutes?: number;
  mood?: string;
  note?: string;
  createdAt: string;
}

export interface Holiday {
  date: YMD;
  name: string;
  kind: 'public' | 'custom';
}

export interface FocusLog {
  id: string;
  date: YMD;
  minutes: number;
  subjectId?: string;
}

export interface Settings {
  classReminderMin: number;
  /** เตือนคาบเรียนแบบนาฬิกาปลุก */
  classAlarmStyle: boolean;
  /** เตือนทุกวันให้ระบุวัน ถ้ามีเรียนชดที่ยังไม่ระบุวัน */
  makeupRemind: boolean;
  makeupRemindTime: HHMM;
  /** เตือนอีกครั้งเมื่อคาบเริ่ม */
  remindAtStart: boolean;
  /** ไม่เตือนคาบเรียนในวันหยุด */
  skipClassOnHoliday: boolean;
  holidayNotify: boolean;
  /** เตือนวันหยุดล่วงหน้า (เวลาเย็นวันก่อน) */
  holidayNotifyTime: HHMM;
  /** สรุปตารางเรียนของพรุ่งนี้ทุกคืน */
  dailySummary: boolean;
  dailySummaryTime: HHMM;
  semesterStart?: YMD;
  semesterEnd?: YMD;
  ocrApiKey?: string;
  focusMinutes: number;
  breakMinutes: number;
  haptics: boolean;
  onboarded: boolean;
  themeMode: 'system' | 'light' | 'dark';
  /** แสดงเวลาแบบ AM/PM */
  use12h: boolean;
  accent: 'indigo' | 'mono' | 'blue' | 'green' | 'pink' | 'orange' | 'custom';
  /** สีหลักที่เลือกเองจากจานสี (#RRGGBB) */
  customAccent: string;
  /** 'device' = ตามเครื่อง หรือชื่อเขตเวลา IANA เช่น Asia/Tokyo */
  timeZone: string;
  /** เสียงปลุกหลัก: id เสียงในแอป หรือ custom:<id> */
  alarmSound: string;
  /** เสียงสำรองตอนแจ้งเตือน ถ้าเสียงหลักเป็นเสียงที่นำเข้าเอง */
  alarmSoundFallback: string;
}
