import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { Card, Divider, ListRow, Screen, SectionTitle, T, ToggleRow } from '@/src/components/ui';
import { checkForAppUpdate, currentUpdateLabel, otaEnabled } from '@/src/services/otaUpdate';
import { BUILTIN_SOUNDS } from '@/src/data/sounds';
import { exportBackup, importBackup } from '@/src/services/backup';
import { useApp } from '@/src/store';
import { ACCENTS, useTheme } from '@/src/theme';
import { getAppTimeZone, offsetLabel, ZONES } from '@/src/utils/clock';

/** แท็บ "ตั้งค่า": รวมการตั้งค่าและเครื่องมือทั้งหมดไว้ที่เดียว */
export default function SettingsHub() {
  const t = useTheme();
  const { settings, customSounds, clearAll, updateSettings } = useApp();

  const themeLabel =
    (settings.themeMode === 'system' ? 'ตามเครื่อง' : settings.themeMode === 'light' ? 'สว่าง' : 'มืด') +
    ' • ' +
    (settings.accent === 'custom' ? 'สีของฉัน' : (ACCENTS.find((a) => a.key === settings.accent)?.name ?? ''));
  const soundLabel = settings.alarmSound.startsWith('custom:')
    ? (customSounds.find((s) => `custom:${s.id}` === settings.alarmSound)?.name ?? 'เสียงของฉัน')
    : (BUILTIN_SOUNDS.find((s) => s.id === settings.alarmSound)?.name ?? 'คลาสสิก');
  const tz = getAppTimeZone();
  const tzLabel = tz ? `${ZONES.find((z) => z.id === tz)?.name ?? tz} (${offsetLabel(tz)})` : 'ตามเครื่อง';

  return (
    <Screen>
      <SectionTitle title="ทั่วไป" />
      <Card style={{ gap: 0 }}>
        <ListRow icon="color-palette-outline" label="ธีม & สี" value={themeLabel} onPress={() => router.push('/theme')} />
        <Divider />
        <ListRow icon="musical-notes-outline" label="เสียงปลุก" value={soundLabel} color={t.warning} onPress={() => router.push('/sounds')} />
        <Divider />
        <ListRow icon="globe-outline" label="เขตเวลา" value={tzLabel} color="#0090FF" onPress={() => router.push('/timezone')} />
        <Divider />
        <ToggleRow
          icon="time-outline"
          label="แสดงเวลาแบบ AM / PM"
          hint={settings.use12h ? 'เช่น 9:30 AM, 1:00 PM' : 'ตอนนี้แสดงแบบ 24 ชม. เช่น 09:30, 13:00'}
          value={!!settings.use12h}
          onChange={(v) => updateSettings({ use12h: v })}
        />
        <Divider />
        <ListRow icon="notifications-outline" label="การแจ้งเตือน & ภาคเรียน" color={t.success} onPress={() => router.push('/settings')} />
      </Card>

      <SectionTitle title="เครื่องมือ" />
      <Card style={{ gap: 0 }}>
        <ListRow icon="timer-outline" label="โหมดโฟกัส (Pomodoro)" color={t.warning} onPress={() => router.push('/focus')} />
        <Divider />
        <ListRow icon="bar-chart-outline" label="สถิติการเรียน" color={t.primary} onPress={() => router.push('/stats')} />
        <Divider />
        <ListRow icon="sparkles-outline" label="วันหยุดนักขัตฤกษ์ & วันหยุดของฉัน" color={t.holiday} onPress={() => router.push('/holidays')} />
        <Divider />
        <ListRow icon="pencil-outline" label="ตั้งชื่อวิชา" onPress={() => router.push('/rename-subjects')} />
      </Card>

      <SectionTitle title="ตารางเรียน" />
      <Card style={{ gap: 0 }}>
        <ListRow icon="camera-outline" label="นำเข้าตารางจากรูป / ข้อความ" onPress={() => router.push('/import')} />
        <Divider />
        <ListRow icon="qr-code-outline" label="แชร์ตารางให้เพื่อน (QR)" onPress={() => router.push('/share-timetable')} />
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
        <ListRow
          icon="trash-outline"
          label="ลบข้อมูลทั้งหมด"
          color={t.danger}
          onPress={() =>
            Alert.alert('ลบข้อมูลทั้งหมด?', 'วิชา โน้ต งาน กิจกรรม และนาฬิกาปลุกจะหายทั้งหมด (สำรองข้อมูลก่อนได้)', [
              { text: 'ยกเลิก', style: 'cancel' },
              { text: 'ลบทั้งหมด', style: 'destructive', onPress: clearAll },
            ])
          }
        />
      </Card>

      {otaEnabled() && (
        <>
          <SectionTitle title="อัปเดตแอป" />
          <Card style={{ gap: 0 }}>
            <ListRow
              icon="refresh-outline"
              label="ตรวจหาอัปเดต"
              value={`ใช้อยู่: ${currentUpdateLabel()}`}
              color={t.primary}
              onPress={async () => {
                const r = await checkForAppUpdate({ manual: true });
                if (r === 'latest') Alert.alert('เป็นเวอร์ชันล่าสุดแล้ว ✅');
                if (r === 'error') Alert.alert('ตรวจไม่สำเร็จ', 'เช็กอินเทอร์เน็ตแล้วลองใหม่');
              }}
            />
          </Card>
        </>
      )}

      <View style={{ alignItems: 'center', marginTop: 8 }}>
        <T sub size={12}>
          StudyBuddy เพื่อนเรียน v{Constants.expoConfig?.version ?? '1.0.0'} • ข้อมูลทั้งหมดเก็บไว้ในเครื่องของคุณ
        </T>
      </View>
    </Screen>
  );
}
