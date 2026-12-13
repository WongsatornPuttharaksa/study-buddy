/**
 * จัดการปุ่มบนการแจ้งเตือนปลุก (ปิด / เลื่อน / ยกคลาส)
 * ใช้ได้ทั้งตอนแอปเปิดอยู่ และตอนแอปปิด (background handler ใน index.ts)
 */
import { ANDROID_FULLSCREEN, cancelFsByPrefix, scheduleFsAlarm, silenceDisplayed } from '@/src/services/androidAlarm';
import { useApp } from '@/src/store';

async function hydrated() {
  if (!useApp.persist.hasHydrated()) await useApp.persist.rehydrate();
  return useApp.getState();
}

export async function handleAlarmAction(action: string, data: Record<string, unknown> | undefined) {
  if (!data || data.type !== 'alarm') return;
  const alarmId = String(data.alarmId ?? '');
  const key = String(data.key ?? '');
  if (!alarmId) return;
  const state = await hydrated();

  if (action === 'stop' || action === 'snooze' || action === 'cancel-class') {
    if (key) state.dismissAlarmOccurrence(key);
    if (ANDROID_FULLSCREEN) {
      if (key) await cancelFsByPrefix(`m:alarm:${alarmId}:${key}:`);
      await cancelFsByPrefix(`x:snooze:${alarmId}:`);
      await silenceDisplayed(alarmId);
    }
  }

  if (action === 'snooze' && ANDROID_FULLSCREEN) {
    const alarm = state.alarms.find((a) => a.id === alarmId);
    const min = alarm?.snoozeMin ?? 5;
    const at = new Date(Date.now() + min * 60000);
    await scheduleFsAlarm({
      id: `x:snooze:${alarmId}:${at.getTime()}`,
      title: `⏰ ${String(data.title ?? alarm?.label ?? 'ตื่นได้แล้ว!')} (เลื่อนปลุก)`,
      body: `เลื่อนปลุก ${min} นาที`,
      data: { ...(data as Record<string, string>), type: 'alarm' },
      sound: typeof data.sound === 'string' ? data.sound : undefined,
      at,
    });
  }

  if (action === 'cancel-class') {
    const sessionId = String(data.sessionId ?? '');
    const date = String(data.date ?? '');
    if (sessionId && date) state.cancelClass(sessionId, date, 'ยกคลาส');
  }
}
