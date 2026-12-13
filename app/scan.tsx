import { hm } from '@/src/utils/time';
import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Badge, Button, Card, Field, haptic, Screen, SectionTitle, T } from '@/src/components/ui';
import { decodeTimetable, type SharedSubject } from '@/src/services/timetableShare';
import { useApp } from '@/src/store';
import { DAY_SHORT_TH } from '@/src/utils/time';

export default function ScanScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const importTimetable = useApp((s) => s.importTimetable);
  const [perm, requestPerm] = useCameraPermissions();
  const [scanning, setScanning] = useState(false);
  const [text, setText] = useState('');
  const [items, setItems] = useState<SharedSubject[] | null>(null);
  const locked = useRef(false);

  const tryDecode = (raw: string) => {
    try {
      const decoded = decodeTimetable(raw);
      setItems(decoded);
      setScanning(false);
      haptic('success');
      return true;
    } catch (e) {
      Alert.alert('อ่านโค้ดไม่ได้', e instanceof Error ? e.message : String(e));
      return false;
    }
  };

  useEffect(() => {
    if (params.code) tryDecode(params.code);
  }, [params.code]);

  const startCamera = async () => {
    if (!perm?.granted) {
      const r = await requestPerm();
      if (!r.granted) {
        Alert.alert('ต้องการสิทธิ์กล้อง', 'อนุญาตการใช้กล้องในการตั้งค่าเครื่อง หรือใช้วิธีเลือกรูป QR จากคลังภาพแทน');
        return;
      }
    }
    locked.current = false;
    setItems(null);
    setScanning(true);
  };

  const fromImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled || !res.assets[0]) return;
    try {
      const found = await scanFromURLAsync(res.assets[0].uri, ['qr']);
      const hit = found.find((f) => f.data.includes('SB1:'));
      if (!hit) {
        Alert.alert('ไม่พบ QR ตารางเรียนในรูปนี้', 'ลองครอปให้เห็น QR ชัด ๆ หรือให้เพื่อนส่งเป็นข้อความแทน');
        return;
      }
      tryDecode(hit.data);
    } catch (e) {
      Alert.alert('อ่านรูปไม่สำเร็จ', e instanceof Error ? e.message : String(e));
    }
  };

  const save = () => {
    if (!items) return;
    const added = importTimetable(items);
    haptic('success');
    Alert.alert('นำเข้าเรียบร้อย 🎉', added ? `เพิ่ม ${added} คาบเรียน` : 'ตารางนี้มีอยู่ในแอปแล้ว', [
      { text: 'ดูตารางเรียน', onPress: () => router.replace('/timetable') },
    ]);
  };

  return (
    <Screen>
      {scanning ? (
        <View style={styles.camWrap}>
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => {
              if (locked.current || !data.includes('SB1:')) return;
              locked.current = true;
              if (!tryDecode(data)) locked.current = false;
            }}
          />
          <View pointerEvents="none" style={[styles.frame, { borderColor: '#fff' }]} />
          <View style={styles.camHint}>
            <T color="#fff" weight="700">ส่องกล้องไปที่ QR ตารางเรียนของเพื่อน</T>
          </View>
        </View>
      ) : (
        !items && (
          <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
            <T size={40}>📷</T>
            <T weight="800" size={17}>สแกน QR ตารางเรียนจากเพื่อน</T>
            <T sub size={13} style={{ textAlign: 'center' }}>ให้เพื่อนเปิดแอป → ตาราง → แชร์ตารางเรียน แล้วสแกน QR บนจอเพื่อน</T>
          </Card>
        )
      )}

      {!items && (
        <>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button style={{ flex: 1 }} icon="scan-outline" title={scanning ? 'กำลังสแกน...' : 'เปิดกล้องสแกน'} onPress={startCamera} disabled={scanning} />
            <Button style={{ flex: 1 }} variant="soft" icon="images-outline" title="เลือกรูป QR" onPress={fromImage} />
          </View>
          {scanning && <Button variant="ghost" title="ปิดกล้อง" onPress={() => setScanning(false)} />}

          <SectionTitle title="หรือวางโค้ดที่เพื่อนส่งมา" />
          <Field value={text} onChangeText={setText} multiline placeholder="วางข้อความที่ขึ้นต้นด้วย SB1:..." />
          <Button variant="soft" icon="clipboard-outline" title="อ่านโค้ด" onPress={() => tryDecode(text)} disabled={!text.trim()} />
        </>
      )}

      {items && (
        <>
          <SectionTitle title={`พบ ${items.length} วิชา`} />
          {items.map((it, i) => (
            <Card key={i} accent={it.subject.color}>
              <T weight="700">{it.subject.name}</T>
              <T sub size={13}>
                {[it.subject.code, it.subject.room && `ห้อง ${it.subject.room}`, it.subject.teacher].filter(Boolean).join(' • ')}
              </T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {it.sessions.map((s, si) => (
                  <Badge key={si} label={`${DAY_SHORT_TH[s.day]} ${hm(s.start)}–${hm(s.end)}`} color={it.subject.color} />
                ))}
              </View>
            </Card>
          ))}
          <T sub size={12}>วิชาที่มีอยู่แล้ว (รหัสหรือชื่อเดียวกัน) จะไม่ถูกเพิ่มซ้ำ</T>
          <Button icon="download-outline" title={`นำเข้า ${items.length} วิชา`} onPress={save} />
          <Button variant="ghost" title="สแกนใหม่" onPress={() => setItems(null)} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  camWrap: { height: 360, borderRadius: 24, overflow: 'hidden', backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  frame: { width: 230, height: 230, borderWidth: 3, borderRadius: 24 },
  camHint: { position: 'absolute', bottom: 14, backgroundColor: '#0008', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99 },
});
