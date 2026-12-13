import { hm } from '@/src/utils/time';
import { appNow } from '@/src/utils/clock';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useLayoutEffect, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';

import { ColorPicker, DateField, TimeField } from '@/src/components/pickers';
import { SubjectSelect } from '@/src/components/SubjectSelect';
import { Button, Card, Field, haptic, IconButton, Screen, T, ToggleRow } from '@/src/components/ui';
import { NOTE_COLORS, useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import type { Note } from '@/src/types';
import { addDays, atTime, formatThaiDate, formatTime, parseYMD, uid, ymd } from '@/src/utils/time';

export default function NoteEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTheme();
  const navigation = useNavigation();
  const { notes, saveNote, deleteNote } = useApp();
  const existing = notes.find((n) => n.id === id);
  const [note, setNote] = useState<Note>(
    () =>
      existing ?? {
        id: uid(),
        title: '',
        body: '',
        color: NOTE_COLORS[0],
        pinned: false,
        checklist: [],
        createdAt: appNow().toISOString(),
        updatedAt: appNow().toISOString(),
      },
  );
  const [newItem, setNewItem] = useState('');
  const remind = note.remindAt ? new Date(note.remindAt) : null;

  useLayoutEffect(() => {
    navigation.setOptions({
      title: existing ? 'แก้ไขโน้ต' : 'โน้ตใหม่',
      headerRight: () => (
        <IconButton
          icon={note.pinned ? 'pin' : 'pin-outline'}
          onPress={() => setNote((n) => ({ ...n, pinned: !n.pinned }))}
        />
      ),
    });
  }, [navigation, existing, note.pinned]);

  const set = (patch: Partial<Note>) => setNote((n) => ({ ...n, ...patch }));

  const addItem = () => {
    if (!newItem.trim()) return;
    set({ checklist: [...note.checklist, { id: uid(), text: newItem.trim(), done: false }] });
    setNewItem('');
  };

  const save = () => {
    if (!note.title.trim() && !note.body.trim() && !note.checklist.length) {
      router.back();
      return;
    }
    saveNote({ ...note, updatedAt: appNow().toISOString() });
    haptic('success');
    router.back();
  };

  return (
    <Screen>
      <Field value={note.title} onChangeText={(v) => set({ title: v })} placeholder="หัวข้อ" style={{ fontSize: 18, fontWeight: '700' }} />
      <Field value={note.body} onChangeText={(v) => set({ body: v })} placeholder="จดอะไรก็ได้..." multiline style={{ minHeight: 160 }} />

      <Card>
        <T weight="700">✅ เช็กลิสต์</T>
        {note.checklist.map((c) => (
          <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Pressable
              hitSlop={8}
              onPress={() => {
                haptic();
                set({ checklist: note.checklist.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)) });
              }}
            >
              <Ionicons name={c.done ? 'checkbox' : 'square-outline'} size={22} color={c.done ? t.success : t.sub} />
            </Pressable>
            <T style={{ flex: 1, textDecorationLine: c.done ? 'line-through' : 'none', opacity: c.done ? 0.6 : 1 }}>{c.text}</T>
            <IconButton icon="close" size={18} color={t.sub} onPress={() => set({ checklist: note.checklist.filter((x) => x.id !== c.id) })} />
          </View>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TextInput
            value={newItem}
            onChangeText={setNewItem}
            onSubmitEditing={addItem}
            placeholder="+ เพิ่มรายการ"
            placeholderTextColor={t.sub}
            returnKeyType="done"
            style={{ flex: 1, color: t.text, paddingVertical: 8, fontSize: 15 }}
          />
          {!!newItem && <IconButton icon="add-circle" onPress={addItem} />}
        </View>
      </Card>

      <T size={13} sub weight="600">วิชา</T>
      <SubjectSelect value={note.subjectId} onChange={(v) => set({ subjectId: v })} />
      <T size={13} sub weight="600">สี</T>
      <ColorPicker colors={NOTE_COLORS} value={note.color} onChange={(c) => set({ color: c })} />

      <Card>
        <ToggleRow
          icon="alarm-outline"
          label="เตือนความจำ"
          hint={remind ? `จะเตือน ${formatThaiDate(remind, { weekday: true }) + ' ' + hm(remind)}` : 'ตั้งเวลาให้แอปเด้งเตือนโน้ตนี้'}
          value={!!remind}
          onChange={(v) => set({ remindAt: v ? atTime(addDays(appNow(), 1), '08:00').toISOString() : undefined })}
        />
        {remind && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <DateField
              value={ymd(remind)}
              onChange={(d) => set({ remindAt: atTime(parseYMD(d), formatTime(remind)).toISOString() })}
            />
            <TimeField value={formatTime(remind)} onChange={(v) => set({ remindAt: atTime(remind, v).toISOString() })} />
          </View>
        )}
      </Card>

      <Button icon="checkmark" title="บันทึก" onPress={save} />
      {existing && (
        <Button
          icon="trash-outline"
          variant="danger"
          title="ลบโน้ต"
          onPress={() =>
            Alert.alert('ลบโน้ตนี้?', undefined, [
              { text: 'ยกเลิก', style: 'cancel' },
              {
                text: 'ลบ',
                style: 'destructive',
                onPress: () => {
                  deleteNote(note.id);
                  router.back();
                },
              },
            ])
          }
        />
      )}
    </Screen>
  );
}
