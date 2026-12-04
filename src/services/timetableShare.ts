import { SUBJECT_COLORS } from '@/src/store';
import type { ClassSession, Subject, Weekday } from '@/src/types';

/**
 * รูปแบบโค้ดแชร์ตารางเรียน (ใส่ใน QR หรือส่งเป็นข้อความ)
 *   SB1:<json>
 * json = [ [name, code, room, teacher, colorIndex, "d hhmm hhmm room|..."], ... ]
 * ย่อให้สั้นที่สุด เพื่อให้ QR ไม่หนาแน่นจนสแกนยาก
 */
const PREFIX = 'SB1:';

export interface SharedSubject {
  subject: Omit<Subject, 'id'>;
  sessions: Omit<ClassSession, 'id' | 'subjectId'>[];
}

const hm = (t: string) => t.replace(':', '');
const unhm = (t: string) => `${t.slice(0, 2)}:${t.slice(2, 4)}`;

export function encodeTimetable(subjects: Subject[], sessions: ClassSession[], withTeacher = true): string {
  const rows = subjects
    .map((s) => {
      const ses = sessions
        .filter((x) => x.subjectId === s.id)
        .sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
        .map((x) => [x.day, hm(x.start), hm(x.end), x.room ?? ''].join(' ').trim())
        .join('|');
      if (!ses) return null;
      const color = SUBJECT_COLORS.indexOf(s.color);
      const row: (string | number)[] = [s.name, s.code ?? '', s.room ?? '', withTeacher ? (s.teacher ?? '') : '', color < 0 ? 0 : color, ses];
      // ตัดช่องว่างท้ายแถวออก (ยกเว้นคาบเรียนที่อยู่ท้ายสุดเสมอ)
      return row;
    })
    .filter(Boolean);
  return PREFIX + JSON.stringify(rows);
}

export function looksLikeShareCode(text: string): boolean {
  return text.trim().includes(PREFIX);
}

/** คืนค่ารายวิชา หรือโยน error ถ้าโค้ดไม่ถูกต้อง */
export function decodeTimetable(text: string): SharedSubject[] {
  const raw = text.trim();
  const i = raw.indexOf(PREFIX);
  if (i < 0) throw new Error('ไม่ใช่โค้ดตารางเรียนของ StudyBuddy');
  let rows: unknown;
  try {
    // รองรับกรณีมีข้อความอื่นต่อท้ายจากการแชร์ (ตัดถึง ] ตัวสุดท้าย)
    const body = raw.slice(i + PREFIX.length);
    rows = JSON.parse(body.slice(0, body.lastIndexOf(']') + 1));
  } catch {
    throw new Error('โค้ดไม่สมบูรณ์ ลองคัดลอกใหม่ทั้งหมด');
  }
  if (!Array.isArray(rows)) throw new Error('โค้ดไม่ถูกต้อง');
  const out: SharedSubject[] = [];
  for (const r of rows) {
    if (!Array.isArray(r) || typeof r[0] !== 'string' || typeof r[5] !== 'string') continue;
    const [name, code, room, teacher, colorIdx, ses] = r as [string, string, string, string, number, string];
    const sessions = ses
      .split('|')
      .map((p) => p.trim().split(' '))
      .filter((p) => p.length >= 3 && /^[0-6]$/.test(p[0]) && /^\d{4}$/.test(p[1]) && /^\d{4}$/.test(p[2]))
      .map((p) => ({
        day: Number(p[0]) as Weekday,
        start: unhm(p[1]),
        end: unhm(p[2]),
        ...(p[3] ? { room: p.slice(3).join(' ') } : {}),
      }));
    if (!sessions.length) continue;
    out.push({
      subject: {
        name: name.slice(0, 80),
        code: code || undefined,
        room: room || undefined,
        teacher: teacher || undefined,
        color: SUBJECT_COLORS[Number(colorIdx) % SUBJECT_COLORS.length] ?? SUBJECT_COLORS[0],
      },
      sessions,
    });
  }
  if (!out.length) throw new Error('ไม่พบวิชาในโค้ดนี้');
  return out;
}
