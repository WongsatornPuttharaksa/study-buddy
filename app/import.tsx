import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Platform, View } from 'react-native';

import { DayPicker, TimeField } from '@/src/components/pickers';
import { Button, Card, Field, haptic, IconButton, Screen, SectionTitle, T } from '@/src/components/ui';
import { recognizeText } from '@/src/services/ocr';
import { looksLikeShareCode } from '@/src/services/timetableShare';
import { parseTimetableText, type ParsedSubject } from '@/src/services/timetableParser';
import { SUBJECT_COLORS, useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { DAY_NAMES_TH } from '@/src/utils/time';

const SAMPLE = `จันทร์ 08:30-10:30 ค21101 คณิตศาสตร์ ห้อง 301
จันทร์ 10:30-12:30 ENG101 English อ.สมศรี
อังคาร 13.00-15.00 ว21101 วิทยาศาสตร์ ห้อง Lab2`;

export default function ImportScreen() {
  const t = useTheme();
  const { settings, importTimetable } = useApp();
  const [image, setImage] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<ParsedSubject[] | null>(null);

  const runParse = (src: string) => {
    if (looksLikeShareCode(src)) {
      router.replace({ pathname: '/scan', params: { code: src } });
      return;
    }
    const parsed = parseTimetableText(src);
    setItems(parsed);
    if (!parsed.length) {
      Alert.alert(
        'ยังหาวิชาไม่เจอ',
        'แก้ไขข้อความให้แต่ละบรรทัดมี "วัน เวลา ชื่อวิชา" เช่น\n\nจันทร์ 09:00-12:00 คณิตศาสตร์\n\nแล้วกด "แยกวิชาอีกครั้ง"',
      );
    } else {
      haptic('success');
    }
  };

  const pick = async (source: 'camera' | 'library') => {
    try {
      let result: ImagePicker.ImagePickerResult;
      if (source === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('ต้องการสิทธิ์กล้อง', 'อนุญาตการใช้กล้องในการตั้งค่าเครื่อง');
          return;
        }
        result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: Platform.OS === 'android' });
      } else {
        result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: Platform.OS === 'android' });
      }
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      setImage(asset.uri);
      setItems(null);
      setLoading(true);
      const ocr = await recognizeText(asset.uri, settings.ocrApiKey, asset.width);
      setText(ocr);
      runParse(ocr);
    } catch (e) {
      Alert.alert('อ่านรูปไม่สำเร็จ', e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  };

  const updateItem = (i: number, patch: Partial<ParsedSubject>) =>
    setItems((list) => list?.map((x, idx) => (idx === i ? { ...x, ...patch } : x)) ?? null);

  const save = () => {
    if (!items?.length) return;
    const added = importTimetable(
      items.map((it, i) => ({
        subject: {
          name: it.name.trim() || it.code || 'วิชาใหม่',
          code: it.code?.trim() || undefined,
          room: it.room?.trim() || undefined,
          teacher: it.teacher?.trim() || undefined,
          color: SUBJECT_COLORS[i % SUBJECT_COLORS.length],
        },
        sessions: it.sessions,
      })),
    );
    haptic('success');
    Alert.alert('นำเข้าเรียบร้อย 🎉', `เพิ่ม ${added} คาบเรียน แอปจะแจ้งเตือนก่อนเรียน ${settings.classReminderMin} นาที`, [
      { text: 'ดูตารางเรียน', onPress: () => router.replace('/timetable') },
    ]);
  };

  return (
    <Screen>
      <Card onPress={() => router.replace('/scan')} style={{ backgroundColor: t.primarySoft, borderColor: t.primarySoft }}>
        <T weight="700" color={t.primary}>🤝 เพื่อนมีตารางเดียวกัน? สแกน QR จากเพื่อนเลย</T>
        <T size={13} sub>เร็วที่สุด ได้ชื่อวิชา ห้อง และเวลาครบ ไม่ต้องพิมพ์เอง</T>
      </Card>
      <Card>
        <T weight="700">1. เลือกรูปตารางเรียน</T>
        <T sub size={13}>ถ่ายให้ตรง สว่าง และเห็นตัวหนังสือชัด แอปจะอ่านวิชา วัน และเวลาเรียนให้อัตโนมัติ (รองรับภาษาไทย/อังกฤษ)</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button style={{ flex: 1 }} icon="camera-outline" title="ถ่ายรูป" onPress={() => pick('camera')} disabled={loading} />
          <Button style={{ flex: 1 }} variant="soft" icon="images-outline" title="เลือกจากคลัง" onPress={() => pick('library')} disabled={loading} />
        </View>
        {image && <Image source={{ uri: image }} style={{ width: '100%', height: 200, borderRadius: 12 }} resizeMode="contain" />}
        {loading && <Button title="กำลังอ่านตัวหนังสือ..." loading onPress={() => undefined} variant="soft" />}
        <T sub size={11}>
          🔒 รูปจะถูกส่งไปที่ OCR.space เพื่ออ่านข้อความ (ไม่ได้เก็บไว้ในแอป) • ตั้งคีย์ OCR ส่วนตัวได้ที่หน้า ตั้งค่า
        </T>
      </Card>

      <Card>
        <T weight="700">{image ? '2. ตรวจ/แก้ข้อความที่อ่านได้' : 'หรือ วางข้อความตารางเรียน'}</T>
        <T sub size={13}>
          เคล็ดลับ: ใช้ Live Text (iPhone) หรือ Google Lens (Android) คัดลอกข้อความจากรูปแล้ววางที่นี่ได้ ทำงานแบบออฟไลน์
        </T>
        <Field value={text} onChangeText={setText} multiline placeholder={SAMPLE} style={{ minHeight: 140 }} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button style={{ flex: 1 }} variant="soft" icon="sparkles-outline" title={items ? 'แยกวิชาอีกครั้ง' : 'แยกวิชา'} onPress={() => runParse(text)} disabled={!text.trim()} />
          {!text && <Button variant="ghost" title="ดูตัวอย่าง" onPress={() => setText(SAMPLE)} />}
        </View>
      </Card>

      {items && items.length > 0 && (
        <>
          <SectionTitle title={`3. ตรวจสอบ ${items.length} วิชา`} />
          {items.map((it, i) => (
            <Card key={i} accent={SUBJECT_COLORS[i % SUBJECT_COLORS.length]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Field
                    value={it.name === it.code ? '' : it.name}
                    onChangeText={(v) => updateItem(i, { name: v })}
                    placeholder={it.code ? `ชื่อวิชา (รหัส ${it.code})` : 'ชื่อวิชา'}
                  />
                </View>
                <IconButton icon="close-circle" color={t.danger} onPress={() => setItems(items.filter((_, idx) => idx !== i))} />
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Field value={it.code ?? ''} onChangeText={(v) => updateItem(i, { code: v })} placeholder="รหัสวิชา" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field value={it.room ?? ''} onChangeText={(v) => updateItem(i, { room: v })} placeholder="ห้อง" />
                </View>
              </View>
              {it.sessions.map((s, si) => (
                <View key={si} style={{ gap: 6, paddingTop: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <T size={13} weight="700">คาบที่ {si + 1}: วัน{DAY_NAMES_TH[s.day]}</T>
                    <IconButton
                      icon="trash-outline"
                      size={18}
                      color={t.danger}
                      onPress={() => updateItem(i, { sessions: it.sessions.filter((_, x) => x !== si) })}
                    />
                  </View>
                  <DayPicker
                    single
                    value={[s.day]}
                    onChange={(d) => updateItem(i, { sessions: it.sessions.map((x, xi) => (xi === si ? { ...x, day: d[0] } : x)) })}
                  />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TimeField value={s.start} onChange={(v) => updateItem(i, { sessions: it.sessions.map((x, xi) => (xi === si ? { ...x, start: v } : x)) })} />
                    <TimeField value={s.end} onChange={(v) => updateItem(i, { sessions: it.sessions.map((x, xi) => (xi === si ? { ...x, end: v } : x)) })} />
                  </View>
                </View>
              ))}
            </Card>
          ))}
          <Button icon="download-outline" title={`บันทึก ${items.length} วิชาเข้าตารางเรียน`} onPress={save} />
        </>
      )}
    </Screen>
  );
}
