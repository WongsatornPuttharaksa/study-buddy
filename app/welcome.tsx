import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { T, type IconName } from '@/src/components/ui';
import { ensurePermission, requestExactAlarm } from '@/src/services/notifications';
import { useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';

const FEATURES: { icon: IconName; title: string; desc: string }[] = [
  { icon: 'camera', title: 'ถ่ายรูปตารางเรียน', desc: 'อ่านวิชา วัน เวลา ให้อัตโนมัติ หรือกรอกเองก็ได้' },
  { icon: 'notifications', title: 'เตือนก่อนเข้าเรียน', desc: 'บอกห้อง เวลา อาจารย์ ไม่พลาดทุกคาบ' },
  { icon: 'sparkles', title: 'รู้วันหยุดนักขัตฤกษ์', desc: 'แจ้งล่วงหน้า และงดเตือนคาบเรียนวันหยุด' },
  { icon: 'alarm', title: 'นาฬิกาปลุกอัจฉริยะ', desc: 'ปลุกก่อนคาบแรกของวันอัตโนมัติ + โหมดแก้โจทย์' },
  { icon: 'document-text', title: 'โน้ต งาน และวันสอบ', desc: 'เช็กลิสต์ นับถอยหลัง เตือนก่อนส่งงาน' },
  { icon: 'timer', title: 'โหมดโฟกัส Pomodoro', desc: 'จับเวลาอ่านหนังสือ พร้อมสถิติรายวิชา' },
];

function BigButton({ icon, title, onPress, filled }: { icon: IconName; title: string; onPress: () => void; filled?: boolean }) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.big,
        { backgroundColor: filled ? t.onPrimary : tint(t.onPrimary, 0.16), opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Ionicons name={icon} size={20} color={filled ? t.primary : t.onPrimary} />
      <T weight="800" color={filled ? t.primary : t.onPrimary}>{title}</T>
    </Pressable>
  );
}

export default function Welcome() {
  const t = useTheme();
  const updateSettings = useApp((s) => s.updateSettings);

  const finish = async (next: 'import' | 'manual' | 'home') => {
    await ensurePermission();
    await requestExactAlarm();
    updateSettings({ onboarded: true });
    router.back();
    if (next === 'import') router.push('/import');
    if (next === 'manual') router.push({ pathname: '/subject/[id]', params: { id: 'new' } });
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: t.primary }]}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18 }}>
        <View style={{ alignItems: 'center', gap: 8, marginTop: 12 }}>
          <View style={[styles.logo, { backgroundColor: t.onPrimary }]}>
            <Ionicons name="school" size={44} color={t.primary} />
          </View>
          <T size={28} weight="800" color={t.onPrimary}>StudyBuddy</T>
          <T size={16} color={tint(t.onPrimary, 0.8)}>เพื่อนเรียนที่ไม่เคยลืม 📚</T>
        </View>
        {FEATURES.map((f) => (
          <View key={f.title} style={styles.feature}>
            <View style={[styles.featureIcon, { backgroundColor: tint(t.onPrimary, 0.16) }]}>
              <Ionicons name={f.icon} size={22} color={t.onPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <T weight="800" color={t.onPrimary}>{f.title}</T>
              <T size={13} color={tint(t.onPrimary, 0.72)}>{f.desc}</T>
            </View>
          </View>
        ))}
        <View style={{ gap: 10, marginTop: 8 }}>
          <BigButton filled icon="camera-outline" title="เริ่มจากรูปตารางเรียน" onPress={() => finish('import')} />
          <BigButton icon="create-outline" title="กรอกวิชาเอง" onPress={() => finish('manual')} />
          <Pressable onPress={() => finish('home')} style={{ alignItems: 'center', padding: 12 }}>
            <T weight="700" color={t.onPrimary}>ไว้ทีหลัง</T>
          </Pressable>
        </View>
        <T size={12} color={tint(t.onPrimary, 0.6)} style={{ textAlign: 'center' }}>
          แอปจะขออนุญาตส่งการแจ้งเตือน เพื่อเตือนคาบเรียนและปลุก
        </T>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  logo: { width: 84, height: 84, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  big: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, borderRadius: 18 },
  feature: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  featureIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
