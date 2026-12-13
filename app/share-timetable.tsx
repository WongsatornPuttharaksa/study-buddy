import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Alert, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { buildQR, QRCode } from '@/src/components/QRCode';
import { Button, Card, Screen, Segmented, T, ToggleRow } from '@/src/components/ui';
import { encodeTimetable } from '@/src/services/timetableShare';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { subjectLabel } from '@/src/utils/subject';
import { DAY_NAMES_TH, hm, WEEK_ORDER } from '@/src/utils/time';

type Mode = 'qr' | 'text';

export default function ShareTimetable() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { subjects, sessions } = useApp();
  const [mode, setMode] = useState<Mode>('qr');
  const [withTeacher, setWithTeacher] = useState(true);
  const [busy, setBusy] = useState(false);
  const qrRef = useRef<ComponentRef<typeof View>>(null);

  const code = useMemo(() => encodeTimetable(subjects, sessions, withTeacher), [subjects, sessions, withTeacher]);
  const qrOk = useMemo(() => buildQR(code) !== null, [code]);
  const qrSize = Math.min(width - 64, 420);

  /** ตารางแบบอ่านง่าย สำหรับโหมดข้อความ */
  const readable = useMemo(() => {
    const map = new Map(subjects.map((s) => [s.id, s]));
    const lines: string[] = ['📚 ตารางเรียนของฉัน'];
    for (const d of WEEK_ORDER) {
      const list = sessions.filter((s) => s.day === d).sort((a, b) => a.start.localeCompare(b.start));
      if (!list.length) continue;
      lines.push('', `วัน${DAY_NAMES_TH[d]}`);
      for (const s of list) {
        const subj = map.get(s.subjectId);
        if (!subj) continue;
        const room = s.room || subj.room;
        const extra = [subj.code && subj.code !== subjectLabel(subj) ? subj.code : '', room && `ห้อง ${room}`, withTeacher ? subj.teacher : '']
          .filter(Boolean)
          .join(' • ');
        lines.push(`  ${hm(s.start)}–${hm(s.end)}  ${subjectLabel(subj)}${extra ? `  (${extra})` : ''}`);
      }
    }
    return lines.join('\n');
  }, [subjects, sessions, withTeacher]);

  if (!sessions.length) {
    return (
      <Screen>
        <T>ยังไม่มีตารางเรียนให้แชร์</T>
      </Screen>
    );
  }

  const shareQrImage = async () => {
    try {
      setBusy(true);
      const uri = await captureRef(qrRef, { format: 'png', quality: 1 });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'แชร์ QR ตารางเรียน' });
    } catch (e) {
      Alert.alert('แชร์รูปไม่สำเร็จ', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const shareText = () =>
    Share.share({
      message: `${readable}\n\n— นำเข้าในแอป StudyBuddy: คัดลอกข้อความนี้ทั้งหมด แล้วไปที่ ตาราง → สแกนจากเพื่อน → วางโค้ด —\n${code}`,
    });

  return (
    <Screen>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { key: 'qr', label: 'QR code', icon: 'qr-code-outline' },
          { key: 'text', label: 'ข้อความ', icon: 'chatbubble-ellipses-outline' },
        ]}
      />

      {mode === 'qr' ? (
        <>
          {qrOk ? (
            <View ref={qrRef} collapsable={false} style={styles.qrSheet}>
              <QRCode value={code} size={qrSize} />
              <Text style={styles.qrHint}>สแกนในแอป StudyBuddy → ตาราง → สแกนจากเพื่อน</Text>
            </View>
          ) : (
            <Card>
              <T weight="700" color={t.warning}>ตารางยาวเกินกว่าจะใส่ใน QR</T>
              <T sub size={13}>ลองปิด “รวมชื่ออาจารย์” หรือแชร์แบบข้อความแทน</T>
            </Card>
          )}
          <Button icon="share-outline" title="แชร์รูป QR" onPress={shareQrImage} loading={busy} disabled={!qrOk} />
          <T sub size={12} style={{ textAlign: 'center' }}>
            ให้เพื่อนสแกนจากจอนี้ หรือส่งรูป QR ไปแล้วให้เพื่อนเลือกรูปจากคลังภาพ ได้ตารางครบทุกวิชา
          </T>
        </>
      ) : (
        <>
          <Card>
            <Text selectable style={{ color: t.text, fontSize: 13, lineHeight: 20 }}>{readable}</Text>
          </Card>
          <Button icon="share-outline" title="แชร์ข้อความ (ส่งทาง LINE ได้)" onPress={shareText} />
          <Button
            variant="soft"
            icon="copy-outline"
            title="คัดลอกตาราง"
            onPress={async () => {
              await Clipboard.setStringAsync(readable);
              Alert.alert('คัดลอกแล้ว ✅');
            }}
          />
          <Button
            variant="ghost"
            icon="code-outline"
            title="คัดลอกโค้ดนำเข้า"
            onPress={async () => {
              await Clipboard.setStringAsync(code);
              Alert.alert('คัดลอกโค้ดแล้ว ✅', 'ให้เพื่อนวางในแอป: ตาราง → สแกนจากเพื่อน → วางโค้ด');
            }}
          />
          <T sub size={12} style={{ textAlign: 'center' }}>
            ข้อความที่แชร์มีโค้ดต่อท้าย เพื่อนคัดลอกไปวางในแอปเพื่อนำเข้าตารางได้เลย
          </T>
        </>
      )}

      <Card>
        <ToggleRow label="รวมชื่ออาจารย์" hint={mode === 'qr' ? 'ปิดเพื่อให้ QR โปร่งขึ้น สแกนง่ายขึ้น' : undefined} value={withTeacher} onChange={setWithTeacher} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  qrSheet: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 16, alignItems: 'center', gap: 10 },
  qrHint: { fontSize: 13, color: '#55576A', textAlign: 'center' },
});
