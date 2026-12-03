import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, T, type IconName } from '@/src/components/ui';
import { ensurePermission, requestExactAlarm } from '@/src/services/notifications';
import { useApp } from '@/src/store';

const FEATURES: { icon: IconName; title: string; desc: string }[] = [
  { icon: 'camera', title: 'ถ่ายรูปตารางเรียน', desc: 'อ่านวิชา วัน เวลา ให้อัตโนมัติ หรือกรอกเองก็ได้' },
  { icon: 'notifications', title: 'เตือนก่อนเข้าเรียน', desc: 'บอกห้อง เวลา อาจารย์ ไม่พลาดทุกคาบ' },
  { icon: 'sparkles', title: 'รู้วันหยุดนักขัตฤกษ์', desc: 'แจ้งล่วงหน้า และงดเตือนคาบเรียนวันหยุด' },
  { icon: 'alarm', title: 'นาฬิกาปลุกอัจฉริยะ', desc: 'ปลุกก่อนคาบแรกของวันอัตโนมัติ + โหมดแก้โจทย์' },
  { icon: 'document-text', title: 'โน้ต งาน และวันสอบ', desc: 'เช็กลิสต์ นับถอยหลัง เตือนก่อนส่งงาน' },
  { icon: 'timer', title: 'โหมดโฟกัส Pomodoro', desc: 'จับเวลาอ่านหนังสือ พร้อมสถิติรายวิชา' },
];

export default function Welcome() {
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
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18 }}>
        <View style={{ alignItems: 'center', gap: 8, marginTop: 12 }}>
          <View style={styles.logo}>
            <Ionicons name="school" size={44} color="#5B5BD6" />
          </View>
          <T size={28} weight="800" color="#fff">StudyBuddy</T>
          <T size={16} color="#ffffffcc">เพื่อนเรียนที่ไม่เคยลืม 📚</T>
        </View>
        {FEATURES.map((f) => (
          <View key={f.title} style={styles.feature}>
            <View style={styles.featureIcon}>
              <Ionicons name={f.icon} size={22} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <T weight="800" color="#fff">{f.title}</T>
              <T size={13} color="#ffffffbb">{f.desc}</T>
            </View>
          </View>
        ))}
        <View style={{ gap: 10, marginTop: 8 }}>
          <Button icon="camera-outline" title="เริ่มจากรูปตารางเรียน" variant="soft" onPress={() => finish('import')} />
          <Button icon="create-outline" title="กรอกวิชาเอง" variant="soft" onPress={() => finish('manual')} />
          <Pressable onPress={() => finish('home')} style={{ alignItems: 'center', padding: 12 }}>
            <T weight="700" color="#fff">ไว้ทีหลัง</T>
          </Pressable>
        </View>
        <T size={12} color="#ffffff99" style={{ textAlign: 'center' }}>
          แอปจะขออนุญาตส่งการแจ้งเตือน เพื่อเตือนคาบเรียนและปลุก
        </T>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#5B5BD6' },
  logo: { width: 84, height: 84, borderRadius: 26, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  feature: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  featureIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#ffffff2a', alignItems: 'center', justifyContent: 'center' },
});
