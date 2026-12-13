import { appNow } from '@/src/utils/clock';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { AppData } from '@/src/store';
import { useApp } from '@/src/store';
import { ymd } from '@/src/utils/time';

const KEYS: (keyof AppData)[] = [
  'subjects',
  'sessions',
  'notes',
  'tasks',
  'alarms',
  'customSounds',
  'classExceptions',
  'activities',
  'activityLogs',
  'customHolidays',
  'disabledHolidays',
  'focusLogs',
  'settings',
];

export async function exportBackup() {
  const state = useApp.getState();
  const data: Record<string, unknown> = { app: 'study-buddy', version: 1, exportedAt: appNow().toISOString() };
  for (const k of KEYS) data[k] = state[k];
  const file = new File(Paths.cache, `studybuddy-backup-${ymd(appNow())}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(data, null, 2));
  if (!(await Sharing.isAvailableAsync())) throw new Error('อุปกรณ์นี้ไม่รองรับการแชร์ไฟล์');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'สำรองข้อมูล StudyBuddy' });
}

/** คืนค่า true ถ้านำเข้าสำเร็จ, false ถ้าผู้ใช้ยกเลิก */
export async function importBackup(): Promise<boolean> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return false;
  const text = await new File(res.assets[0].uri).text();
  const json = JSON.parse(text) as Partial<AppData> & { app?: string };
  if (json.app !== 'study-buddy' || !Array.isArray(json.subjects)) {
    throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ StudyBuddy');
  }
  const data: Partial<AppData> = {};
  for (const k of KEYS) {
    if (json[k] !== undefined) (data as Record<string, unknown>)[k] = json[k];
  }
  useApp.getState().replaceAll(data);
  return true;
}
