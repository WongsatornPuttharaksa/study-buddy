import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Platform, View } from 'react-native';

import { DateField, TimeField } from '@/src/components/pickers';
import { Button, Card, Chip, Divider, Field, Screen, SectionTitle, T, ToggleRow } from '@/src/components/ui';
import {
  ensurePermission,
  exactAlarmStatus,
  requestExactAlarm,
  rescheduleAll,
  sendTestNotification,
} from '@/src/services/notifications';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';

const REMIND_OPTIONS = [0, 5, 10, 15, 30, 60];

export default function SettingsScreen() {
  const t = useTheme();
  const { settings, updateSettings } = useApp();
  const [perm, setPerm] = useState<boolean | null>(null);
  const [exact, setExact] = useState<string>('granted');
  const [scheduled, setScheduled] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    const p = await Notifications.getPermissionsAsync();
    setPerm(p.granted);
    setExact(await exactAlarmStatus());
    setScheduled((await Notifications.getAllScheduledNotificationsAsync()).length);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  return (
    <Screen>
      <Card>
        <T weight="700">สถานะการแจ้งเตือน</T>
        <T sub size={13}>
          {perm === null ? 'กำลังตรวจสอบ...' : perm ? '✅ อนุญาตแล้ว' : '❌ ยังไม่ได้อนุญาต'}
          {Platform.OS === 'android' ? ` • ปลุกตรงเวลา: ${exact === 'granted' ? '✅' : '⚠️ ยังไม่อนุญาต'}` : ''}
          {scheduled !== null ? ` • ตั้งล่วงหน้าไว้ ${scheduled} รายการ` : ''}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {!perm && (
            <Button
              small
              title="ขอสิทธิ์แจ้งเตือน"
              onPress={async () => {
                const ok = await ensurePermission();
                if (!ok) Linking.openSettings();
                refresh();
              }}
            />
          )}
          {Platform.OS === 'android' && exact !== 'granted' && (
            <Button small title="อนุญาตปลุกตรงเวลา" onPress={() => requestExactAlarm().then(refresh)} />
          )}
          <Button small variant="soft" title="ทดสอบแจ้งเตือน" onPress={() => sendTestNotification()} />
          <Button
            small
            variant="soft"
            title="ซิงก์การแจ้งเตือนใหม่"
            onPress={async () => {
              const n = await rescheduleAll(useApp.getState());
              setScheduled(n);
              Alert.alert('ซิงก์เรียบร้อย', `ตั้งการแจ้งเตือนล่วงหน้า ${n} รายการ`);
            }}
          />
        </View>
      </Card>

      <SectionTitle title="📚 แจ้งเตือนคาบเรียน" />
      <Card>
        <T size={13} sub weight="600">เตือนก่อนเรียน</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {REMIND_OPTIONS.map((m) => (
            <Chip
              key={m}
              label={m === 0 ? 'ไม่เตือน' : `${m} นาที`}
              active={settings.classReminderMin === m}
              onPress={() => updateSettings({ classReminderMin: m })}
            />
          ))}
        </View>
        <ToggleRow
          icon="alarm-outline"
          label="เตือนคาบเรียนแบบนาฬิกาปลุก"
          hint="เสียงปลุก + หน้าจอปลุก + ปลุกซ้ำจนกว่าจะกดปิด"
          value={settings.classAlarmStyle}
          onChange={(v) => updateSettings({ classAlarmStyle: v })}
        />
        <ToggleRow label="เตือนอีกครั้งตอนเริ่มคาบ" value={settings.remindAtStart} onChange={(v) => updateSettings({ remindAtStart: v })} />
        <ToggleRow
          icon="repeat-outline"
          label="เตือนเรียนชดที่ยังไม่ระบุวัน"
          hint="เตือนทุกวันจนกว่าจะระบุวันเรียนชด"
          value={settings.makeupRemind}
          onChange={(v) => updateSettings({ makeupRemind: v })}
        />
        {settings.makeupRemind && (
          <TimeField label="เวลาเตือน" value={settings.makeupRemindTime} onChange={(v) => updateSettings({ makeupRemindTime: v })} />
        )}
        <ToggleRow
          label="ไม่เตือนคาบเรียนในวันหยุด"
          hint="วันหยุดราชการ + วันหยุดที่เพิ่มเอง"
          value={settings.skipClassOnHoliday}
          onChange={(v) => updateSettings({ skipClassOnHoliday: v })}
        />
        <Divider />
        <ToggleRow
          label="สรุปตารางพรุ่งนี้ทุกคืน"
          hint="บอกว่าพรุ่งนี้มีกี่คาบ เริ่มกี่โมง และงานที่ครบกำหนด"
          value={settings.dailySummary}
          onChange={(v) => updateSettings({ dailySummary: v })}
        />
        {settings.dailySummary && (
          <TimeField label="เวลาสรุป" value={settings.dailySummaryTime} onChange={(v) => updateSettings({ dailySummaryTime: v })} />
        )}
      </Card>

      <SectionTitle title="🗓️ ภาคเรียน" />
      <Card>
        <T sub size={13}>แจ้งเตือนคาบเรียนเฉพาะในช่วงเปิดภาคเรียน (ไม่ใส่ = ตลอด)</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <DateField label="เปิดภาค" value={settings.semesterStart} onChange={(v) => updateSettings({ semesterStart: v })} placeholder="ไม่กำหนด" />
          <DateField label="ปิดภาค" value={settings.semesterEnd} onChange={(v) => updateSettings({ semesterEnd: v })} placeholder="ไม่กำหนด" />
        </View>
        {(settings.semesterStart || settings.semesterEnd) && (
          <Button small variant="ghost" title="ล้างช่วงภาคเรียน" onPress={() => updateSettings({ semesterStart: undefined, semesterEnd: undefined })} />
        )}
      </Card>

      <SectionTitle title="🎉 วันหยุด" />
      <Card>
        <ToggleRow label="แจ้งเตือนก่อนวันหยุด" hint="แจ้งตอนเย็นของวันก่อนหน้า" value={settings.holidayNotify} onChange={(v) => updateSettings({ holidayNotify: v })} />
        {settings.holidayNotify && (
          <TimeField label="เวลาแจ้ง" value={settings.holidayNotifyTime} onChange={(v) => updateSettings({ holidayNotifyTime: v })} />
        )}
      </Card>

      <SectionTitle title="📷 อ่านตารางจากรูป (OCR)" />
      <Card>
        <T sub size={13}>
          แอปใช้ OCR.space ซึ่งอ่านภาษาไทยได้ คีย์สาธิตใช้ได้แต่จำกัดจำนวนครั้ง สมัครคีย์ส่วนตัวได้ฟรี แล้วนำมาใส่ที่นี่
        </T>
        <Field
          value={settings.ocrApiKey ?? ''}
          onChangeText={(v) => updateSettings({ ocrApiKey: v.trim() || undefined })}
          placeholder="OCR API key (ไม่บังคับ)"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
        />
        <Button small variant="ghost" title="สมัครคีย์ฟรีที่ ocr.space" onPress={() => Linking.openURL('https://ocr.space/ocrapi/freekey')} />
      </Card>

      <SectionTitle title="อื่น ๆ" />
      <Card>
        <ToggleRow label="การสั่นตอบสนอง (Haptics)" value={settings.haptics} onChange={(v) => updateSettings({ haptics: v })} />
      </Card>

      <T sub size={11} style={{ textAlign: 'center', color: t.sub }}>
        เคล็ดลับ: Android บางยี่ห้อ (Xiaomi, OPPO, vivo ฯลฯ) ควรปิด “ประหยัดแบตเตอรี่” ให้แอปนี้ เพื่อให้แจ้งเตือนตรงเวลา
      </T>
    </Screen>
  );
}

