/**
 * นาฬิกาของแอป (รองรับการเลือกเขตเวลาเอง)
 *
 * หลักการ: ทุกการคำนวณในแอปใช้ "เวลาแอป" ซึ่งเป็น Date ที่ถูกเลื่อนให้ getHours()/getDay()
 * ตรงกับเวลาในเขตเวลาที่เลือก จุดเชื่อมกับโลกจริงมีแค่ 2 ที่:
 *   - appNow():  เวลาจริง -> เวลาแอป
 *   - toReal():  เวลาแอป -> เวลาจริง (ใช้ตอนตั้งแจ้งเตือน)
 * ถ้าใช้เขตเวลาของเครื่อง ทั้งสองฟังก์ชันไม่เปลี่ยนอะไรเลย
 */
let zone: string | null = null;

export function setAppTimeZone(z?: string | null) {
  zone = z && z !== 'device' && isValidZone(z) ? z : null;
}

export function getAppTimeZone(): string | null {
  return zone;
}

/** ออฟเซ็ตของเขตเวลา (นาที, เช่น Asia/Bangkok = +420) ณ เวลาจริง at */
export function zoneOffsetMin(z: string, at: Date): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: z,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const p: Record<string, string> = {};
  for (const part of dtf.formatToParts(at)) p[part.type] = part.value;
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.round((asUTC - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

export function isValidZone(z: string): boolean {
  try {
    zoneOffsetMin(z, new Date());
    return true;
  } catch {
    return false;
  }
}

function shiftMs(real: Date): number {
  if (!zone) return 0;
  try {
    return (zoneOffsetMin(zone, real) + real.getTimezoneOffset()) * 60000;
  } catch {
    return 0;
  }
}

/** เวลาปัจจุบันตามเขตเวลาของแอป */
export function appNow(): Date {
  const r = new Date();
  return new Date(r.getTime() + shiftMs(r));
}

/** แปลงเวลาแอปเป็นเวลาจริง สำหรับตั้งแจ้งเตือน */
export function toReal(appDate: Date): Date {
  if (!zone) return appDate;
  const guess = new Date(appDate.getTime() - shiftMs(appDate));
  return new Date(appDate.getTime() - shiftMs(guess));
}

/** ข้อความออฟเซ็ต เช่น "UTC+7" */
export function offsetLabel(z: string, at = new Date()): string {
  try {
    const m = zoneOffsetMin(z, at);
    const sign = m >= 0 ? '+' : '-';
    const a = Math.abs(m);
    return `UTC${sign}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`;
  } catch {
    return '';
  }
}

/** เวลา HH:MM ตอนนี้ในเขตเวลาที่กำหนด */
export function timeIn(z: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  } catch {
    return '--:--';
  }
}

export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'device';
  } catch {
    return 'device';
  }
}

export const ZONES: { id: string; name: string; flag: string }[] = [
  { id: 'Asia/Bangkok', name: 'ไทย (กรุงเทพฯ)', flag: '🇹🇭' },
  { id: 'Asia/Vientiane', name: 'ลาว', flag: '🇱🇦' },
  { id: 'Asia/Phnom_Penh', name: 'กัมพูชา', flag: '🇰🇭' },
  { id: 'Asia/Ho_Chi_Minh', name: 'เวียดนาม', flag: '🇻🇳' },
  { id: 'Asia/Yangon', name: 'เมียนมา', flag: '🇲🇲' },
  { id: 'Asia/Kuala_Lumpur', name: 'มาเลเซีย', flag: '🇲🇾' },
  { id: 'Asia/Singapore', name: 'สิงคโปร์', flag: '🇸🇬' },
  { id: 'Asia/Jakarta', name: 'อินโดนีเซีย (จาการ์ตา)', flag: '🇮🇩' },
  { id: 'Asia/Manila', name: 'ฟิลิปปินส์', flag: '🇵🇭' },
  { id: 'Asia/Shanghai', name: 'จีน', flag: '🇨🇳' },
  { id: 'Asia/Hong_Kong', name: 'ฮ่องกง', flag: '🇭🇰' },
  { id: 'Asia/Taipei', name: 'ไต้หวัน', flag: '🇹🇼' },
  { id: 'Asia/Tokyo', name: 'ญี่ปุ่น', flag: '🇯🇵' },
  { id: 'Asia/Seoul', name: 'เกาหลีใต้', flag: '🇰🇷' },
  { id: 'Asia/Kolkata', name: 'อินเดีย', flag: '🇮🇳' },
  { id: 'Asia/Dubai', name: 'สหรัฐอาหรับเอมิเรตส์', flag: '🇦🇪' },
  { id: 'Europe/London', name: 'อังกฤษ', flag: '🇬🇧' },
  { id: 'Europe/Paris', name: 'ฝรั่งเศส', flag: '🇫🇷' },
  { id: 'Europe/Berlin', name: 'เยอรมนี', flag: '🇩🇪' },
  { id: 'Europe/Moscow', name: 'รัสเซีย (มอสโก)', flag: '🇷🇺' },
  { id: 'America/New_York', name: 'สหรัฐฯ (นิวยอร์ก)', flag: '🇺🇸' },
  { id: 'America/Chicago', name: 'สหรัฐฯ (ชิคาโก)', flag: '🇺🇸' },
  { id: 'America/Los_Angeles', name: 'สหรัฐฯ (แอลเอ)', flag: '🇺🇸' },
  { id: 'America/Toronto', name: 'แคนาดา (โทรอนโต)', flag: '🇨🇦' },
  { id: 'America/Sao_Paulo', name: 'บราซิล', flag: '🇧🇷' },
  { id: 'Australia/Sydney', name: 'ออสเตรเลีย (ซิดนีย์)', flag: '🇦🇺' },
  { id: 'Australia/Perth', name: 'ออสเตรเลีย (เพิร์ท)', flag: '🇦🇺' },
  { id: 'Pacific/Auckland', name: 'นิวซีแลนด์', flag: '🇳🇿' },
];
