import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';

import { DateField, MonthCalendar } from '@/src/components/pickers';
import { Badge, Button, Card, Chip, Field, haptic, IconButton, Screen, SectionTitle, T } from '@/src/components/ui';
import { HOLIDAY_DATA_LAST_YEAR, THAI_PUBLIC_HOLIDAYS } from '@/src/data/thaiHolidays';
import { getActiveHolidays, useApp } from '@/src/store';
import { useTheme } from '@/src/theme';
import type { YMD } from '@/src/types';
import { addDays, DAY_NAMES_TH, formatThaiDate, parseYMD, relativeFromNow, startOfDay, ymd } from '@/src/utils/time';

export default function HolidaysScreen() {
  const t = useTheme();
  const state = useApp();
  const { customHolidays, disabledHolidays, togglePublicHoliday, addCustomHoliday, removeCustomHoliday } = state;
  const [filter, setFilter] = useState<'upcoming' | 'all'>('upcoming');
  const [selected, setSelected] = useState<YMD | undefined>();
  const [name, setName] = useState('');
  const [from, setFrom] = useState<YMD>(ymd(new Date()));
  const [to, setTo] = useState<YMD>(ymd(new Date()));

  const today = ymd(startOfDay(new Date()));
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

      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Chip label="ที่กำลังจะมาถึง" active={filter === 'upcoming'} onPress={() => setFilter('upcoming')} />
        <Chip label="ทั้งหมด" active={filter === 'all'} onPress={() => setFilter('all')} />
        {selected && <Chip label="ล้างวันที่เลือก ✕" onPress={() => setSelected(undefined)} />}
      </View>

      {list.length === 0 && <T sub>ไม่มีวันหยุดในช่วงนี้</T>}
      {list.slice(0, filter === 'upcoming' && !selected ? 12 : 200).map((h) => {
        const d = parseYMD(h.date);
        const off = h.kind === 'public' && disabledHolidays.includes(h.date);
        return (
          <Card key={`${h.kind}-${h.date}-${h.name}`} accent={h.kind === 'public' ? t.holiday : t.primary} style={{ opacity: off ? 0.5 : 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <T weight="700">{h.name}</T>
                <T sub size={13}>
                  วัน{DAY_NAMES_TH[d.getDay()]} {formatThaiDate(d)} • {h.date === today ? 'วันนี้' : relativeFromNow(d, startOfDay(new Date()))}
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
