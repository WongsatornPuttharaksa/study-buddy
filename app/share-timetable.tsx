import { hm } from '@/src/utils/time';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { buildQR, QRCode } from '@/src/components/QRCode';
import { Button, Card, Screen, T, ToggleRow } from '@/src/components/ui';
import { encodeTimetable } from '@/src/services/timetableShare';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { subjectLabel } from '@/src/utils/subject';
import { DAY_COLORS, DAY_SHORT_TH, WEEK_ORDER } from '@/src/utils/time';

export default function ShareTimetable() {
  const t = useTheme();
  const { subjects, sessions } = useApp();
  const [withTeacher, setWithTeacher] = useState(true);
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<ComponentRef<typeof View>>(null);

  const code = useMemo(() => encodeTimetable(subjects, sessions, withTeacher), [subjects, sessions, withTeacher]);
  const qrOk = useMemo(() => buildQR(code) !== null, [code]);
  const map = new Map(subjects.map((s) => [s.id, s]));
  const days = WEEK_ORDER.filter((d) => sessions.some((s) => s.day === d));

  if (!sessions.length) {
    return (
      <Screen>
        <T>ยังไม่มีตารางเรียนให้แชร์</T>
      </Screen>
    );
  }

  const shareImage = async () => {
    try {
      setBusy(true);
      const uri = await captureRef(cardRef, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'แชร์ตารางเรียน' });
    } catch (e) {
      Alert.alert('แชร์รูปไม่สำเร็จ', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const shareCode = () =>
    Share.share({
      message: `📚 ตารางเรียนจาก StudyBuddy\nคัดลอกข้อความนี้ทั้งหมด แล้ววางในแอป: ตาราง → 📷 → วางข้อความ\n\n${code}`,
    });

  return (
    <Screen>
      {/* การ์ดที่จะถูกบันทึกเป็นรูป: ใช้สีคงที่ให้อ่านง่ายทั้งโหมดสว่าง/มืด */}
      <View ref={cardRef} collapsable={false} style={styles.sheet}>
        <Text style={styles.title}>📚 ตารางเรียนของฉัน</Text>
        {days.map((d) => (
          <View key={d} style={styles.dayRow}>
            <View style={[styles.dayTag, { backgroundColor: DAY_COLORS[d] }]}>
              <Text style={styles.dayTagText}>{DAY_SHORT_TH[d]}</Text>
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              {sessions
                .filter((s) => s.day === d)
                .sort((a, b) => a.start.localeCompare(b.start))
                .map((s) => {
                  const subj = map.get(s.subjectId);
                  if (!subj) return null;
                  const room = s.room || subj.room;
                  return (
                    <Text key={s.id} style={styles.line} numberOfLines={1}>
                      <Text style={{ fontWeight: '700' }}>{hm(s.start)}–{hm(s.end)}</Text> {subjectLabel(subj)}
                      {room ? <Text style={{ color: '#6E7080' }}> • {room}</Text> : null}
                    </Text>
                  );
                })}
            </View>
          </View>
        ))}
        {qrOk && (
          <View style={styles.qrBox}>
            <QRCode value={code} size={220} />
            <Text style={styles.qrHint}>สแกนในแอป StudyBuddy เพื่อนำเข้าตารางนี้</Text>
          </View>
        )}
      </View>

      {!qrOk && (
        <Card>
          <T weight="700" color={t.warning}>ตารางยาวเกินกว่าจะใส่ใน QR</T>
          <T sub size={13}>ลองปิด “รวมชื่ออาจารย์” หรือใช้ปุ่ม “แชร์เป็นข้อความ” แทน</T>
        </Card>
      )}

      <Card>
        <ToggleRow label="รวมชื่ออาจารย์" hint="ปิดเพื่อให้ QR สแกนง่ายขึ้น" value={withTeacher} onChange={setWithTeacher} />
      </Card>

      <Button icon="image-outline" title="แชร์เป็นรูป (มี QR)" onPress={shareImage} loading={busy} />
      <Button variant="soft" icon="chatbubble-ellipses-outline" title="แชร์เป็นข้อความ (ส่งทาง LINE ได้)" onPress={shareCode} />
      <Button
        variant="ghost"
        icon="copy-outline"
        title="คัดลอกโค้ด"
        onPress={async () => {
          await Clipboard.setStringAsync(code);
          Alert.alert('คัดลอกแล้ว ✅', 'ส่งให้เพื่อนวางในหน้า นำเข้าตารางเรียน');
        }}
      />
      <T sub size={12} style={{ textAlign: 'center' }}>
        เพื่อนเปิดแอป → แท็บ ตาราง → 📷 → “สแกน QR จากเพื่อน” แล้วสแกนจากจอ หรือเลือกรูปที่ส่งไปจากคลังภาพก็ได้
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 18, gap: 10 },
  title: { fontSize: 20, fontWeight: '800', color: '#15151C', marginBottom: 2 },
  dayRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  dayTag: { width: 34, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  dayTagText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12 },
  line: { fontSize: 13, color: '#15151C' },
  qrBox: { alignItems: 'center', gap: 6, marginTop: 6 },
  qrHint: { fontSize: 12, color: '#6E7080' },
});
