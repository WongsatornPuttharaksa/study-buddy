import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Badge, Card, T } from '@/src/components/ui';
import { useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import { appNow } from '@/src/utils/clock';
import { pendingMakeups, upcomingMakeups, type MakeupEntry } from '@/src/utils/schedule';
import { subjectLabel } from '@/src/utils/subject';
import { DAY_NAMES_TH, formatThaiDate, hm, parseYMD, relativeFromNow, atTime } from '@/src/utils/time';

const open = (p: MakeupEntry) =>
  router.push({ pathname: '/class-cancel', params: { sessionId: p.session.id, date: p.exception.date } });

/** เตือนเรียนชดที่ยังไม่ระบุวัน + รายการเรียนชดที่กำหนดวันแล้ว */
export function MakeupBanner() {
  const t = useTheme();
  const state = useApp();
  const pending = pendingMakeups(state);
  const upcoming = upcomingMakeups(state).slice(0, 3);
  if (!pending.length && !upcoming.length) return null;
  return (
    <>
      {pending.length > 0 && (
        <Card style={{ backgroundColor: tint(t.warning, 0.12), borderColor: tint(t.warning, 0.4), gap: 4 }}>
          <T weight="800" color={t.warning}>📝 มีเรียนชดที่ยังไม่ระบุวัน ({pending.length})</T>
          {pending.map((p) => {
            const d = parseYMD(p.exception.date);
            return (
              <Pressable key={p.session.id + p.exception.date} onPress={() => open(p)} style={{ paddingVertical: 6 }}>
                <T weight="700" numberOfLines={1}>{subjectLabel(p.subject)}</T>
                <T sub size={12}>
                  ยกคลาสวัน{DAY_NAMES_TH[d.getDay()]}ที่ {formatThaiDate(d)} • แตะเพื่อระบุวัน
                </T>
              </Pressable>
            );
          })}
        </Card>
      )}
      {upcoming.map((p) => {
        const mk = p.exception.makeup!;
        const d = parseYMD(mk.date!);
        return (
          <Card key={p.session.id + p.exception.date} accent={p.subject.color} onPress={() => open(p)}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <T weight="700" style={{ flex: 1 }} numberOfLines={1}>{subjectLabel(p.subject)}</T>
              <Badge label="เรียนชด" color={t.warning} />
            </View>
            <T sub size={13}>
              วัน{DAY_NAMES_TH[d.getDay()]}ที่ {formatThaiDate(d)} • {hm(mk.start)}–{hm(mk.end)}
              {mk.room || p.session.room || p.subject.room ? ` • ห้อง ${mk.room || p.session.room || p.subject.room}` : ''}
            </T>
            <T size={12} color={t.primary}>{relativeFromNow(atTime(d, mk.start), appNow())}</T>
          </Card>
        );
      })}
    </>
  );
}
