import Ionicons from '@expo/vector-icons/Ionicons';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import { useLocalSearchParams, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, haptic, IconButton, Screen, SectionTitle, T } from '@/src/components/ui';
import { BUILTIN_SOUNDS, SOUND_ASSETS } from '@/src/data/sounds';
import { IS_EXPO_GO } from '@/src/services/notifications';
import { useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import { uid } from '@/src/utils/time';

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * เลือกเสียงปลุก
 * - เปิดจากตั้งค่า: เปลี่ยนเสียงหลักของทั้งแอป
 * - เปิดจากหน้าแก้ไขนาฬิกาปลุก (?alarmId=...): เลือกเสียงเฉพาะนาฬิกานั้น
 */
export default function SoundsScreen() {
  const t = useTheme();
  const { alarmId } = useLocalSearchParams<{ alarmId?: string }>();
  const state = useApp();
  const { settings, customSounds, updateSettings, addCustomSound, removeCustomSound } = state;
  const alarm = alarmId ? state.alarms.find((a) => a.id === alarmId) : undefined;
  const current = alarmId ? (alarm?.sound ?? '') : settings.alarmSound;
  const [playing, setPlaying] = useState<string | null>(null);
  const player = useRef<AudioPlayer | null>(null);

  const stop = () => {
    try {
      player.current?.pause();
      player.current?.remove();
    } catch {
      // ignore
    }
    player.current = null;
    setPlaying(null);
  };
  useEffect(() => stop, []);

  const preview = async (id: string, source: number | { uri: string }) => {
    if (playing === id) return stop();
    stop();
    await setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    const p = createAudioPlayer(source);
    p.volume = 0.8;
    p.play();
    player.current = p;
    setPlaying(id);
    setTimeout(() => {
      if (player.current === p) stop();
    }, 6000);
  };

  const choose = (id: string) => {
    haptic();
    if (alarmId && alarm) state.saveAlarm({ ...alarm, sound: id || undefined });
    else updateSettings({ alarmSound: id, ...(id.startsWith('custom:') ? {} : { alarmSoundFallback: id }) });
  };

  const importSound = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['audio/*'], copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (asset.size && asset.size > MAX_BYTES) {
        Alert.alert('ไฟล์ใหญ่เกินไป', 'เลือกไฟล์เสียงขนาดไม่เกิน 8 MB');
        return;
      }
      const dir = new Directory(Paths.document, 'sounds');
      if (!dir.exists) dir.create();
      const id = uid();
      const ext = (asset.name.match(/\.[a-z0-9]{2,4}$/i)?.[0] ?? '.mp3').toLowerCase();
      const dest = new File(dir, `${id}${ext}`);
      new File(asset.uri).copy(dest);
      addCustomSound({ id, name: asset.name.replace(/\.[^.]+$/, '').slice(0, 40), uri: dest.uri });
      choose(`custom:${id}`);
    } catch (e) {
      Alert.alert('นำเข้าเสียงไม่สำเร็จ', e instanceof Error ? e.message : String(e));
    }
  };

  const remove = (id: string) =>
    Alert.alert('ลบเสียงนี้?', undefined, [
      { text: 'ยกเลิก', style: 'cancel' },
      {
        text: 'ลบ',
        style: 'destructive',
        onPress: () => {
          const snd = customSounds.find((x) => x.id === id);
          try {
            if (snd) new File(snd.uri).delete();
          } catch {
            // ignore
          }
          removeCustomSound(id);
        },
      },
    ]);

  const Row = ({ id, emoji, name, desc, source, onDelete }: { id: string; emoji: string; name: string; desc: string; source?: number | { uri: string }; onDelete?: () => void }) => {
    const on = current === id;
    return (
      <Pressable
        onPress={() => choose(id)}
        style={[styles.row, { backgroundColor: on ? t.primarySoft : t.card, borderColor: on ? t.primary : t.border }]}
      >
        <T size={24}>{emoji}</T>
        <View style={{ flex: 1 }}>
          <T weight="700">{name}</T>
          <T sub size={12} numberOfLines={1}>{desc}</T>
        </View>
        {source !== undefined && (
          <IconButton icon={playing === id ? 'stop-circle' : 'play-circle'} size={30} onPress={() => preview(id, source)} />
        )}
        {onDelete && <IconButton icon="trash-outline" color={t.danger} onPress={onDelete} />}
        <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? t.primary : t.sub} />
      </Pressable>
    );
  };

  return (
    <Screen>
      {alarmId && (
        <Row id="" emoji="↩️" name="ใช้เสียงหลักของแอป" desc="ตามที่ตั้งไว้ในตั้งค่า" />
      )}
      <SectionTitle title="เสียงในแอป" />
      {BUILTIN_SOUNDS.map((s) => (
        <Row key={s.id} id={s.id} emoji={s.emoji} name={s.name} desc={s.desc} source={SOUND_ASSETS[s.id]} />
      ))}

      <SectionTitle title="🎵 เสียงของฉัน" />
      {customSounds.length === 0 && <T sub size={13}>นำเข้าเพลงหรือเสียงจากเครื่องมาใช้ปลุกได้ (mp3, m4a, wav)</T>}
      {customSounds.map((s) => (
        <Row
          key={s.id}
          id={`custom:${s.id}`}
          emoji="🎵"
          name={s.name}
          desc="เสียงที่นำเข้า"
          source={{ uri: s.uri }}
          onDelete={() => remove(s.id)}
        />
      ))}
      <Button variant="soft" icon="add" title="นำเข้าไฟล์เสียง" onPress={importSound} />

      <Card style={{ gap: 4 }}>
        <T weight="700">ℹ️ เสียงที่นำเข้าเองดังตอนไหน</T>
        <T sub size={13}>
          • ดังเต็ม ๆ ในหน้าปลุกเต็มจอ{IS_EXPO_GO ? '' : ' (Android .apk เปิดหน้านี้ให้เองตอนปลุก)'}{'\n'}
          • ระบบแจ้งเตือนของมือถือเล่นได้เฉพาะเสียงที่ฝังในแอป ตอนแจ้งเตือนเด้งจะใช้เสียง “{BUILTIN_SOUNDS.find((x) => x.id === settings.alarmSoundFallback)?.name ?? 'คลาสสิก'}” แทน (เปลี่ยนได้โดยเลือกเสียงในแอปด้านบนก่อน แล้วค่อยเลือกเสียงของฉัน)
          {IS_EXPO_GO ? '\n• ใน Expo Go แจ้งเตือนใช้เสียงมาตรฐานของเครื่อง' : ''}
        </T>
      </Card>
      {alarmId && <Button title="เสร็จ" onPress={() => router.back()} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18, borderWidth: 1 },
});
