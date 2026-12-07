import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { Card, Divider, ListRow, ProgressBar, Screen, SectionTitle, T } from '@/src/components/ui';
import { exportBackup, importBackup } from '@/src/services/backup';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { addDays, DAY_SHORT_TH, startOfDay, ymd } from '@/src/utils/time';

export default function MoreScreen() {
  const t = useTheme();
  const { focusLogs, subjects, tasks } = useApp();

  // สถิติโฟกัส 7 วันล่าสุด
  const days = Array.from({ length: 7 }, (_, i) => addDays(startOfDay(new Date()), i - 6));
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

      <SectionTitle title="เครื่องมือ" />
      <Card style={{ gap: 0 }}>
        <ListRow icon="timer-outline" label="โหมดโฟกัส (Pomodoro)" onPress={() => router.push('/focus')} color={t.warning} />
        <Divider />
        <ListRow icon="sparkles-outline" label="วันหยุดนักขัตฤกษ์ & วันหยุดของฉัน" onPress={() => router.push('/holidays')} color={t.holiday} />
        <Divider />
        <ListRow icon="camera-outline" label="นำเข้าตารางเรียนจากรูป" onPress={() => router.push('/import')} />
        <Divider />
        <ListRow icon="qr-code-outline" label="แชร์ตารางเรียนให้เพื่อน (QR)" onPress={() => router.push('/share-timetable')} />
        <Divider />
        <ListRow icon="scan-outline" label="สแกนตารางจากเพื่อน" onPress={() => router.push('/scan')} />
      </Card>

      <SectionTitle title="ข้อมูล" />
      <Card style={{ gap: 0 }}>
        <ListRow
          icon="cloud-upload-outline"
          label="สำรองข้อมูล (ส่งออกไฟล์)"
          color={t.success}
          onPress={() => exportBackup().catch((e) => Alert.alert('สำรองข้อมูลไม่สำเร็จ', String(e?.message ?? e)))}
        />
        <Divider />
        <ListRow
          icon="cloud-download-outline"
          label="กู้คืนข้อมูลจากไฟล์"
          color={t.success}
          onPress={() =>
            Alert.alert('กู้คืนข้อมูล?', 'ข้อมูลปัจจุบันทั้งหมดจะถูกแทนที่ด้วยข้อมูลจากไฟล์', [
              { text: 'ยกเลิก', style: 'cancel' },
              {
                text: 'เลือกไฟล์',
                onPress: () =>
                  importBackup()
                    .then((ok) => ok && Alert.alert('กู้คืนข้อมูลเรียบร้อย ✅'))
                    .catch((e) => Alert.alert('กู้คืนไม่สำเร็จ', String(e?.message ?? e))),
              },
            ])
          }
        />
        <Divider />
        <ListRow icon="color-palette-outline" label="ธีม & สี (สว่าง / มืด / ขาวดำ)" onPress={() => router.push('/settings')} color={t.primary} />
        <Divider />
        <ListRow icon="settings-outline" label="ตั้งค่า" onPress={() => router.push('/settings')} color={t.sub} />
      </Card>

      <T sub size={12} style={{ textAlign: 'center', marginTop: 8 }}>
        StudyBuddy เพื่อนเรียน v{Constants.expoConfig?.version ?? '1.0.0'} • ข้อมูลทั้งหมดเก็บไว้ในเครื่องของคุณ
      </T>
    </Screen>
  );
}
