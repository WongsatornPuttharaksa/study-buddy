/**
 * นาฬิกาปลุกแบบเต็มจอบน Android (เฉพาะแอปที่ build จริง เช่น .apk)
 * ใช้ react-native-notify-kit (Notifee) ตั้ง AlarmManager.setAlarmClock + Full-Screen Intent
 * ให้หน้าจอเปิดขึ้นมาเองพร้อมเสียงปลุกวน เหมือนแอปนาฬิกาของเครื่อง
 *
 * ใน Expo Go และบน iOS โมดูลนี้จะไม่ทำงาน (ใช้ expo-notifications ตามเดิม)
 */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { BUILTIN_SOUNDS, isBuiltin } from '@/src/data/sounds';
import type * as NotifyKit from 'react-native-notify-kit';

export const ANDROID_FULLSCREEN = Platform.OS === 'android' && Constants.appOwnership !== 'expo';

/** channel ต่อเสียง (Android ผูกเสียงกับ channel) */
export const fsChannel = (sound?: string) => `alarm-fs-${isBuiltin(sound) ? sound : 'alarm'}-v2`;

type Lib = typeof NotifyKit;
let lib: Lib | null = null;

/** โหลดไลบรารีเฉพาะตอนใช้ เพื่อไม่ให้ Expo Go พังเพราะไม่มี native module */
export function notifyKit(): Lib | null {
  if (!ANDROID_FULLSCREEN) return null;
  if (!lib) {
    try {
      lib = require('react-native-notify-kit') as Lib;
    } catch (e) {
      console.warn('notify-kit unavailable', e);
      return null;
    }
  }
  return lib;
}

export interface FsAlarm {
  id: string;
  title: string;
  body: string;
  data: Record<string, string>;
  /** เวลาที่ดังครั้งแรก */
  at: Date;
  weekly?: boolean;
  /** มีปุ่ม "ยกคลาส" */
  classCancel?: boolean;
  /** id เสียงในแอป (alarm, chime, ...) */
  sound?: string;
}

export async function setupFullScreenChannel() {
  const k = notifyKit();
  if (!k) return;
  for (const snd of BUILTIN_SOUNDS) {
    await k.default.createChannel({
      id: fsChannel(snd.id),
      name: `นาฬิกาปลุกเต็มจอ: ${snd.name}`,
      description: 'ปลุกแบบเปิดหน้าจอขึ้นมาเอง',
      importance: k.AndroidImportance.HIGH,
      sound: snd.id,
      vibration: true,
      vibrationPattern: [300, 800, 400, 800],
      bypassDnd: true,
      visibility: k.AndroidVisibility.PUBLIC,
    });
  }
}

export async function scheduleFsAlarm(a: FsAlarm) {
  const k = notifyKit();
  if (!k) return;
  const actions = [
    { title: '😴 เลื่อนปลุก', pressAction: { id: 'snooze' } },
    { title: '⏹ ปิดปลุก', pressAction: { id: 'stop' } },
    ...(a.classCancel ? [{ title: '🚫 ยกคลาส', pressAction: { id: 'cancel-class' } }] : []),
  ];
  await k.default.createTriggerNotification(
    {
      id: a.id,
      title: a.title,
      body: a.body,
      data: a.data,
      android: {
        channelId: fsChannel(a.sound),
        category: k.AndroidCategory.ALARM,
        importance: k.AndroidImportance.HIGH,
        visibility: k.AndroidVisibility.PUBLIC,
        smallIcon: 'notification_icon',
        color: '#5B5BD6',
        sound: isBuiltin(a.sound) ? a.sound : 'alarm',
        loopSound: true,
        ongoing: true,
        autoCancel: false,
        lightUpScreen: true,
        timeoutAfter: 10 * 60 * 1000,
        pressAction: { id: 'default', launchActivity: 'default' },
        fullScreenAction: { id: 'default', launchActivity: 'default' },
        actions,
      },
    },
    {
      type: k.TriggerType.TIMESTAMP,
      timestamp: a.at.getTime(),
      alarmManager: { type: k.AlarmType.SET_ALARM_CLOCK },
      ...(a.weekly ? { repeatFrequency: k.RepeatFrequency.WEEKLY } : {}),
    },
  );
}

/** ยกเลิกการปลุกที่ตั้งไว้ (และที่กำลังแสดงอยู่) ที่ id ขึ้นต้นด้วย prefix */
export async function cancelFsByPrefix(prefix: string, includeDisplayed = true) {
  const k = notifyKit();
  if (!k) return;
  const ids = (await k.default.getTriggerNotificationIds()).filter((id) => id.startsWith(prefix));
  if (ids.length) await k.default.cancelTriggerNotifications(ids);
  if (includeDisplayed) {
    const shown = await k.default.getDisplayedNotifications();
    await Promise.all(
      shown
        .filter((n) => n.id?.startsWith(prefix) || n.notification.id?.startsWith(prefix))
        .map((n) => k.default.cancelDisplayedNotification(n.id ?? n.notification.id ?? '')),
    );
  }
}

/** หยุดเสียงของการแจ้งเตือนปลุกที่กำลังแสดง (หน้าปลุกในแอปจะเล่นเสียงเอง) */
export async function silenceDisplayed(alarmId: string) {
  const k = notifyKit();
  if (!k) return;
  const shown = await k.default.getDisplayedNotifications();
  await Promise.all(
    shown
      .filter((n) => n.notification.data?.alarmId === alarmId)
      .map((n) => k.default.cancelDisplayedNotification(n.id ?? n.notification.id ?? '')),
  );
}

/** การปลุกที่กำลังดังอยู่ (ใช้ตอนแอปถูกเปิดขึ้นมาจาก Full-Screen Intent) */
export async function findRinging(): Promise<Record<string, string> | null> {
  const k = notifyKit();
  if (!k) return null;
  const shown = await k.default.getDisplayedNotifications();
  const hit = shown.find((n) => n.notification.data?.type === 'alarm');
  return (hit?.notification.data as Record<string, string> | undefined) ?? null;
}

/** สิทธิ์เปิดหน้าจอเต็มจอ (Android 14+ ผู้ใช้ต้องเปิดเอง) */
export async function fullScreenAllowed(): Promise<boolean> {
  const k = notifyKit();
  if (!k) return true;
  try {
    const s = await k.default.getNotificationSettings();
    return s.android.fullScreenIntent !== k.AndroidNotificationSetting.DISABLED;
  } catch {
    return true;
  }
}

export async function openFullScreenSettings() {
  const pkg = Constants.expoConfig?.android?.package ?? 'com.studybuddy.app';
  try {
    const IntentLauncher = await import('expo-intent-launcher');
    await IntentLauncher.startActivityAsync('android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT', {
      data: `package:${pkg}`,
    });
  } catch {
    await notifyKit()?.default.openNotificationSettings();
  }
}

export async function openBatterySettings() {
  const k = notifyKit();
  if (!k) return;
  if (await k.default.isBatteryOptimizationEnabled()) await k.default.openBatteryOptimizationSettings();
  else await k.default.openPowerManagerSettings();
}
