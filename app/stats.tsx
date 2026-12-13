import { appNow } from '@/src/utils/clock';
import { View } from 'react-native';

import { Card, ProgressBar, Screen, T } from '@/src/components/ui';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { addDays, DAY_SHORT_TH, startOfDay, ymd } from '@/src/utils/time';

export default function StatsScreen() {
  const t = useTheme();
  const { focusLogs, subjects, tasks } = useApp();

  // สถิติโฟกัส 7 วันล่าสุด
  const days = Array.from({ length: 7 }, (_, i) => addDays(startOfDay(appNow()), i - 6));
  const perDay = days.map((d) => focusLogs.filter((f) => f.date === ymd(d)).reduce((s, f) => s + f.minutes, 0));
  const maxDay = Math.max(30, ...perDay);
  const weekTotal = perDay.reduce((a, b) => a + b, 0);
  const weekKeys = new Set(days.map(ymd));
  const bySubject = subjects
    .map((s) => ({
      s,
      min: focusLogs.filter((f) => f.subjectId === s.id && weekKeys.has(f.date)).reduce((a, f) => a + f.minutes, 0),
    }))
    .filter((x) => x.min > 0)
    .sort((a, b) => b.min - a.min)
    .slice(0, 5);
  const doneTasks = tasks.filter((x) => x.done).length;

  return (
    <Screen>
      <Card>
        <T weight="800" size={16}>📊 สถิติการเรียน 7 วัน</T>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 110, marginTop: 8 }}>
          {perDay.map((m, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <T size={10} sub>{m || ''}</T>
              <View style={{ width: '70%', height: Math.max(4, (m / maxDay) * 70), backgroundColor: i === 6 ? t.primary : t.primarySoft, borderRadius: 6 }} />
              <T size={11} sub>{DAY_SHORT_TH[days[i].getDay()]}</T>
            </View>
          ))}
        </View>
        <T sub size={13}>
          โฟกัสรวม {weekTotal} นาที • ทำงานเสร็จแล้ว {doneTasks} รายการ
        </T>
        {bySubject.map(({ s, min }) => (
          <View key={s.id} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T size={13} weight="600">{s.name}</T>
              <T size={13} sub>{min} นาที</T>
            </View>
            <ProgressBar value={min / Math.max(1, bySubject[0].min)} color={s.color} />
          </View>
        ))}
      </Card>

    </Screen>
  );
}
