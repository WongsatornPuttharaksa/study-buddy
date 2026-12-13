/**
 * อัปเดตแอปอัตโนมัติผ่าน EAS Update (สำหรับแอปที่ติดตั้งจาก .apk)
 * - ตรวจหาอัปเดตเมื่อเปิดแอป/กลับเข้าแอป
 * - ดาวน์โหลดเบื้องหลัง แล้วถามผู้ใช้ว่าจะรีสตาร์ทเพื่อใช้เวอร์ชันใหม่เลยไหม
 * ใน Expo Go โมดูลนี้ไม่ทำงาน (Expo Go จัดการอัปเดตเอง)
 */
import * as Updates from 'expo-updates';
import { Alert } from 'react-native';

let checking = false;
let lastCheck = 0;
let prompted = false;

export const otaEnabled = () => Updates.isEnabled && !__DEV__;

export function currentUpdateLabel(): string {
  if (!otaEnabled()) return 'ไม่ใช้ (Expo Go / dev)';
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return 'ตัวที่มากับไฟล์ติดตั้ง';
  const d = Updates.createdAt;
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear() + 543} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** คืนค่า 'updated' | 'latest' | 'error' | 'disabled' */
export async function checkForAppUpdate(opts: { manual?: boolean } = {}): Promise<string> {
  if (!otaEnabled()) return 'disabled';
  if (checking) return 'latest';
  // ตรวจอัตโนมัติไม่เกินทุก 10 นาที
  if (!opts.manual && Date.now() - lastCheck < 10 * 60 * 1000) return 'latest';
  checking = true;
  lastCheck = Date.now();
  try {
    const res = await Updates.checkForUpdateAsync();
    if (!res.isAvailable) return 'latest';
    const fetched = await Updates.fetchUpdateAsync();
    if (!fetched.isNew) return 'latest';
    if (!prompted || opts.manual) {
      prompted = true;
      Alert.alert('มีเวอร์ชันใหม่ 🎉', 'ดาวน์โหลดเรียบร้อยแล้ว รีสตาร์ทแอปเพื่อใช้เวอร์ชันใหม่เลยไหม? (ข้อมูลไม่หาย)', [
        { text: 'ไว้ทีหลัง', style: 'cancel' },
        { text: 'รีสตาร์ทเลย', onPress: () => Updates.reloadAsync().catch(() => undefined) },
      ]);
    }
    return 'updated';
  } catch (e) {
    if (opts.manual) console.warn('update check failed', e);
    return 'error';
  } finally {
    checking = false;
  }
}
