import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Appearance, AppState } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  configureNotificationHandler,
  ensurePermission,
  rescheduleAll,
  scheduleSnooze,
  setupChannelsAndCategories,
} from '@/src/services/notifications';
import { handleAlarmAction } from '@/src/services/alarmActions';
import { findRinging, notifyKit } from '@/src/services/androidAlarm';
import { checkForAppUpdate } from '@/src/services/otaUpdate';
import { ringState } from '@/src/services/ringState';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { findRingable, pendingMakeups } from '@/src/utils/schedule';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureNotificationHandler();

function useHydrated() {
  const [hydrated, setHydrated] = useState(useApp.persist.hasHydrated());
  useEffect(() => {
    const unsub = useApp.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useApp.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
}

function openRing(d: Record<string, unknown> | undefined) {
  if (!d || d.type !== 'alarm' || !d.alarmId || ringState.activeAlarmId) return;
  router.push({
    pathname: '/alarm-ring',
    params: { alarmId: String(d.alarmId), key: String(d.key ?? ''), date: String(d.date ?? '') },
  });
}

/** Android: ถ้าแอปถูกเปิดขึ้นมาจากปลุกเต็มจอ ให้แสดงหน้าปลุกทันที */
async function openRingingIfAny() {
  const d = await findRinging().catch(() => null);
  if (d) openRing(d);
}

function reschedule() {
  return rescheduleAll(useApp.getState());
}

async function handleResponse(response: Notifications.NotificationResponse) {
  const data = response.notification.request.content.data as Record<string, string | undefined>;
  const action = response.actionIdentifier;
  const state = useApp.getState();

  // กด "ยกคลาส" จากแจ้งเตือน: ไม่ต้องเปิดแอป แค่บันทึกแล้วตั้งแจ้งเตือนใหม่ (ไม่เตือนซ้ำ)
  if (action === 'cancel-class' && data?.sessionId && data.date) {
    state.cancelClass(data.sessionId, data.date, 'ยกคลาส');
    await Notifications.dismissNotificationAsync(response.notification.request.identifier).catch(() => undefined);
    await rescheduleAll(useApp.getState());
    return;
  }

  if (data?.type === 'alarm' && data.alarmId) {
    const alarm = findRingable(state, data.alarmId, data.date);
    if (action === 'snooze' && alarm) {
      await scheduleSnooze(alarm);
      return;
    }
    if (ringState.activeAlarmId === data.alarmId && action !== 'stop') return;
    router.push({
      pathname: '/alarm-ring',
      params: { alarmId: data.alarmId, key: data.key ?? '', date: data.date ?? '', stop: action === 'stop' ? '1' : '' },
    });
    return;
  }
  if (data?.type === 'task' && data.taskId) {
    if (action === 'done') {
      const task = state.tasks.find((t) => t.id === data.taskId);
      if (task && !task.done) state.toggleTask(task.id);
      return;
    }
    router.push({ pathname: '/task/[id]', params: { id: data.taskId } });
    return;
  }
  if (data?.type === 'note' && data.noteId) {
    router.push({ pathname: '/note/[id]', params: { id: data.noteId } });
    return;
  }
  if (data?.type === 'makeup') {
    const list = pendingMakeups(state);
    if (list.length === 1) {
      router.push({ pathname: '/class-cancel', params: { sessionId: list[0].session.id, date: list[0].exception.date } });
    } else {
      router.push('/timetable');
    }
    return;
  }
  if (data?.type === 'class' && data.sessionId && data.date) {
    router.push({ pathname: '/class-cancel', params: { sessionId: data.sessionId, date: data.date } });
    return;
  }
  if (data?.type === 'activity') {
    router.push('/timetable');
    return;
  }
  if (data?.type === 'holiday') {
    router.push('/holidays');
    return;
  }
  if (data?.type === 'focus') {
    router.push('/focus');
  }
}

function useApplyThemeMode(hydrated: boolean) {
  const mode = useApp((s) => s.settings.themeMode);
  useEffect(() => {
    if (!hydrated) return;
    Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
  }, [hydrated, mode]);
}

export default function RootLayout() {
  const hydrated = useHydrated();
  useApplyThemeMode(hydrated);
  const t = useTheme();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    SplashScreen.hideAsync().catch(() => undefined);

    (async () => {
      await setupChannelsAndCategories();
      if (useApp.getState().settings.onboarded) await ensurePermission();
      await reschedule();
    })();

    if (!useApp.getState().settings.onboarded) {
      setTimeout(() => router.push('/welcome'), 50);
    }

    // ตั้งการแจ้งเตือนใหม่ทุกครั้งที่ข้อมูลเปลี่ยน (หน่วงเวลาเล็กน้อยเพื่อรวมการแก้ไขหลายครั้ง)
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubStore = useApp.subscribe((state, prev) => {
      if (
        state.subjects === prev.subjects &&
        state.sessions === prev.sessions &&
        state.tasks === prev.tasks &&
        state.notes === prev.notes &&
        state.alarms === prev.alarms &&
        state.classExceptions === prev.classExceptions &&
        state.activities === prev.activities &&
        state.customHolidays === prev.customHolidays &&
        state.disabledHolidays === prev.disabledHolidays &&
        state.settings === prev.settings &&
        state.dismissedAlarms === prev.dismissedAlarms
      ) {
        return;
      }
      clearTimeout(timer);
      timer = setTimeout(reschedule, 700);
    });

    // เมื่อกลับเข้าแอป: เลื่อนหน้าต่างการแจ้งเตือนล่วงหน้าออกไปอีก + เช็กว่ามีปลุกค้างอยู่ไหม
    const appSub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        openRingingIfAny();
        reschedule();
        checkForAppUpdate();
      }
    });
    setTimeout(openRingingIfAny, 400);
    setTimeout(() => checkForAppUpdate(), 3000);

    // Android ปลุกเต็มจอ: เหตุการณ์ตอนแอปเปิดอยู่
    const k = notifyKit();
    const unsubFs = k?.default.onForegroundEvent(({ type, detail }) => {
      const d = detail.notification?.data as Record<string, unknown> | undefined;
      if (type === k.EventType.DELIVERED || type === k.EventType.PRESS) openRing(d);
      if (type === k.EventType.ACTION_PRESS && detail.pressAction?.id) {
        const id = detail.pressAction.id;
        handleAlarmAction(id, d).then(() => {
          if (ringState.activeAlarmId && ringState.activeAlarmId === d?.alarmId && router.canGoBack()) router.back();
        });
      }
    });

    // แตะแจ้งเตือน / กดปุ่มในแจ้งเตือน
    const respSub = Notifications.addNotificationResponseReceivedListener((r) => {
      handled.current = r.notification.request.identifier + r.actionIdentifier;
      handleResponse(r);
    });
    // เปิดแอปจากแจ้งเตือนตอนแอปปิดอยู่
    const last = Notifications.getLastNotificationResponse();
    if (last && handled.current !== last.notification.request.identifier + last.actionIdentifier) {
      handled.current = last.notification.request.identifier + last.actionIdentifier;
      setTimeout(() => handleResponse(last), 300);
      Notifications.clearLastNotificationResponse();
    }

    // ปลุกดังตอนเปิดแอปอยู่ => เปิดหน้าปลุกเต็มจอ
    const recvSub = Notifications.addNotificationReceivedListener((n) => {
      const data = n.request.content.data as Record<string, string | undefined>;
      if (data?.type === 'alarm' && data.alarmId && !ringState.activeAlarmId) {
        router.push({ pathname: '/alarm-ring', params: { alarmId: data.alarmId, key: data.key ?? '', date: data.date ?? '' } });
      }
    });

    return () => {
      clearTimeout(timer);
      unsubFs?.();
      unsubStore();
      appSub.remove();
      respSub.remove();
      recvSub.remove();
    };
  }, [hydrated]);

  if (!hydrated) return null;

  const navTheme = t.dark
    ? { ...DarkTheme, colors: { ...DarkTheme.colors, background: t.bg, card: t.card, primary: t.primary, text: t.text, border: t.border } }
    : { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: t.bg, card: t.card, primary: t.primary, text: t.text, border: t.border } };

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navTheme}>
        <StatusBar style={t.dark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerBackButtonDisplayMode: 'minimal',
            headerTitleStyle: { fontWeight: '700', color: t.text },
            headerTintColor: t.primary,
            // iOS 26 ทำ header โปร่งใสเป็นค่าเริ่มต้น ทำให้บังเนื้อหา จึงบังคับให้ทึบ
            headerTransparent: false,
            headerStyle: { backgroundColor: t.bg },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: t.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="subject/[id]" options={{ title: 'รายวิชา', presentation: 'modal' }} />
          <Stack.Screen name="import" options={{ title: 'นำเข้าตารางเรียน', presentation: 'modal' }} />
          <Stack.Screen name="note/[id]" options={{ title: 'โน้ต', presentation: 'modal' }} />
          <Stack.Screen name="task/[id]" options={{ title: 'งาน / สอบ', presentation: 'modal' }} />
          <Stack.Screen name="alarm/[id]" options={{ title: 'ตั้งปลุก', presentation: 'modal' }} />
          <Stack.Screen name="activity/[id]" options={{ title: 'กิจกรรม', presentation: 'modal' }} />
          <Stack.Screen name="log/[id]" options={{ title: 'บันทึกกิจกรรม', presentation: 'modal' }} />
          <Stack.Screen name="holidays" options={{ title: 'วันหยุด' }} />
          <Stack.Screen name="rename-subjects" options={{ title: 'ตั้งชื่อวิชา', presentation: 'modal' }} />
          <Stack.Screen name="class-cancel" options={{ title: 'ยกคลาส / งดเรียน', presentation: 'modal' }} />
          <Stack.Screen name="share-timetable" options={{ title: 'แชร์ตารางเรียน', presentation: 'modal' }} />
          <Stack.Screen name="scan" options={{ title: 'สแกนตารางจากเพื่อน', presentation: 'modal' }} />
          <Stack.Screen name="focus" options={{ title: 'โหมดโฟกัส' }} />
          <Stack.Screen name="settings" options={{ title: 'การแจ้งเตือน' }} />
          <Stack.Screen name="theme" options={{ title: 'ธีม & สี' }} />
          <Stack.Screen name="sounds" options={{ title: 'เสียงปลุก' }} />
          <Stack.Screen name="timezone" options={{ title: 'เขตเวลา' }} />
          <Stack.Screen name="stats" options={{ title: 'สถิติการเรียน' }} />
          <Stack.Screen name="welcome" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="alarm-ring" options={{ headerShown: false, presentation: 'fullScreenModal', gestureEnabled: false }} />
        </Stack>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
