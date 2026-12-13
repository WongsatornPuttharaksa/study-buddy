/** เสียงปลุกที่ฝังในแอป (ชื่อไฟล์ใน assets/sounds/<id>.wav) */
export const BUILTIN_SOUNDS = [
  { id: 'alarm', name: 'คลาสสิก', desc: 'ติ๊ด ๆ สองโทน', emoji: '⏰' },
  { id: 'chime', name: 'ระฆังนุ่ม', desc: 'ไล่โน้ตแบบมาริมบา', emoji: '🎶' },
  { id: 'digital', name: 'ดิจิทัล', desc: 'ปี๊บถี่ ๆ แบบนาฬิกาดิจิทัล', emoji: '📟' },
  { id: 'bell', name: 'กระดิ่ง', desc: 'เสียงระฆังก้องยาว', emoji: '🔔' },
  { id: 'rising', name: 'ค่อย ๆ ดังขึ้น', desc: 'เริ่มเบาแล้วดังขึ้นเรื่อย ๆ', emoji: '🌅' },
] as const;

export type BuiltinSoundId = (typeof BUILTIN_SOUNDS)[number]['id'];

export const SOUND_ASSETS: Record<BuiltinSoundId, number> = {
  alarm: require('../../assets/sounds/alarm.wav'),
  chime: require('../../assets/sounds/chime.wav'),
  digital: require('../../assets/sounds/digital.wav'),
  bell: require('../../assets/sounds/bell.wav'),
  rising: require('../../assets/sounds/rising.wav'),
};

export const isBuiltin = (id?: string): id is BuiltinSoundId => BUILTIN_SOUNDS.some((s) => s.id === id);
