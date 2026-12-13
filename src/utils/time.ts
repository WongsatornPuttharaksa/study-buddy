import { appNow } from '@/src/utils/clock';
import type { HHMM, Weekday, YMD } from '@/src/types';

export const DAY_NAMES_TH = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
export const DAY_SHORT_TH = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
/** สีประจำวันแบบไทย */
export const DAY_COLORS = ['#E5484D', '#F5D90A', '#E93D82', '#30A46C', '#F76B15', '#3E63DD', '#8E4EC6'];
export const MONTH_TH = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม',
];
export const MONTH_SHORT_TH = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
];
/** ลำดับวันที่แสดงในตาราง เริ่มจันทร์ */
export const WEEK_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

const pad = (n: number) => String(n).padStart(2, '0');

export function toMinutes(t: HHMM): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(total: number): HHMM {
  const t = ((total % 1440) + 1440) % 1440;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

export function isValidHHMM(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

export function ymd(d: Date): YMD {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseYMD(s: YMD): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function atTime(day: Date, t: HHMM): Date {
  const [h, m] = t.split(':').map(Number);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000);
}

/** วันที่แบบไทย เช่น "พฤหัสบดี 3 ธ.ค. 2569" */
export function formatThaiDate(d: Date, opts: { weekday?: boolean; long?: boolean } = {}): string {
  const month = opts.long ? MONTH_TH[d.getMonth()] : MONTH_SHORT_TH[d.getMonth()];
  const s = `${d.getDate()} ${month} ${d.getFullYear() + 543}`;
  return opts.weekday ? `${DAY_NAMES_TH[d.getDay()]} ${s}` : s;
}

export function formatTime(d: Date): HHMM {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

let use12h = false;
export function setUse12h(v: boolean) {
  use12h = v;
}
export const is12h = () => use12h;

/** เวลาสำหรับแสดงผล (ตามตั้งค่า 24 ชม. หรือ AM/PM) รับได้ทั้ง Date และ "HH:MM" */
export function hm(x: Date | string): string {
  const t = typeof x === 'string' ? x : formatTime(x);
  if (!use12h) return t;
  const [h, m] = t.split(':').map(Number);
  if (Number.isNaN(h)) return t;
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min} นาที`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} ชม. ${m} นาที` : `${h} ชม.`;
}

/** ข้อความนับถอยหลัง เช่น "อีก 2 วัน", "อีก 3 ชม." */
export function relativeFromNow(target: Date, now = appNow()): string {
  const diffMin = Math.round((target.getTime() - now.getTime()) / 60000);
  if (diffMin < 0) {
    const past = -diffMin;
    if (past < 60) return `เลยมา ${past} นาที`;
    if (past < 1440) return `เลยมา ${Math.floor(past / 60)} ชม.`;
    return `เลยมา ${Math.floor(past / 1440)} วัน`;
  }
  if (diffMin < 60) return `อีก ${diffMin} นาที`;
  const days = daysBetween(now, target);
  if (days === 0) return `อีก ${formatDuration(diffMin)}`;
  if (days === 1) return 'พรุ่งนี้';
  return `อีก ${days} วัน`;
}

export function greeting(now = appNow()): string {
  const h = now.getHours();
  if (h < 5) return 'ดึกแล้วนะ พักผ่อนบ้าง 🌙';
  if (h < 12) return 'อรุณสวัสดิ์ ☀️';
  if (h < 17) return 'สวัสดีตอนบ่าย 📚';
  return 'สวัสดีตอนเย็น 🌆';
}

export function daysLabel(days: Weekday[]): string {
  if (!days.length) return 'ครั้งเดียว';
  if (days.length === 7) return 'ทุกวัน';
  const s = [...days].sort();
  if (s.join() === '1,2,3,4,5') return 'จันทร์–ศุกร์';
  if (s.join() === '0,6') return 'เสาร์–อาทิตย์';
  return WEEK_ORDER.filter((d) => days.includes(d)).map((d) => DAY_SHORT_TH[d]).join(' ');
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
