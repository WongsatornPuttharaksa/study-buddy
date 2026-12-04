import type { Subject } from '@/src/types';

/** วิชานี้ยังไม่มีชื่อจริง (ชื่อว่าง / ชื่อเท่ากับรหัส / เป็นตัวเลขล้วน) */
export function needsName(s: Pick<Subject, 'name' | 'code'>): boolean {
  const name = s.name.trim();
  if (!name || name === 'วิชาใหม่') return true;
  if (s.code && name.toUpperCase() === s.code.trim().toUpperCase()) return true;
  return /^[\d\s\-./]+$/.test(name);
}

/** ชื่อที่ใช้แสดงผล: ชื่อวิชาก่อนเสมอ ถ้าไม่มีชื่อจริงค่อยใช้รหัส */
export function subjectLabel(s: Pick<Subject, 'name' | 'code'>): string {
  const name = s.name.trim();
  if (name && !needsName(s)) return name;
  return name || s.code?.trim() || 'วิชา';
}
