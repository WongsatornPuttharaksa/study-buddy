import { hm, parseYMD } from '@/src/utils/time';
import { appNow, getAppTimeZone, toReal } from '@/src/utils/clock';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { subjectLabel } from '@/src/utils/subject';
import type { AppData } from '@/src/store';
import { ANDROID_FULLSCREEN, cancelFsByPrefix, scheduleFsAlarm, setupFullScreenChannel, silenceDisplayed } from '@/src/services/androidAlarm';
import { BUILTIN_SOUNDS, isBuiltin } from '@/src/data/sounds';
import { holidayMap } from '@/src/store';
import type { Alarm } from '@/src/types';
import { activeClassesOn, activitiesOn, alarmTimeOn, classesOn, inSemester, liveClassesOn, pendingMakeups } from '@/src/utils/schedule';
import {
  addDays,
  atTime,
  DAY_NAMES_TH,
  formatThaiDate,
  formatTime,
  startOfDay,
  ymd,
} from '@/src/utils/time';

/** รันใน Expo Go หรือไม่ (Expo Go ไม่มีไฟล์เสียงที่กำหนดเอง) */
export const IS_EXPO_GO = Constants.appOwnership === 'expo';

export const CHANNEL = {
  class: 'class',
  alarm: IS_EXPO_GO ? 'alarm-go' : 'alarm-v1',
  holiday: 'holiday',
  task: 'task',
} as const;

/** ไฟล์เสียงที่ประกาศไว้ใน app.json (plugin expo-notifications) */
/** เสียงหลัก/เสียงสำรองปัจจุบัน (ตั้งค่าใน doReschedule) */
const soundCtx = { main: 'alarm', fallback: 'alarm' };

/** เสียงที่ใช้กับ "แจ้งเตือน" ได้จริง (เสียงที่นำเข้าเองใช้ได้เฉพาะในหน้าปลุก จึงใช้เสียงสำรองแทน) */
export function notifSoundId(id?: string): string {
  const s = id || soundCtx.main;
  if (isBuiltin(s)) return s;
  return isBuiltin(soundCtx.fallback) ? soundCtx.fallback : 'alarm';
}
const soundFile = (id?: string) => (IS_EXPO_GO ? 'default' : `${notifSoundId(id)}.wav`);
export const alarmChannel = (id?: string) => (IS_EXPO_GO ? 'alarm-go' : `alarm-${notifSoundId(id)}-v2`);

/** iOS ตั้งได้สูงสุด 64 รายการ เผื่อไว้สำหรับเลื่อนปลุก/จับเวลาโฟกัส */
const IOS_LIMIT = 58;
const ANDROID_LIMIT = 300;

/** การแจ้งเตือนที่แอปจัดการเอง (ลบ-สร้างใหม่ทุกครั้งที่ข้อมูลเปลี่ยน) ขึ้นต้นด้วย "m:" */
const MANAGED = 'm:';
/** การแจ้งเตือนชั่วคราว (เลื่อนปลุก, จับเวลาโฟกัส) ขึ้นต้นด้วย "x:" */
const EPHEMERAL = 'x:';

/** จำนวนครั้งที่ปลุกซ้ำ ถ้ายังไม่กดปิด (ห่างกันครั้งละ 2 นาที) */
const ALARM_REPEATS = 2;
const ALARM_REPEAT_GAP_MIN = 2;

export function configureNotificationHandler() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function setupChannelsAndCategories() {
  try {
    if (ANDROID_FULLSCREEN) await setupFullScreenChannel().catch((e) => console.warn('fs channel', e));
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL.class, {
        name: 'แจ้งเตือนคาบเรียน',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#5B5BD6',
      });
      // Android กำหนดเสียงตาม channel จึงสร้าง 1 channel ต่อ 1 เสียง
      for (const snd of IS_EXPO_GO ? [null] : BUILTIN_SOUNDS) {
      await Notifications.setNotificationChannelAsync(snd ? alarmChannel(snd.id) : alarmChannel(), {
        name: snd ? `นาฬิกาปลุก: ${snd.name}` : 'นาฬิกาปลุก',
        importance: Notifications.AndroidImportance.MAX,
        ...(snd ? { sound: `${snd.id}.wav` } : {}),
        vibrationPattern: [0, 800, 400, 800, 400, 800],
        bypassDnd: true,
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        audioAttributes: {
          usage: Notifications.AndroidAudioUsage.ALARM,
          contentType: Notifications.AndroidAudioContentType.SONIFICATION,
        },
      });
      }
      await Notifications.setNotificationChannelAsync(CHANNEL.task, {
        name: 'การบ้าน / สอบ / โน้ต',
        importance: Notifications.AndroidImportance.HIGH,
      });
      await Notifications.setNotificationChannelAsync(CHANNEL.holiday, {
        name: 'วันหยุด & สรุปรายวัน',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    await Notifications.setNotificationCategoryAsync('alarm', [
      { identifier: 'snooze', buttonTitle: '😴 เลื่อนปลุก', options: { opensAppToForeground: true } },
      { identifier: 'stop', buttonTitle: 'ปิดปลุก', options: { opensAppToForeground: true, isDestructive: true } },
    ]);
    await Notifications.setNotificationCategoryAsync('class', [
      { identifier: 'cancel-class', buttonTitle: '🚫 ยกคลาส / อาจารย์ไม่สอน', options: { opensAppToForeground: false } },
    ]);
    await Notifications.setNotificationCategoryAsync('class-alarm', [
      { identifier: 'stop', buttonTitle: 'ปิดปลุก', options: { opensAppToForeground: true } },
      { identifier: 'cancel-class', buttonTitle: '🚫 ยกคลาส', options: { opensAppToForeground: false, isDestructive: true } },
    ]);
    await Notifications.setNotificationCategoryAsync('task', [
      { identifier: 'done', buttonTitle: '✅ ทำเสร็จแล้ว', options: { opensAppToForeground: true } },
    ]);
  } catch (e) {
    console.warn('setupChannelsAndCategories failed', e);
  }
}

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return req.granted;
}

export async function exactAlarmStatus(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (Platform.OS !== 'android') return 'granted';
  try {
    const r = await Notifications.getExactAlarmPermissionsAsync();
    return r.granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

export async function requestExactAlarm() {
  try {
    await Notifications.requestExactAlarmPermissionsAsync();
  } catch (e) {
    console.warn(e);
  }
}

type Req = Notifications.NotificationRequestInput & { at: number };

function dateReq(
  id: string,
  at: Date,
  content: Notifications.NotificationContentInput,
  channelId: string,
  delivery: 'bestEffort' | 'alarmClock' = 'bestEffort',
): Req {
  return {
    identifier: MANAGED + id,
    at: at.getTime(),
    content,
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      // at เป็น "เวลาแอป" (ตามเขตเวลาที่เลือก) แปลงเป็นเวลาจริงของเครื่องก่อนตั้ง
      date: toReal(at),
      channelId,
      delivery,
    },
  };
}

export function alarmContent(alarm: Alarm, repeat = 0, key?: string): Notifications.NotificationContentInput {
  const title = repeat ? `⏰ ${alarm.label || 'ตื่นได้แล้ว!'} (ปลุกซ้ำ)` : `⏰ ${alarm.label || 'ตื่นได้แล้ว!'}`;
  return {
    title,
    body: alarm.mode === 'smart' ? 'ได้เวลาเตรียมตัวไปเรียนแล้ว 📚' : 'แตะเพื่อปิดหรือเลื่อนปลุก',
    sound: soundFile(alarm.sound),
    categoryIdentifier: 'alarm',
    priority: Notifications.AndroidNotificationPriority.MAX,
    interruptionLevel: 'timeSensitive',
    data: { type: 'alarm', alarmId: alarm.id, sound: notifSoundId(alarm.sound), ...(key ? { key } : {}) },
  };
}

/** เนื้อหาแจ้งเตือนแบบนาฬิกาปลุกสำหรับกิจกรรม/คาบเรียน */
function ringContent(
  ringId: string,
  title: string,
  body: string,
  repeat: number,
  key: string,
  extra?: Record<string, string>,
): Notifications.NotificationContentInput {
  return {
    title: repeat ? `⏰ ${title} (ปลุกซ้ำ)` : `⏰ ${title}`,
    body,
    sound: soundFile(),
    categoryIdentifier: extra?.sessionId ? 'class-alarm' : 'alarm',
    priority: Notifications.AndroidNotificationPriority.MAX,
    interruptionLevel: 'timeSensitive',
    data: { type: 'alarm', alarmId: ringId, key, sound: notifSoundId(), ...extra },
  };
}

/** แจ้งเตือนแบบปลุก + ปลุกซ้ำ (ปลุกซ้ำเฉพาะ 3 วันข้างหน้า เพื่อไม่ให้เกินโควตา iOS) */
function ringRequests(
  ringId: string,
  at: Date,
  title: string,
  body: string,
  dayIndex: number,
  dismissed: Set<string>,
  extra?: Record<string, string>,
): Req[] {
  const key = occurrenceKey(ringId, at);
  if (dismissed.has(key)) return [];
  const out = [dateReq(`alarm:${ringId}:${key}:0`, at, ringContent(ringId, title, body, 0, key, extra), alarmChannel(), 'alarmClock')];
  if (dayIndex <= 2) {
    for (let r = 1; r <= ALARM_REPEATS; r++) {
      const rt = new Date(at.getTime() + r * ALARM_REPEAT_GAP_MIN * 60000);
      out.push(dateReq(`alarm:${ringId}:${key}:${r}`, rt, ringContent(ringId, title, body, r, key, extra), alarmChannel(), 'alarmClock'));
    }
  }
  return out;
}

function buildRingRequests(data: AppData & { dismissedAlarms: string[] }, now: Date): Req[] {
  const out: Req[] = [];
  const dismissed = new Set(data.dismissedAlarms);
  const s = data.settings;
  const hmap = holidayMap(data);
  for (let i = 0; i < 14; i++) {
    const day = addDays(startOfDay(now), i);
    for (const it of activitiesOn(data, day)) {
      const a = it.activity;
      if (!a.alarmStyle || a.remindBefore < 0) continue;
      const at = new Date(it.start.getTime() - a.remindBefore * 60000);
      if (at <= now) continue;
      const body = [
        a.remindBefore ? `อีก ${a.remindBefore} นาที • ${hm(a.start)}` : `เริ่ม ${hm(a.start)}`,
        a.location && `📍 ${a.location}`,
      ].filter(Boolean).join(' ');
      out.push(...ringRequests(`act:${a.id}`, at, `${a.emoji} ${a.title}`, body, i, dismissed));
    }
    if (s.classAlarmStyle && s.classReminderMin > 0) {
      for (const c of liveClassesOn(data, day)) {
        const at = new Date(c.start.getTime() - s.classReminderMin * 60000);
        if (at <= now) continue;
        const body = `อีก ${s.classReminderMin} นาที • ${hm(c.session.start)}–${hm(c.session.end)}${c.room ? ` • ห้อง ${c.room}` : ''}`;
        out.push(
          ...ringRequests(`class:${c.session.id}`, at, `${c.makeup ? 'เรียนชด: ' : ''}${subjectLabel(c.subject)}`, body, i, dismissed, {
            sessionId: c.session.id,
            date: ymd(day),
          }),
        );
      }
    }
  }
  return out;
}

/** คีย์ของการปลุกแต่ละครั้ง ใช้จำว่าผู้ใช้กดปิดแล้ว */
export const occurrenceKey = (alarmId: string, at: Date) => `${alarmId}@${ymd(at)}T${formatTime(at)}`;

function buildAlarmRequests(data: AppData & { dismissedAlarms: string[] }, now: Date) {
  const weekly: Notifications.NotificationRequestInput[] = [];
  const dated: Req[] = [];
  const dismissed = new Set(data.dismissedAlarms);

  for (const alarm of data.alarms) {
    if (!alarm.enabled) continue;
    // trigger รายสัปดาห์ใช้นาฬิกาของเครื่อง จึงใช้ได้เฉพาะตอนเขตเวลาแอป = เครื่อง
    const durable = alarm.mode === 'fixed' && alarm.days.length > 0 && !alarm.skipHolidays && !getAppTimeZone();
    if (durable) {
      // ตั้งแบบรายสัปดาห์ ทำงานต่อได้แม้ไม่เปิดแอปนาน
      const [hour, minute] = alarm.time.split(':').map(Number);
      for (const day of alarm.days) {
        weekly.push({
          identifier: `${MANAGED}alarm:${alarm.id}:w${day}`,
          content: alarmContent(alarm),
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: day + 1, // expo: 1 = อาทิตย์
            hour,
            minute,
            channelId: alarmChannel(alarm.sound),
            delivery: 'alarmClock',
          },
        });
      }
    }
    // วันที่เจาะจง 7 วันข้างหน้า (smart / ข้ามวันหยุด / ครั้งเดียว) + ปลุกซ้ำ 2 วันข้างหน้า
    for (let i = 0; i < 8; i++) {
      const day = addDays(startOfDay(now), i);
      const at =
        alarm.days.length === 0 && alarm.mode === 'fixed'
          ? atTime(day, alarm.time)
          : alarmTimeOn(data, alarm, day);
      if (!at || at <= now) continue;
      const key = occurrenceKey(alarm.id, at);
      if (dismissed.has(key)) continue;
      if (!durable) {
        dated.push(dateReq(`alarm:${alarm.id}:${key}:0`, at, alarmContent(alarm, 0, key), alarmChannel(alarm.sound), 'alarmClock'));
      }
      if (i <= 2) {
        for (let r = 1; r <= ALARM_REPEATS; r++) {
          const rt = new Date(at.getTime() + r * ALARM_REPEAT_GAP_MIN * 60000);
          dated.push(dateReq(`alarm:${alarm.id}:${key}:${r}`, rt, alarmContent(alarm, r, key), alarmChannel(alarm.sound), 'alarmClock'));
        }
      }
      if (alarm.days.length === 0 && alarm.mode === 'fixed') break; // ครั้งเดียว
    }
  }
  return { weekly, dated };
}

function buildOtherRequests(data: AppData, now: Date): Req[] {
  const out: Req[] = [];
  const s = data.settings;
  const hmap = holidayMap(data);
  const subjects = new Map(data.subjects.map((x) => [x.id, x]));

  // ---- คาบเรียน 14 วันข้างหน้า ----
  for (let i = 0; i < 14; i++) {
    const day = addDays(startOfDay(now), i);
    for (const c of liveClassesOn(data, day)) {
      const where = c.room ? ` • ห้อง ${c.room}` : '';
      const title = `${c.makeup ? '(เรียนชด) ' : ''}${subjectLabel(c.subject)}`;
      const body = `${hm(c.session.start)}–${hm(c.session.end)}${where}${c.subject.teacher ? ' • ' + c.subject.teacher : ''}`;
      const before = new Date(c.start.getTime() - s.classReminderMin * 60000);
      if (s.classReminderMin > 0 && before > now && !s.classAlarmStyle) {
        out.push(
          dateReq(`class:${c.session.id}:${ymd(day)}`, before, {
            title: `📚 อีก ${s.classReminderMin} นาทีเรียน ${title}`,
            body,
            interruptionLevel: 'timeSensitive',
            categoryIdentifier: 'class',
            data: { type: 'class', subjectId: c.subject.id, sessionId: c.session.id, date: ymd(day) },
          }, CHANNEL.class),
        );
      }
      if (s.remindAtStart && c.start > now) {
        out.push(
          dateReq(`classstart:${c.session.id}:${ymd(day)}`, c.start, {
            title: `🔔 เริ่มเรียน ${title} แล้ว`,
            body,
            categoryIdentifier: 'class',
            data: { type: 'class', subjectId: c.subject.id, sessionId: c.session.id, date: ymd(day) },
          }, CHANNEL.class),
        );
      }
    }
  }

  // ---- เรียนชดที่ยังไม่ระบุวัน: เตือนทุกวันจนกว่าจะระบุ ----
  if (s.makeupRemind) {
    const pending = pendingMakeups(data);
    if (pending.length) {
      const label = (p: (typeof pending)[number]) => {
        const d = parseYMD(p.exception.date);
        return `${subjectLabel(p.subject)} (ยกคลาสวัน${DAY_NAMES_TH[d.getDay()]}ที่ ${formatThaiDate(d)})`;
      };
      const body = [...pending.slice(0, 4).map((p) => `• ${label(p)}`), pending.length > 4 ? `และอีก ${pending.length - 4} วิชา` : '', 'แตะเพื่อระบุวันเรียนชด']
        .filter(Boolean)
        .join('\n');
      for (let i = 0; i < 5; i++) {
        const at = atTime(addDays(startOfDay(now), i), s.makeupRemindTime);
        if (at <= now) continue;
        out.push(
          dateReq(`makeup:${ymd(at)}`, at, {
            title:
              pending.length === 1
                ? `📝 มีเรียนชดวิชา${subjectLabel(pending[0].subject)} โปรดระบุวัน`
                : `📝 มีเรียนชด ${pending.length} วิชาที่ยังไม่ระบุวัน โปรดระบุวัน`,
            body,
            data: { type: 'makeup' },
          }, CHANNEL.task),
        );
      }
    }
  }

  // ---- กิจกรรม (แบบแจ้งเตือนปกติ) ----
  for (let i = 0; i < 14; i++) {
    const day = addDays(startOfDay(now), i);
    for (const it of activitiesOn(data, day)) {
      const a = it.activity;
      if (a.alarmStyle || a.remindBefore < 0) continue;
      const at = new Date(it.start.getTime() - a.remindBefore * 60000);
      if (at <= now) continue;
      out.push(
        dateReq(`act:${a.id}:${ymd(day)}`, at, {
          title: `${a.emoji} ${a.remindBefore ? `อีก ${a.remindBefore} นาที: ` : ''}${a.title}`,
          body: [`${hm(a.start)}${a.end ? `–${hm(a.end)}` : ''}`, a.location && `📍 ${a.location}`].filter(Boolean).join(' • '),
          data: { type: 'activity', activityId: a.id },
        }, CHANNEL.task),
      );
    }
  }

  // ---- การบ้าน / สอบ ----
  for (const t of data.tasks) {
    if (t.done) continue;
    const due = new Date(t.due);
    const subj = t.subjectId ? subjects.get(t.subjectId) : undefined;
    const icon = t.kind === 'exam' ? '📝' : t.kind === 'project' ? '🧩' : '📌';
    const kindTh = t.kind === 'exam' ? 'สอบ' : t.kind === 'project' ? 'ส่งโปรเจกต์' : 'ส่งงาน';
    for (const min of t.remindBefore) {
      const at = new Date(due.getTime() - min * 60000);
      if (at <= now) continue;
      const when =
        min === 0 ? 'ตอนนี้' : min < 60 ? `อีก ${min} นาที` : min < 1440 ? `อีก ${min / 60} ชม.` : `อีก ${Math.round(min / 1440)} วัน`;
      out.push(
        dateReq(`task:${t.id}:${min}`, at, {
          title: `${icon} ${kindTh}${when === 'ตอนนี้' ? 'ตอนนี้!' : when}: ${t.title}`,
          body: `${subj ? subj.name + ' • ' : ''}${formatThaiDate(due, { weekday: true })} ${hm(due)}`,
          categoryIdentifier: 'task',
          data: { type: 'task', taskId: t.id },
        }, CHANNEL.task),
      );
    }
  }

  // ---- โน้ตช่วยจำ ----
  for (const n of data.notes) {
    if (!n.remindAt) continue;
    const at = new Date(n.remindAt);
    if (at <= now) continue;
    out.push(
      dateReq(`note:${n.id}`, at, {
        title: `🗒️ ${n.title || 'โน้ตช่วยจำ'}`,
        body: n.body.slice(0, 120) || n.checklist.map((c) => `• ${c.text}`).join('\n').slice(0, 120),
        data: { type: 'note', noteId: n.id },
      }, CHANNEL.task),
    );
  }

  // ---- วันหยุด (เตือนตอนเย็นวันก่อน) ----
  if (s.holidayNotify) {
    for (let i = 1; i <= 60; i++) {
      const day = addDays(startOfDay(now), i);
      const hs = hmap.get(ymd(day));
      if (!hs) continue;
      const at = atTime(addDays(day, -1), s.holidayNotifyTime);
      if (at <= now) continue;
      const hasClass = activeClassesOn(data, day).length > 0 && inSemester(data, day);
      out.push(
        dateReq(`holiday:${ymd(day)}`, at, {
          title: `🎉 พรุ่งนี้วันหยุด: ${hs.map((h) => h.name).join(', ')}`,
          body: hasClass && s.skipClassOnHoliday
            ? `วัน${DAY_NAMES_TH[day.getDay()]}ที่ ${formatThaiDate(day)} ไม่มีเรียน พักผ่อนให้เต็มที่ 😊`
            : `วัน${DAY_NAMES_TH[day.getDay()]}ที่ ${formatThaiDate(day)}`,
          data: { type: 'holiday' },
        }, CHANNEL.holiday),
      );
    }
  }

  // ---- สรุปตารางพรุ่งนี้ ----
  if (s.dailySummary) {
    for (let i = 0; i < 7; i++) {
      const today = addDays(startOfDay(now), i);
      const tomorrow = addDays(today, 1);
      const at = atTime(today, s.dailySummaryTime);
      if (at <= now) continue;
      if (hmap.has(ymd(tomorrow)) && s.holidayNotify) continue; // มีแจ้งเตือนวันหยุดแล้ว
      const all = classesOn(data, tomorrow).filter((c) => c.makeup || inSemester(data, tomorrow));
      const classes = all.filter((c) => !c.cancelled);
      const cancelledTomorrow = all.filter((c) => c.cancelled);
      const dueTomorrow = data.tasks.filter((t) => !t.done && ymd(new Date(t.due)) === ymd(tomorrow));
      if (!all.length && !dueTomorrow.length) continue;
      const parts: string[] = [];
      if (classes.length) {
        parts.push(
          `${classes.length} คาบ เริ่ม ${hm(classes[0].session.start)}: ` +
            classes.map((c) => subjectLabel(c.subject)).join(', '),
        );
      }
      if (cancelledTomorrow.length) {
        parts.push(`🚫 ยกคลาส: ${cancelledTomorrow.map((c) => subjectLabel(c.subject)).join(', ')}`);
      }
      if (!classes.length && cancelledTomorrow.length) parts.unshift('ไม่มีเรียนแล้ว 🎉');
      if (dueTomorrow.length) parts.push(`กำหนดส่ง/สอบ ${dueTomorrow.length} รายการ: ${dueTomorrow.map((t) => t.title).join(', ')}`);
      out.push(
        dateReq(`summary:${ymd(tomorrow)}`, at, {
          title: `🌙 พรุ่งนี้ (${DAY_NAMES_TH[tomorrow.getDay()]})`,
          body: parts.join('\n'),
          data: { type: 'summary' },
        }, CHANNEL.holiday),
      );
    }
  }

  return out;
}

let queue: Promise<number> = Promise.resolve(0);

/** ลบและตั้งการแจ้งเตือนใหม่ทั้งหมดตามข้อมูลปัจจุบัน คืนค่าจำนวนที่ตั้งไว้ */
export function rescheduleAll(data: AppData & { dismissedAlarms: string[] }): Promise<number> {
  queue = queue.then(() => doReschedule(data)).catch((e) => {
    console.warn('reschedule failed', e);
    return 0;
  });
  return queue;
}

async function doReschedule(data: AppData & { dismissedAlarms: string[] }): Promise<number> {
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return 0;
  soundCtx.main = data.settings.alarmSound;
  soundCtx.fallback = data.settings.alarmSoundFallback;

  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter((n) => n.identifier.startsWith(MANAGED))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  // ยกเลิกปลุกเต็มจอที่ตั้งไว้ (ไม่แตะอันที่กำลังดังอยู่)
  if (ANDROID_FULLSCREEN) await cancelFsByPrefix(MANAGED, false).catch((e) => console.warn('fs cancel', e));

  const now = appNow();
  const limit = Platform.OS === 'ios' ? IOS_LIMIT : ANDROID_LIMIT;
  const ephemeralCount = existing.filter((n) => n.identifier.startsWith(EPHEMERAL)).length;
  const { weekly, dated: alarmOnly } = buildAlarmRequests(data, now);
  const alarmDated = [...alarmOnly, ...buildRingRequests(data, now)];
  const others = buildOtherRequests(data, now);

  // นาฬิกาปลุกสำคัญที่สุด ที่เหลือเรียงตามเวลาที่ใกล้ที่สุดก่อน
  let budget = limit - ephemeralCount;
  const chosen: Notifications.NotificationRequestInput[] = [];
  for (const w of weekly) if (budget-- > 0) chosen.push(w);
  const sortedAlarms = alarmDated.sort((a, b) => a.at - b.at);
  for (const a of sortedAlarms) if (budget-- > 0) chosen.push(stripAt(a));
  const sortedOthers = others.sort((a, b) => a.at - b.at);
  for (const o of sortedOthers) if (budget-- > 0) chosen.push(stripAt(o));

  for (const req of chosen) {
    try {
      if (ANDROID_FULLSCREEN && isAlarmReq(req)) await scheduleFsAlarm(toFs(req, now));
      else await Notifications.scheduleNotificationAsync(req);
    } catch (e) {
      console.warn('schedule failed', req.identifier, e);
    }
  }
  return chosen.length;
}

function isAlarmReq(req: Notifications.NotificationRequestInput): boolean {
  return (req.content.data as Record<string, unknown> | undefined)?.type === 'alarm';
}

/** แปลงคำขอแจ้งเตือนปลุกของ expo ให้เป็นปลุกเต็มจอ (Android) */
function toFs(req: Notifications.NotificationRequestInput, now: Date) {
  const trig = req.trigger as { type?: string; date?: Date | number; weekday?: number; hour?: number; minute?: number };
  let at: Date;
  let weekly = false;
  if (trig?.type === Notifications.SchedulableTriggerInputTypes.WEEKLY) {
    weekly = true;
    at = new Date(now);
    at.setHours(trig.hour ?? 0, trig.minute ?? 0, 0, 0);
    const target = (trig.weekday ?? 1) - 1; // expo: 1 = อาทิตย์
    while (at.getDay() !== target || at <= now) at = new Date(at.getTime() + 86400000);
  } else {
    at = new Date(trig?.date ?? now);
  }
  const data = Object.fromEntries(
    Object.entries((req.content.data ?? {}) as Record<string, unknown>).map(([k, v]) => [k, String(v)]),
  );
  return {
    id: req.identifier ?? `${MANAGED}alarm:${at.getTime()}`,
    title: req.content.title ?? '⏰ ปลุก',
    body: req.content.body ?? '',
    data: { ...data, title: req.content.title ?? '' },
    at,
    weekly,
    classCancel: !!data.sessionId,
    sound: data.sound,
  };
}

function stripAt({ at: _at, ...rest }: Req): Notifications.NotificationRequestInput {
  return rest;
}

/** ยกเลิกการปลุกซ้ำของรอบนี้ (key จาก occurrenceKey) หลังผู้ใช้กดปิด */
export async function cancelAlarmRepeats(alarmId: string, key?: string) {
  const all = await Notifications.getAllScheduledNotificationsAsync();
  if (ANDROID_FULLSCREEN) {
    // ปลุกซ้ำของรอบนี้ + การแจ้งเตือนที่กำลังดังของนาฬิกาปลุกนี้ (รวมแบบรายสัปดาห์)
    if (key) await cancelFsByPrefix(`${MANAGED}alarm:${alarmId}:${key}:`).catch(() => undefined);
    await silenceDisplayed(alarmId).catch(() => undefined);
  }
  if (key) {
    const prefix = `${MANAGED}alarm:${alarmId}:${key}:`;
    await Promise.all(
      all
        .filter((n) => n.identifier.startsWith(prefix))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
  }
  await cancelEphemeral(`snooze:${alarmId}`);
  try {
    const shown = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
      shown
        .filter((n) => n.request.content.data?.alarmId === alarmId)
        .map((n) => Notifications.dismissNotificationAsync(n.request.identifier)),
    );
  } catch {
    // ignore
  }
}

export async function scheduleSnooze(alarm: Alarm) {
  const at = new Date(Date.now() + alarm.snoozeMin * 60000);
  if (ANDROID_FULLSCREEN) {
    await scheduleFsAlarm({
      id: `${EPHEMERAL}snooze:${alarm.id}:${at.getTime()}`,
      title: `⏰ ${alarm.label || 'ตื่นได้แล้ว!'} (เลื่อนปลุก)`,
      body: `เลื่อนปลุก ${alarm.snoozeMin} นาที`,
      data: { type: 'alarm', alarmId: alarm.id, sound: notifSoundId(alarm.sound) },
      sound: notifSoundId(alarm.sound),
      at,
    });
    return at;
  }
  await Notifications.scheduleNotificationAsync({
    identifier: `${EPHEMERAL}snooze:${alarm.id}:${at.getTime()}`,
    content: { ...alarmContent(alarm), title: `⏰ ${alarm.label || 'ตื่นได้แล้ว!'} (เลื่อนปลุก)` },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: at,
      channelId: alarmChannel(alarm.sound),
      delivery: 'alarmClock',
    },
  });
  return at;
}

export async function scheduleFocusEnd(at: Date, title: string, body: string) {
  await cancelEphemeral('focus');
  await Notifications.scheduleNotificationAsync({
    identifier: `${EPHEMERAL}focus:${at.getTime()}`,
    content: { title, body, sound: true, data: { type: 'focus' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL.task },
  });
}

export async function cancelEphemeral(prefix: string) {
  if (ANDROID_FULLSCREEN) await cancelFsByPrefix(EPHEMERAL + prefix).catch(() => undefined);
  const all = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    all
      .filter((n) => n.identifier.startsWith(EPHEMERAL + prefix))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

export async function sendTestNotification() {
  await Notifications.scheduleNotificationAsync({
    content: { title: '✅ ทดสอบการแจ้งเตือน', body: 'ถ้าเห็นข้อความนี้ แปลว่าการแจ้งเตือนทำงานปกติ', sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: CHANNEL.class },
  });
}
