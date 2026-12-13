import { appNow } from '@/src/utils/clock';
import { useState } from 'react';
import { Alert, StyleSheet, Switch, View } from 'react-native';

import { DateField, MonthCalendar } from '@/src/components/pickers';
import { Badge, Button, Card, Chip, Field, haptic, IconButton, Screen, SectionTitle, Segmented, T } from '@/src/components/ui';
import { HOLIDAY_DATA_LAST_YEAR, THAI_PUBLIC_HOLIDAYS } from '@/src/data/thaiHolidays';
import { getActiveHolidays, useApp } from '@/src/store';
import { tint, useTheme } from '@/src/theme';
import type { YMD } from '@/src/types';
import { addDays, DAY_NAMES_TH, MONTH_SHORT_TH, parseYMD, relativeFromNow, startOfDay, ymd } from '@/src/utils/time';

export default function HolidaysScreen() {
  const t = useTheme();
  const state = useApp();
  const { customHolidays, disabledHolidays, togglePublicHoliday, addCustomHoliday, removeCustomHoliday } = state;
  const [filter, setFilter] = useState<'upcoming' | 'all'>('upcoming');
  const [selected, setSelected] = useState<YMD | undefined>();
  const [name, setName] = useState('');
  const [from, setFrom] = useState<YMD>(ymd(appNow()));
  const [to, setTo] = useState<YMD>(ymd(appNow()));

  const today = ymd(startOfDay(appNow()));
  const active = getActiveHolidays(state);
  const marks = new Map<YMD, string>();
  for (const h of active) marks.set(h.date, h.kind === 'public' ? t.holiday : t.primary);

  const list = [...THAI_PUBLIC_HOLIDAYS, ...customHolidays]
    .filter((h) => filter === 'all' || h.date >= today)
    .filter((h) => !selected || h.date === selected)
    .sort((a, b) => a.date.localeCompare(b.date));

  const add = () => {
    if (!name.trim()) {
      Alert.alert('กรุณาใส่ชื่อวันหยุด');
      return;
    }
    const start = parseYMD(from);
    const end = parseYMD(to < from ? from : to);
    let count = 0;
    for (let d = start; d <= end && count < 120; d = addDays(d, 1)) {
      addCustomHoliday({ date: ymd(d), name: name.trim() });
      count++;
    }
    haptic('success');
    setName('');
    Alert.alert('เพิ่มวันหยุดแล้ว', `${count} วัน • แอปจะไม่เตือนคาบเรียนในวันเหล่านี้`);
  };

  return (
    <Screen>
      <Card>
        <MonthCalendar marks={marks} selected={selected} onSelect={(d) => setSelected(selected === d ? undefined : d)} />
        <View style={{ flexDirection: 'row', gap: 12, justifyContent: 'center' }}>
          <Badge label="● วันหยุดราชการ" color={t.holiday} />
          <Badge label="● วันหยุดของฉัน" color={t.primary} />
        </View>
      </Card>

      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { key: 'upcoming', label: 'ที่กำลังจะมาถึง', icon: 'time-outline' },
          { key: 'all', label: 'ทั้งหมด', icon: 'list-outline' },
        ]}
      />
      {selected && <Chip label="ล้างวันที่เลือก ✕" onPress={() => setSelected(undefined)} />}

      {list.length === 0 && <T sub>ไม่มีวันหยุดในช่วงนี้</T>}
      {list.slice(0, filter === 'upcoming' && !selected ? 12 : 200).map((h) => {
        const d = parseYMD(h.date);
        const off = h.kind === 'public' && disabledHolidays.includes(h.date);
        return (
          <Card key={`${h.kind}-${h.date}-${h.name}`} style={{ opacity: off ? 0.5 : 1, paddingVertical: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={[styles.tile, { backgroundColor: tint(h.kind === 'public' ? t.holiday : t.primary, t.dark ? 0.22 : 0.12) }]}>
                <T size={11} weight="700" color={h.kind === 'public' ? t.holiday : t.primary}>{MONTH_SHORT_TH[d.getMonth()]}</T>
                <T size={22} weight="800" color={h.kind === 'public' ? t.holiday : t.primary}>{d.getDate()}</T>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T weight="700" numberOfLines={2}>{h.name}</T>
                <T sub size={13}>
                  วัน{DAY_NAMES_TH[d.getDay()]} • {h.date === today ? 'วันนี้' : relativeFromNow(d, startOfDay(appNow()))}
                </T>
              </View>
              {h.kind === 'public' ? (
                <Switch
                  value={!off}
                  onValueChange={() => togglePublicHoliday(h.date)}
                  trackColor={{ true: t.holiday, false: t.border }}
                  thumbColor="#fff"
                />
              ) : (
                <IconButton icon="trash-outline" color={t.danger} onPress={() => removeCustomHoliday(h.date, h.name)} />
              )}
            </View>
          </Card>
        );
      })}
      <T sub size={12}>
        ปิดสวิตช์ถ้าโรงเรียน/มหาวิทยาลัยของคุณไม่หยุดวันนั้น • ข้อมูลวันหยุดราชการมีถึงปี {HOLIDAY_DATA_LAST_YEAR + 543} วันหยุดพิเศษที่ ครม. ประกาศเพิ่มภายหลังสามารถเพิ่มเองได้ด้านล่าง
      </T>

      <SectionTitle title="➕ เพิ่มวันหยุดของฉัน" />
      <Card>
        <Field value={name} onChangeText={setName} placeholder="เช่น ปิดภาคเรียน, สัปดาห์สอบ, กีฬาสี" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <DateField label="ตั้งแต่" value={from} onChange={(v) => { setFrom(v); if (v > to) setTo(v); }} />
          <DateField label="ถึง" value={to} onChange={setTo} />
        </View>
        <Button icon="add" title="เพิ่มวันหยุด" onPress={add} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tile: { width: 54, height: 58, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
