import { appNow } from '@/src/utils/clock';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SubjectSelect } from '@/src/components/SubjectSelect';
import { Button, Card, Chip, haptic, ProgressBar, Screen, T } from '@/src/components/ui';
import { cancelEphemeral, scheduleFocusEnd } from '@/src/services/notifications';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { ymd } from '@/src/utils/time';

type Phase = 'idle' | 'focus' | 'break';

const TIPS = [
  'วางมือถือคว่ำไว้ แล้วโฟกัสกับงานตรงหน้า 📵',
  'เตรียมน้ำไว้ใกล้ ๆ ร่างกายต้องการน้ำเพื่อสมาธิ 💧',
  'แบ่งงานใหญ่เป็นชิ้นเล็ก ๆ ทำทีละอย่าง 🧩',
  'ช่วงพัก ลุกเดินยืดเส้น อย่าเพิ่งเล่นมือถือ 🚶',
  'อธิบายสิ่งที่เพิ่งเรียนให้ตัวเองฟัง จะจำได้ดีขึ้น 🧠',
];

export default function FocusScreen() {
  const t = useTheme();
  const { settings, updateSettings, logFocus, focusLogs } = useApp();
  const [phase, setPhase] = useState<Phase>('idle');
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [subjectId, setSubjectId] = useState<string | undefined>();
  const [round, setRound] = useState(0);
  const [, tick] = useState(0);
  const tip = useRef(TIPS[Math.floor(Math.random() * TIPS.length)]).current;

  const total = (phase === 'break' ? settings.breakMinutes : settings.focusMinutes) * 60;
  const remaining = endsAt ? Math.max(0, Math.round((endsAt - Date.now()) / 1000)) : total;

  useEffect(() => {
    if (phase === 'idle') return;
    const id = setInterval(() => tick((x) => x + 1), 500);
    activateKeepAwakeAsync('focus').catch(() => undefined);
    return () => {
      clearInterval(id);
      deactivateKeepAwake('focus');
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'idle' && endsAt && remaining === 0) {
      haptic('success');
      if (phase === 'focus') {
        logFocus(settings.focusMinutes, subjectId);
        setRound((r) => r + 1);
        start('break');
      } else {
        setPhase('idle');
        setEndsAt(null);
      }
    }
  }, [remaining, phase, endsAt]);

  const start = (p: Exclude<Phase, 'idle'>) => {
    const mins = p === 'focus' ? settings.focusMinutes : settings.breakMinutes;
    const end = Date.now() + mins * 60000;
    setPhase(p);
    setEndsAt(end);
    setStartedAt(Date.now());
    scheduleFocusEnd(
      new Date(end),
      p === 'focus' ? '🎉 ครบเวลาโฟกัสแล้ว!' : '⏰ หมดเวลาพัก',
      p === 'focus' ? `พักสัก ${settings.breakMinutes} นาทีนะ` : 'กลับมาโฟกัสต่อกัน 💪',
    ).catch(() => undefined);
  };

  const stop = () => {
    if (phase === 'focus' && startedAt) {
      const mins = Math.floor((Date.now() - startedAt) / 60000);
      if (mins >= 1) logFocus(mins, subjectId);
    }
    cancelEphemeral('focus').catch(() => undefined);
    setPhase('idle');
    setEndsAt(null);
  };

  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');
  const todayMin = focusLogs.filter((f) => f.date === ymd(appNow())).reduce((s, f) => s + f.minutes, 0);
  const color = phase === 'break' ? t.success : t.primary;

  return (
    <Screen>
      <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }}>
        <T weight="700" color={color}>
          {phase === 'idle' ? 'พร้อมเริ่มหรือยัง?' : phase === 'focus' ? `🔥 กำลังโฟกัส • รอบที่ ${round + 1}` : '☕ พักก่อน'}
        </T>
        <View style={[styles.ring, { borderColor: color }]}>
          <T size={64} weight="800" style={{ fontVariant: ['tabular-nums'] }}>{mm}:{ss}</T>
        </View>
        <View style={{ width: '100%' }}>
          <ProgressBar value={1 - remaining / total} color={color} />
        </View>
        <T sub size={13}>วันนี้โฟกัสไปแล้ว {todayMin} นาที • {round} รอบในครั้งนี้</T>
      </Card>

      {phase === 'idle' ? (
        <>
          <T size={13} sub weight="600">กำลังอ่านวิชาอะไร?</T>
          <SubjectSelect value={subjectId} onChange={setSubjectId} />
          <T size={13} sub weight="600">เวลาโฟกัส / พัก</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {[
              [25, 5],
              [45, 10],
              [50, 10],
              [15, 3],
            ].map(([f, b]) => (
              <Chip
                key={f}
                label={`${f}/${b} นาที`}
                active={settings.focusMinutes === f && settings.breakMinutes === b}
                onPress={() => updateSettings({ focusMinutes: f, breakMinutes: b })}
              />
            ))}
          </View>
          <Button icon="play" title={`เริ่มโฟกัส ${settings.focusMinutes} นาที`} onPress={() => start('focus')} />
        </>
      ) : (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {phase === 'break' && <Button style={{ flex: 1 }} icon="play-skip-forward" title="ข้ามการพัก" variant="soft" onPress={() => start('focus')} />}
          <Button style={{ flex: 1 }} icon="stop" title="หยุด" variant="danger" onPress={stop} />
        </View>
      )}

      <Card>
        <T sub size={13}>💡 {tip}</T>
        <T sub size={12}>ออกจากแอปได้ เมื่อครบเวลาจะมีแจ้งเตือน</T>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ring: { width: 220, height: 220, borderRadius: 110, borderWidth: 10, alignItems: 'center', justifyContent: 'center' },
});
