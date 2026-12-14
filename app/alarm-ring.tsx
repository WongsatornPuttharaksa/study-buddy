import { is12h } from '@/src/utils/time';
import { hm } from '@/src/utils/time';
import { appNow } from '@/src/utils/clock';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, TextInput, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { haptic, T } from '@/src/components/ui';
import { useNow } from '@/src/hooks';
import { cancelAlarmRepeats, occurrenceKey, scheduleSnooze } from '@/src/services/notifications';
import { ANDROID_FULLSCREEN, silenceDisplayed } from '@/src/services/androidAlarm';
import { ringState } from '@/src/services/ringState';
import { useApp } from '@/src/store';
import { isBuiltin, SOUND_ASSETS } from '@/src/data/sounds';
import { tint, useTheme } from '@/src/theme';
import type { Alarm } from '@/src/types';
import { alarmTimeOn, findRingable, holidaysOn, liveClassesOn } from '@/src/utils/schedule';
import { addDays, atTime, DAY_NAMES_TH, formatThaiDate, formatTime, startOfDay, ymd } from '@/src/utils/time';

const MAX_RING_MS = 10 * 60 * 1000;

function makeProblem() {
  const a = 12 + Math.floor(Math.random() * 40);
  const b = 3 + Math.floor(Math.random() * 7);
  const c = 2 + Math.floor(Math.random() * 8);
  return { text: `${a} + ${b} × ${c} = ?`, answer: a + b * c };
}

/** หาเวลาที่การปลุกรอบนี้ควรจะดัง (ไว้ใช้เป็นคีย์กันปลุกซ้ำ) */
function currentOccurrence(alarm: Alarm, now: Date): Date | null {
  const state = useApp.getState();
  const candidates: Date[] = [];
  for (const d of [startOfDay(now), addDays(startOfDay(now), -1)]) {
    const at = alarm.mode === 'fixed' && !alarm.days.length ? atTime(d, alarm.time) : alarmTimeOn(state, alarm, d);
    if (at && at.getTime() <= now.getTime() + 60000) candidates.push(at);
  }
  return candidates.sort((x, y) => y.getTime() - x.getTime())[0] ?? null;
}

export default function AlarmRing() {
  useKeepAwake();
  const t = useTheme();
  const fg = t.onPrimary;
  const soft = tint(t.onPrimary, 0.14);
  const params = useLocalSearchParams<{
    alarmId?: string;
    key?: string;
    date?: string;
    preview?: string;
    label?: string;
    challenge?: string;
    stop?: string;
    sound?: string;
  }>();
  const now = useNow(1000);
  const state = useApp();
  const alarm = findRingable(state, params.alarmId, params.date);
  const preview = params.preview === '1';
  const needChallenge = preview ? params.challenge === '1' : !!alarm?.challenge;
  const label = (preview ? params.label : alarm?.label) || 'ตื่นได้แล้ว!';
  const [problem, setProblem] = useState(makeProblem);
  const [answer, setAnswer] = useState('');
  const [wrong, setWrong] = useState(false);
  const finished = useRef(false);

  const soundId = (preview ? params.sound : alarm?.sound) || state.settings.alarmSound;
  const custom = soundId.startsWith('custom:') ? state.customSounds.find((x) => `custom:${x.id}` === soundId) : undefined;
  const source = custom ? { uri: custom.uri } : SOUND_ASSETS[isBuiltin(soundId) ? soundId : 'alarm'];
  const player = useAudioPlayer(source);

  // เริ่มเสียงปลุก: ค่อย ๆ ดังขึ้นใน 20 วินาที + สั่น
  useEffect(() => {
    ringState.activeAlarmId = params.alarmId ?? 'preview';
    // Android ปลุกเต็มจอ: ปิดเสียงของแจ้งเตือน เพราะหน้านี้เล่นเสียงปลุกเอง (ไม่ให้ดังซ้อน)
    if (ANDROID_FULLSCREEN && params.alarmId) silenceDisplayed(params.alarmId).catch(() => undefined);
    let vol = 0.3;
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }).catch(() => undefined);
    player.loop = true;
    player.volume = vol;
    player.play();
    Vibration.vibrate([0, 800, 700], true);
    const ramp = setInterval(() => {
      vol = Math.min(1, vol + 0.07);
      player.volume = vol;
    }, 2000);
    const stopTimer = setTimeout(() => {
      player.pause();
      Vibration.cancel();
    }, MAX_RING_MS);
    const back = BackHandler.addEventListener('hardwareBackPress', () => !preview);
    return () => {
      clearInterval(ramp);
      clearTimeout(stopTimer);
      back.remove();
      Vibration.cancel();
      ringState.activeAlarmId = null;
    };
  }, []);

  const silence = () => {
    try {
      player.pause();
    } catch {
      // player อาจถูกปล่อยไปแล้ว
    }
    Vibration.cancel();
  };

  const close = () => {
    ringState.activeAlarmId = null;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const finishOccurrence = async () => {
    if (!alarm) return;
    const occ = alarm.kind === 'alarm' ? currentOccurrence(alarm, appNow()) : null;
    const key = params.key || (occ ? occurrenceKey(alarm.id, occ) : '');
    if (key) {
      state.dismissAlarmOccurrence(key);
      await cancelAlarmRepeats(alarm.id, key);
    } else {
      await cancelAlarmRepeats(alarm.id);
    }
  };

  const stop = async () => {
    if (finished.current) return;
    if (needChallenge && Number(answer) !== problem.answer) {
      setWrong(true);
      haptic('warning');
      setProblem(makeProblem());
      setAnswer('');
      return;
    }
    finished.current = true;
    silence();
    haptic('success');
    if (alarm) {
      await finishOccurrence();
      if (alarm.kind === 'alarm' && alarm.mode === 'fixed' && alarm.days.length === 0) {
        const { kind: _k, detail: _d, ...plain } = alarm;
        state.saveAlarm({ ...plain, enabled: false });
      }
    }
    close();
  };

  const snooze = async () => {
    if (finished.current) return;
    finished.current = true;
    silence();
    haptic();
    if (alarm) {
      await finishOccurrence();
      await scheduleSnooze(alarm);
    }
    close();
  };

  const cancelClassNow = async () => {
    if (finished.current || !alarm || alarm.kind !== 'class') return;
    finished.current = true;
    silence();
    haptic('success');
    const sessionId = alarm.id.slice('class:'.length);
    const date = params.date || ymd(appNow());
    await finishOccurrence();
    state.cancelClass(sessionId, date, 'ยกคลาส');
    close();
  };

  // กด "ปิดปลุก" จากแจ้งเตือนโดยตรง
  useEffect(() => {
    if (params.stop === '1' && !needChallenge) stop();
  }, []);

  const today = startOfDay(now);
  const summary = useMemo(() => {
    if (alarm?.detail) return alarm.detail;
    const holidays = holidaysOn(state, today);
    if (holidays.length) return `🎉 วันนี้${holidays[0].name}`;
    const classes = liveClassesOn(state, today);
    const due = state.tasks.filter((x) => !x.done && ymd(new Date(x.due)) === ymd(today));
    const parts: string[] = [];
    if (classes.length) parts.push(`📚 วันนี้มี ${classes.length} คาบ เริ่ม ${hm(classes[0].session.start)} ${classes[0].subject.name}`);
    else parts.push('วันนี้ไม่มีเรียน');
    if (due.length) parts.push(`📌 ครบกำหนด ${due.length} งาน: ${due.map((x) => x.title).join(', ')}`);
    return parts.join('\n');
  }, [ymd(today), state.sessions, state.tasks]);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.primary }]}>
      <View style={{ alignItems: 'center', gap: 6, marginTop: 40 }}>
        <T size={18} color={tint(fg, 0.8)}>⏰ {label}</T>
        <T size={is12h() ? 64 : 84} weight="800" color={fg} style={{ letterSpacing: 2 }}>{hm(now)}</T>
        <T size={16} color={tint(fg, 0.8)}>วัน{DAY_NAMES_TH[now.getDay()]} {formatThaiDate(now)}</T>
      </View>

      <View style={[styles.summary, { backgroundColor: soft }]}>
        <T color={fg} size={15} style={{ textAlign: 'center', lineHeight: 22 }}>{summary}</T>
      </View>

      <View style={{ gap: 14, width: '100%' }}>
        {needChallenge && (
          <View style={[styles.challenge, { backgroundColor: soft }]}>
            <T color={fg} weight="700" size={14}>แก้โจทย์เพื่อปิดปลุก 🧮</T>
            <T color={fg} weight="800" size={30}>{problem.text}</T>
            <TextInput
              value={answer}
              onChangeText={(v) => {
                setAnswer(v.replace(/[^0-9]/g, ''));
                setWrong(false);
              }}
              keyboardType="number-pad"
              placeholder="คำตอบ"
              placeholderTextColor={tint(fg, 0.5)}
              style={[styles.answer, { backgroundColor: soft, color: fg }]}
              onSubmitEditing={stop}
            />
            {wrong && <T color={tint(fg, 0.85)} size={13}>ผิด ลองข้อใหม่นะ 😜</T>}
          </View>
        )}
        {alarm?.kind === 'class' && (
          <Pressable onPress={cancelClassNow} style={({ pressed }) => [styles.snooze, { backgroundColor: soft }, pressed && { opacity: 0.8 }]}>
            <T color={fg} weight="800" size={18}>🚫 ยกคลาส / อาจารย์ไม่สอน</T>
          </Pressable>
        )}
        {(alarm || preview) && (
          <Pressable onPress={snooze} style={({ pressed }) => [styles.snooze, { backgroundColor: soft }, pressed && { opacity: 0.8 }]}>
            <T color={fg} weight="800" size={18}>😴 เลื่อนปลุก {alarm?.snoozeMin ?? 5} นาที</T>
          </Pressable>
        )}
        <Pressable onPress={stop} style={({ pressed }) => [styles.stop, { backgroundColor: fg }, pressed && { opacity: 0.85 }]}>
          <T color={t.primary} weight="800" size={18}>{needChallenge ? 'ส่งคำตอบ & ปิดปลุก' : 'ปิดปลุก'}</T>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'space-between', padding: 24 },
  summary: { borderRadius: 20, padding: 16, width: '100%' },
  challenge: { borderRadius: 20, padding: 16, alignItems: 'center', gap: 8 },
  answer: {
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    borderRadius: 14,
    paddingVertical: 10,
    width: '60%',
  },
  snooze: { borderRadius: 999, paddingVertical: 18, alignItems: 'center' },
  stop: { borderRadius: 999, paddingVertical: 18, alignItems: 'center' },
});
