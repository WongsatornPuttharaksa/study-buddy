import { hm } from '@/src/utils/time';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { animate, Badge, Button, Card, Chip, Field, haptic, Screen, T } from '@/src/components/ui';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { upcomingDatesOf } from '@/src/utils/schedule';
import { subjectLabel } from '@/src/utils/subject';
import { DAY_NAMES_TH, formatThaiDate, parseYMD, relativeFromNow, atTime, ymd } from '@/src/utils/time';

const REASONS = ['ยกคลาส', 'อาจารย์ไม่สอน', 'เรียนชดเชยวันอื่น', 'ไม่ไปเรียน'];

/** เลือกวันที่จะงดเรียนของคาบนี้ แอปจะไม่เตือน/ไม่ปลุกในวันที่เลือก */
export default function ClassCancel() {
  const { sessionId, date } = useLocalSearchParams<{ sessionId: string; date?: string }>();
  const t = useTheme();
  const state = useApp();
  const session = state.sessions.find((s) => s.id === sessionId);
  const subject = session && state.subjects.find((s) => s.id === session.subjectId);
  const [reason, setReason] = useState(REASONS[0]);
  const [custom, setCustom] = useState('');

  if (!session || !subject) {
    return (
      <Screen>
        <T>ไม่พบคาบเรียนนี้แล้ว</T>
      </Screen>
    );
  }

  const exceptions = new Map(state.classExceptions.filter((e) => e.sessionId === session.id).map((e) => [e.date, e.reason]));
  const dates = upcomingDatesOf(state, session, 6).map(ymd);
  // วันที่ส่งมาจากแจ้งเตือน (อาจเป็นวันนี้ที่กำลังจะเรียน) ให้อยู่บนสุดเสมอ
  if (date && !dates.includes(date)) dates.unshift(date);
  const why = (custom.trim() || reason).slice(0, 40);

  const toggle = (d: string) => {
    haptic(exceptions.has(d) ? 'light' : 'success');
    animate();
    if (exceptions.has(d)) state.restoreClass(session.id, d);
    else state.cancelClass(session.id, d, why);
  };

  return (
    <Screen>
      <Card accent={subject.color}>
        <T size={18} weight="800">{subjectLabel(subject)}</T>
        <T sub>
          ทุกวัน{DAY_NAMES_TH[session.day]} {hm(session.start)}–{hm(session.end)}
          {session.room || subject.room ? ` • ห้อง ${session.room || subject.room}` : ''}
        </T>
      </Card>

      <T size={13} sub weight="600">เหตุผล</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {REASONS.map((r) => (
          <Chip key={r} label={r} active={!custom && reason === r} onPress={() => { setReason(r); setCustom(''); }} />
        ))}
      </View>
      <Field value={custom} onChangeText={setCustom} placeholder="หรือพิมพ์เอง เช่น ไปทัศนศึกษา" />

      <T size={13} sub weight="600">เลือกวันที่งดเรียน (แตะเพื่อสลับ)</T>
      {dates.map((d) => {
        const day = parseYMD(d);
        const off = exceptions.get(d);
        return (
          <Card
            key={d}
            onPress={() => toggle(d)}
            style={off ? { backgroundColor: t.primarySoft, borderColor: t.primary } : undefined}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T weight="700" style={off ? { textDecorationLine: 'line-through' } : undefined}>
                  วัน{DAY_NAMES_TH[day.getDay()]} {formatThaiDate(day)}
                </T>
                <T sub size={12}>{relativeFromNow(atTime(day, session.start))}</T>
              </View>
              {off ? <Badge label={`🚫 ${off}`} color={t.danger} /> : <T sub size={13}>เรียนปกติ</T>}
            </View>
          </Card>
        );
      })}

      <T sub size={12}>วันที่งดเรียนจะไม่มีแจ้งเตือนและไม่ปลุก นาฬิกาปลุกโหมดอัจฉริยะจะเลื่อนไปปลุกก่อนคาบแรกที่ยังเรียนอยู่</T>
      <Button
        icon="checkmark"
        title="เสร็จแล้ว"
        onPress={() => {
          const n = [...exceptions.keys()].filter((d) => dates.includes(d)).length;
          if (n) Alert.alert('บันทึกแล้ว', `งดเรียน ${n} ครั้ง จะไม่เตือนซ้ำในวันนั้น`);
          router.back();
        }}
      />
      <Button variant="ghost" icon="create-outline" title="แก้ไขวิชานี้" onPress={() => router.replace({ pathname: '/subject/[id]', params: { id: subject.id } })} />
    </Screen>
  );
}
