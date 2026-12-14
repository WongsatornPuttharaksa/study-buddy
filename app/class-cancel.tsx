import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { DateField, TimeField } from '@/src/components/pickers';
import { animate, Badge, Button, Card, Chip, Field, haptic, Screen, Segmented, T } from '@/src/components/ui';
import { useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import type { ClassException, ClassSession, Makeup, Subject } from '@/src/types';
import { appNow } from '@/src/utils/clock';
import { classesOn, upcomingDatesOf } from '@/src/utils/schedule';
import { subjectLabel } from '@/src/utils/subject';
import {
  addDays,
  atTime,
  DAY_NAMES_TH,
  formatThaiDate,
  hm,
  parseYMD,
  relativeFromNow,
  startOfDay,
  toMinutes,
  ymd,
} from '@/src/utils/time';

const MAKEUP_REASON = 'เรียนชดเชยวันอื่น';
const REASONS = ['ยกคลาส', 'อาจารย์ไม่สอน', MAKEUP_REASON, 'ไม่ไปเรียน'];

/** เลือกวันที่จะงดเรียนของคาบนี้ แอปจะไม่เตือน/ไม่ปลุกในวันที่เลือก และบันทึกวันเรียนชดได้ */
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

  const today = ymd(startOfDay(appNow()));
  const mine = state.classExceptions.filter((e) => e.sessionId === session.id);
  const exceptions = new Map(mine.map((e) => [e.date, e]));

  // วันที่แสดง: คาบที่จะมาถึง + วันที่ยกไว้แล้วที่ยังไม่จบเรื่อง (ยังต้องเรียนชด / ยังไม่ถึงวันเรียนชด)
  const dateSet = new Set(upcomingDatesOf(state, session, 6).map(ymd));
  if (date) dateSet.add(date);
  for (const e of mine) {
    if (e.date >= today || (e.makeup && (!e.makeup.date || e.makeup.date >= today))) dateSet.add(e.date);
  }
  const dates = [...dateSet].sort();

  const isMakeupMode = !custom.trim() && reason === MAKEUP_REASON;
  const why = (custom.trim() || reason).slice(0, 40);
  const defaultMakeup: Makeup = { start: session.start, end: session.end };

  const toggle = (d: string) => {
    haptic(exceptions.has(d) ? 'light' : 'success');
    animate();
    if (exceptions.has(d)) state.restoreClass(session.id, d);
    else state.cancelClass(session.id, d, why, isMakeupMode ? defaultMakeup : undefined);
  };

  const pendingCount = mine.filter((e) => e.makeup && !e.makeup.date).length;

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
      {isMakeupMode && (
        <T size={12} color={t.warning}>
          📝 เลือกวันที่งดเรียนด้านล่าง แล้วระบุวันเรียนชดได้เลย หรือเลือก “ยังไม่ระบุ” ไว้ก่อน แอปจะเตือนจนกว่าจะระบุวัน
        </T>
      )}

      <T size={13} sub weight="600">เลือกวันที่งดเรียน (แตะเพื่อสลับ)</T>
      {dates.map((d) => {
        const day = parseYMD(d);
        const off = exceptions.get(d);
        return (
          <View key={d} style={{ gap: 8 }}>
            <Card
              onPress={() => toggle(d)}
              style={off ? { backgroundColor: t.primarySoft, borderColor: t.primary } : undefined}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <T weight="700" style={off ? { textDecorationLine: 'line-through' } : undefined}>
                    วัน{DAY_NAMES_TH[day.getDay()]} {formatThaiDate(day)}
                  </T>
                  <T sub size={12}>{d < today ? 'ผ่านมาแล้ว' : relativeFromNow(atTime(day, session.start))}</T>
                </View>
                {off ? <Badge label={`🚫 ${off.reason}`} color={t.danger} /> : <T sub size={13}>เรียนปกติ</T>}
              </View>
            </Card>
            {off && <MakeupEditor exception={off} session={session} subject={subject} />}
          </View>
        );
      })}

      <T sub size={12}>วันที่งดเรียนจะไม่มีแจ้งเตือนและไม่ปลุก นาฬิกาปลุกโหมดอัจฉริยะจะเลื่อนไปปลุกก่อนคาบแรกที่ยังเรียนอยู่</T>
      <Button
        icon="checkmark"
        title="เสร็จแล้ว"
        onPress={() => {
          if (pendingCount) {
            Alert.alert(
              'ยังไม่ระบุวันเรียนชด',
              state.settings.makeupRemind
                ? `แอปจะเตือนทุกวันเวลา ${hm(state.settings.makeupRemindTime)} จนกว่าจะระบุวัน`
                : 'คุณปิดการเตือนเรียนชดไว้ในตั้งค่า อย่าลืมกลับมาระบุวันนะ',
            );
          }
          router.back();
        }}
      />
      <Button variant="ghost" icon="create-outline" title="แก้ไขวิชานี้" onPress={() => router.replace({ pathname: '/subject/[id]', params: { id: subject.id } })} />
    </Screen>
  );
}

/** ส่วนบันทึกการเรียนชดของคาบที่ยกไว้: ยังไม่ระบุ หรือระบุวัน เวลา ห้อง */
function MakeupEditor({ exception, session, subject }: { exception: ClassException; session: ClassSession; subject: Subject }) {
  const t = useTheme();
  const state = useApp();
  const mk = exception.makeup;

  const update = (m: Makeup | undefined) => state.setMakeup(session.id, exception.date, m);

  if (!mk) {
    return (
      <Button
        small
        variant="soft"
        icon="repeat-outline"
        title="ต้องเรียนชดไหม? บันทึกวันเรียนชด"
        onPress={() => {
          animate();
          update({ start: session.start, end: session.end });
        }}
      />
    );
  }

  const set = !!mk.date;
  const bad = toMinutes(mk.end) <= toMinutes(mk.start);
  // เช็กว่าวันเวลาที่เลือกชนกับคาบอื่นไหม
  const clashes = mk.date
    ? classesOn(state, parseYMD(mk.date)).filter(
        (c) =>
          !c.cancelled &&
          !(c.makeup && c.session.id === session.id) &&
          toMinutes(c.session.start) < toMinutes(mk.end) &&
          toMinutes(mk.start) < toMinutes(c.session.end),
      )
    : [];

  return (
    <Card style={{ backgroundColor: tint(t.warning, 0.1), borderColor: tint(t.warning, 0.35), gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T weight="800" color={t.warning}>📝 เรียนชดวันไหน?</T>
        <Button
          small
          variant="ghost"
          title="ไม่ต้องเรียนชด"
          onPress={() => {
            animate();
            update(undefined);
          }}
        />
      </View>
      <Segmented
        value={set ? 'set' : 'pending'}
        onChange={(v) => {
          animate();
          if (v === 'pending') update({ ...mk, date: undefined });
          else update({ ...mk, date: ymd(addDays(startOfDay(appNow()), 1)) });
        }}
        options={[
          { key: 'pending', label: 'ยังไม่ระบุ', icon: 'help-circle-outline' },
          { key: 'set', label: 'ระบุวันที่', icon: 'calendar-outline' },
        ]}
      />
      {set ? (
        <>
          <DateField label="เรียนชดวันที่" value={mk.date} onChange={(d) => update({ ...mk, date: d })} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TimeField label="เริ่ม" value={mk.start} onChange={(v) => update({ ...mk, start: v })} />
            <TimeField label="เลิก" value={mk.end} onChange={(v) => update({ ...mk, end: v })} />
          </View>
          <Field
            value={mk.room ?? ''}
            onChangeText={(v) => update({ ...mk, room: v || undefined })}
            placeholder={`ห้อง (ว่าง = ${session.room || subject.room || 'ห้องเดิม'})`}
          />
          {bad && <T size={12} color={t.danger}>เวลาเลิกต้องหลังเวลาเริ่ม</T>}
          {clashes.length > 0 && (
            <T size={12} color={t.warning}>
              ⚠️ เวลาชนกับ {clashes.map((c) => subjectLabel(c.subject)).join(', ')}
            </T>
          )}
          <T sub size={12}>แอปจะเตือนก่อนเรียนชดเหมือนคาบปกติ และขึ้นในตารางวันนั้น</T>
        </>
      ) : (
        <T sub size={13}>ยังไม่รู้วันก็ไม่เป็นไร แอปจะเตือนให้ระบุวันทุกวันจนกว่าจะระบุ</T>
      )}
    </Card>
  );
}
