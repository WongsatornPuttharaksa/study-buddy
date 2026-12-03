/**
 * แปลงข้อความ (จาก OCR หรือที่ผู้ใช้วางเอง) ให้เป็นรายวิชา + คาบเรียน
 * รองรับรูปแบบที่พบบ่อย เช่น
 *   "จันทร์ 09:00-12:00 CS101 Intro to Programming ห้อง 301"
 *   "Mon 13.00 - 16.00 ENG201 English อ.สมชาย"
 *   "วันอังคาร" (บรรทัดหัวข้อ) แล้วตามด้วย "08:30-10:30 ค21101 คณิตศาสตร์"
 * ผลลัพธ์เป็นค่าเริ่มต้นให้ผู้ใช้ตรวจ/แก้ก่อนบันทึก
 */

export type ParsedDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface ParsedSession {
  day: ParsedDay;
  start: string;
  end: string;
  room?: string;
}

export interface ParsedSubject {
  name: string;
  code?: string;
  room?: string;
  teacher?: string;
  sessions: ParsedSession[];
}

const TH = 'ก-๙';
const notThaiBefore = `(?<![${TH}A-Za-z])`;
const notThaiAfter = `(?![${TH}A-Za-z])`;

/** [regex, day] เรียงจากยาวไปสั้นเพื่อไม่ให้จับคำสั้นก่อน */
const DAY_PATTERNS: [RegExp, ParsedDay][] = [
  [new RegExp(`(?:วัน)?พฤหัส(?:บดี)?`, 'i'), 4],
  [new RegExp(`(?:วัน)?อาทิตย์`, 'i'), 0],
  [new RegExp(`(?:วัน)?จันทร์`, 'i'), 1],
  [new RegExp(`(?:วัน)?อังคาร`, 'i'), 2],
  [new RegExp(`(?:วัน)?พุธ`, 'i'), 3],
  [new RegExp(`(?:วัน)?ศุกร์`, 'i'), 5],
  [new RegExp(`(?:วัน)?เสาร์`, 'i'), 6],
  [/\b(?:sunday|sun)\b/i, 0],
  [/\b(?:monday|mon)\b/i, 1],
  [/\b(?:tuesday|tues|tue)\b/i, 2],
  [/\b(?:wednesday|wed)\b/i, 3],
  [/\b(?:thursday|thurs|thur|thu)\b/i, 4],
  [/\b(?:friday|fri)\b/i, 5],
  [/\b(?:saturday|sat)\b/i, 6],
  [/\b(?:SU)\b/, 0],
  [/\b(?:MO)\b/, 1],
  [/\b(?:TU)\b/, 2],
  [/\b(?:WE)\b/, 3],
  [/\b(?:TH)\b/, 4],
  [/\b(?:FR)\b/, 5],
  [/\b(?:SA)\b/, 6],
];

/** ตัวย่อไทย (จ. อ. พ. ...) ใช้เฉพาะเมื่ออยู่ต้นบรรทัด เพื่อไม่ให้สับสนกับ อ.(อาจารย์) */
const DAY_ABBR_AT_START: [RegExp, ParsedDay][] = [
  [new RegExp(`^พฤ\\.?${notThaiAfter}`), 4],
  [new RegExp(`^อา\\.?${notThaiAfter}`), 0],
  [new RegExp(`^จ\\.?${notThaiAfter}`), 1],
  [new RegExp(`^อ\\.?(?=\\s*\\d)`), 2],
  [new RegExp(`^พ\\.?${notThaiAfter}`), 3],
  [new RegExp(`^ศ\\.?${notThaiAfter}`), 5],
  [new RegExp(`^ส\\.?${notThaiAfter}`), 6],
];

const TIME_RANGE =
  /(\d{1,2})\s*[:.：]\s*(\d{2})\s*(?:น\.?)?\s*(?:-|–|—|~|ถึง|to)\s*(\d{1,2})\s*[:.：]\s*(\d{2})\s*(?:น\.?)?/i;
const TIME_RANGE_COMPACT = /\b([01]\d|2[0-3])([0-5]\d)\s*[-–]\s*([01]\d|2[0-3])([0-5]\d)\b/;

const CODE_PATTERNS = [
  /\b([A-Z]{2,5})\s?-?(\d{3,5}[A-Z]?)\b/, // CS101, ENG 201, MATH-1010
  new RegExp(`${notThaiBefore}([ก-ฮ])(\\d{5})\\b`), // ค21101 (รหัสวิชา ม.ต้น/ม.ปลาย)
  /\b(\d{6,8})\b/, // 01204111, 2110101
];

const ROOM = new RegExp(`(?:ห้อง|room|rm\\.?|อาคาร|ตึก)\\s*[:#]?\\s*([A-Za-z0-9${TH}\\-/.]+(?:\\s?\\d{2,4})?)`, 'i');
const TEACHER = new RegExp(
  `(?:อาจารย์|ครู|ผศ\\.|รศ\\.|ศ\\.ดร\\.|ดร\\.|อ\\.(?=\\s?[${TH}])|dr\\.|prof\\.|aj\\.|t\\.)\\s?([${TH}A-Za-z]+(?:\\s[${TH}A-Za-z]{2,})?)`,
  'i',
);
const NOISE = [
  /\b(?:sec(?:tion)?|กลุ่ม|ตอน|sect)\s*\.?\s*\d+\b/gi,
  /\b\d\s*\(\s*\d\s*-\s*\d\s*-\s*\d\s*\)/g, // หน่วยกิต 3(3-0-6)
  /\b(?:lecture|lab|lec|บรรยาย|ปฏิบัติ)\b/gi,
  /[|•·]/g,
];

const pad = (n: number) => String(n).padStart(2, '0');

function findDay(line: string): { day: ParsedDay; match: string } | null {
  const trimmed = line.trim();
  for (const [re, day] of DAY_PATTERNS) {
    const m = trimmed.match(re);
    if (m) return { day, match: m[0] };
  }
  for (const [re, day] of DAY_ABBR_AT_START) {
    const m = trimmed.match(re);
    if (m) return { day, match: m[0] };
  }
  return null;
}

function findTime(line: string): { start: string; end: string; match: string } | null {
  let m = line.match(TIME_RANGE);
  if (!m) m = line.match(TIME_RANGE_COMPACT);
  if (!m) return null;
  const [sh, sm, eh, em] = [m[1], m[2], m[3], m[4]].map(Number);
  if (sh > 23 || eh > 23 || sm > 59 || em > 59) return null;
  const start = `${pad(sh)}:${pad(sm)}`;
  let end = `${pad(eh)}:${pad(em)}`;
  // บางตารางเขียนแบบ 12 ชม. เช่น 1.00-4.00 (บ่าย) => แปลงเป็นบ่าย
  let s = sh * 60 + sm;
  let e = eh * 60 + em;
  if (e <= s && eh < 12) {
    e += 12 * 60;
    end = `${pad(Math.floor(e / 60))}:${pad(e % 60)}`;
  }
  if (sh < 7 && eh < 8) {
    s += 12 * 60;
    e = (eh + 12) * 60 + em;
    return { start: `${pad(Math.floor(s / 60))}:${pad(s % 60)}`, end: `${pad(Math.floor(e / 60))}:${pad(e % 60)}`, match: m[0] };
  }
  return { start, end, match: m[0] };
}

function findCode(line: string): { code: string; match: string } | null {
  for (const re of CODE_PATTERNS) {
    const m = line.match(re);
    if (m) {
      const code = m.length > 2 && m[2] ? `${m[1]}${m[2]}` : m[1];
      return { code: code.toUpperCase(), match: m[0] };
    }
  }
  return null;
}

function cleanName(s: string): string {
  let out = s;
  for (const re of NOISE) out = out.replace(re, ' ');
  return out
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-–:,.()]+|[\s\-–:,.(]+$/g, '')
    .trim();
}

export function parseTimetableText(text: string): ParsedSubject[] {
  const lines = text
    .replace(/\r/g, '')
    .split(/\n|\t{2,}/)
    .map((l) => l.replace(/\t/g, ' ').trim())
    .filter(Boolean);

  const bySubject = new Map<string, ParsedSubject>();
  let currentDay: ParsedDay | null = null;
  let pending: { code?: string; name?: string } | null = null;

  const add = (subj: Omit<ParsedSubject, 'sessions'>, session?: ParsedSession) => {
    const key = (subj.code || subj.name).toLowerCase();
    const existing = bySubject.get(key);
    if (existing) {
      if (!existing.name || existing.name === existing.code) existing.name = subj.name || existing.name;
      existing.room ||= subj.room;
      existing.teacher ||= subj.teacher;
      if (
        session &&
        !existing.sessions.some((x) => x.day === session.day && x.start === session.start)
      ) {
        existing.sessions.push(session);
      }
    } else {
      bySubject.set(key, { ...subj, sessions: session ? [session] : [] });
    }
  };

  for (const raw of lines) {
    let rest = ` ${raw} `;
    const day = findDay(raw);
    const time = findTime(raw);

    if (day) {
      rest = rest.replace(day.match, ' ');
      currentDay = day.day;
    }
    if (!time) {
      // บรรทัดที่มีแต่ชื่อวัน => เป็นหัวข้อ, บรรทัดที่มีรหัสวิชา => จำไว้รอเวลาในบรรทัดถัดไป
      const code = findCode(rest);
      if (code) {
        const name = cleanName(rest.replace(code.match, ' '));
        pending = { code: code.code, name: name || undefined };
      } else if (!day && rest.trim().length > 2 && pending && !pending.name) {
        pending.name = cleanName(rest);
      }
      continue;
    }

    rest = rest.replace(time.match, ' ');
    const code = findCode(rest);
    if (code) rest = rest.replace(code.match, ' ');
    const roomM = rest.match(ROOM);
    if (roomM) rest = rest.replace(roomM[0], ' ');
    const teacherM = rest.match(TEACHER);
    if (teacherM) rest = rest.replace(teacherM[0], ' ');

    let name = cleanName(rest);
    let finalCode = code?.code;
    if (!finalCode && !name && pending) {
      finalCode = pending.code;
      name = pending.name ?? '';
    }
    pending = null;
    if (currentDay === null) continue; // ไม่รู้วัน ข้าม
    if (!name && !finalCode) continue;

    add(
      {
        name: name || finalCode || 'วิชาใหม่',
        code: finalCode,
        room: roomM?.[1],
        teacher: teacherM?.[1]?.trim(),
      },
      { day: currentDay, start: time.start, end: time.end },
    );
  }

  return [...bySubject.values()].filter((s) => s.sessions.length > 0);
}
