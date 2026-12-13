import { hm, is12h } from '@/src/utils/time';
import { appNow } from '@/src/utils/clock';
import Ionicons from '@expo/vector-icons/Ionicons';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button, Chip, haptic, T } from '@/src/components/ui';
import { tint, useTheme } from '@/src/theme';
import type { HHMM, Weekday, YMD } from '@/src/types';
import {
  DAY_SHORT_TH,
  formatThaiDate,
  MONTH_TH,
  parseYMD,
  WEEK_ORDER,
  ymd,
} from '@/src/utils/time';

function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const t = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: t.card }]} onPress={() => undefined}>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function FieldButton({ label, value, icon, onPress }: { label?: string; value: string; icon: 'time-outline' | 'calendar-outline'; onPress: () => void }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6, flex: 1 }}>
      {label && <T size={13} sub weight="600">{label}</T>}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.fieldBtn,
          { backgroundColor: t.cardAlt, borderColor: t.cardAlt, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Ionicons name={icon} size={18} color={t.primary} />
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '600' }}>{value}</Text>
      </Pressable>
    </View>
  );
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);
const pad = (n: number) => String(n).padStart(2, '0');

const toDate = (v: HHMM) => {
  const d = appNow();
  d.setHours(Number(v.split(':')[0]), Number(v.split(':')[1]), 0, 0);
  return d;
};
const toHHMM = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export function TimeField(props: { label?: string; value: HHMM; onChange: (v: HHMM) => void }) {
  if (Platform.OS === 'android') return <AndroidTimeField {...props} />;
  if (Platform.OS === 'ios') return <IOSTimeField {...props} />;
  return <ListTimeField {...props} />;
}

/** Android: นาฬิกาแบบหน้าปัดของระบบ */
function AndroidTimeField({ label, value, onChange }: { label?: string; value: HHMM; onChange: (v: HHMM) => void }) {
  return (
    <FieldButton
      label={label}
      value={hm(value)}
      icon="time-outline"
      onPress={() =>
        DateTimePickerAndroid.open({
          value: toDate(value),
          mode: 'time',
          is24Hour: !is12h(),
          onValueChange: (_e, d) => {
            haptic();
            onChange(toHHMM(d));
          },
        })
      }
    />
  );
}

/** iOS: วงล้อหมุนเลือกเวลาของระบบ */
function IOSTimeField({ label, value, onChange }: { label?: string; value: HHMM; onChange: (v: HHMM) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState(() => toDate(value));
  return (
    <>
      <FieldButton
        label={label}
        value={hm(value)}
        icon="time-outline"
        onPress={() => {
          setTemp(toDate(value));
          setOpen(true);
        }}
      />
      <Sheet visible={open} onClose={() => setOpen(false)}>
        <T size={18} weight="700" style={{ textAlign: 'center' }}>{label ?? 'เลือกเวลา'}</T>
        <DateTimePicker
          value={temp}
          mode="time"
          display="spinner"
          locale={is12h() ? 'en-US' : 'th-TH'}
          is24Hour={!is12h()}
          themeVariant={t.dark ? 'dark' : 'light'}
          textColor={t.text}
          onValueChange={(_e, d) => setTemp(d)}
          style={{ alignSelf: 'center' }}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="ยกเลิก" variant="soft" style={{ flex: 1 }} onPress={() => setOpen(false)} />
          <Button
            title="ตกลง"
            style={{ flex: 1 }}
            onPress={() => {
              onChange(toHHMM(temp));
              setOpen(false);
            }}
          />
        </View>
      </Sheet>
    </>
  );
}

/** เว็บ: เลือกจากรายการ */
function ListTimeField({ label, value, onChange }: { label?: string; value: HHMM; onChange: (v: HHMM) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [h, setH] = useState(Number(value.split(':')[0]));
  const [m, setM] = useState(Number(value.split(':')[1]));
  const hourRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (open) {
      setH(Number(value.split(':')[0]));
      setM(Number(value.split(':')[1]));
      setTimeout(() => hourRef.current?.scrollTo({ y: Math.max(0, Number(value.split(':')[0]) - 2) * 44, animated: false }), 50);
    }
  }, [open, value]);

  return (
    <>
      <FieldButton label={label} value={hm(value)} icon="time-outline" onPress={() => setOpen(true)} />
      <Sheet visible={open} onClose={() => setOpen(false)}>
        <T size={18} weight="700" style={{ textAlign: 'center' }}>
          {pad(h)}:{pad(m)} น.
        </T>
        <View style={{ flexDirection: 'row', gap: 12, height: 264 }}>
          <View style={{ flex: 1 }}>
            <T size={12} sub style={{ textAlign: 'center', marginBottom: 4 }}>ชั่วโมง</T>
            <ScrollView ref={hourRef} showsVerticalScrollIndicator={false}>
              {HOURS.map((x) => (
                <Pressable
                  key={x}
                  onPress={() => {
                    haptic();
                    setH(x);
                  }}
                  style={[styles.cell, x === h && { backgroundColor: t.primary }]}
                >
                  <Text style={{ fontSize: 18, fontWeight: '600', color: x === h ? t.onPrimary : t.text }}>{pad(x)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          <View style={{ flex: 1 }}>
            <T size={12} sub style={{ textAlign: 'center', marginBottom: 4 }}>นาที</T>
            <ScrollView showsVerticalScrollIndicator={false}>
              {[...new Set([...MINUTES, m])].sort((a, b) => a - b).map((x) => (
                <Pressable
                  key={x}
                  onPress={() => {
                    haptic();
                    setM(x);
                  }}
                  style={[styles.cell, x === m && { backgroundColor: t.primary }]}
                >
                  <Text style={{ fontSize: 18, fontWeight: '600', color: x === m ? t.onPrimary : t.text }}>{pad(x)}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="ยกเลิก" variant="soft" style={{ flex: 1 }} onPress={() => setOpen(false)} />
          <Button
            title="ตกลง"
            style={{ flex: 1 }}
            onPress={() => {
              onChange(`${pad(h)}:${pad(m)}`);
              setOpen(false);
            }}
          />
        </View>
      </Sheet>
    </>
  );
}

export function DateField({
  label,
  value,
  onChange,
  placeholder = 'เลือกวันที่',
}: {
  label?: string;
  value?: YMD;
  onChange: (v: YMD) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FieldButton
        label={label}
        value={value ? formatThaiDate(parseYMD(value), { weekday: true }) : placeholder}
        icon="calendar-outline"
        onPress={() => setOpen(true)}
      />
      <Sheet visible={open} onClose={() => setOpen(false)}>
        <MonthCalendar
          selected={value}
          onSelect={(d) => {
            onChange(d);
            setOpen(false);
          }}
        />
      </Sheet>
    </>
  );
}

/** ปฏิทินรายเดือน ใช้ทั้งในตัวเลือกวันที่ และหน้าวันหยุด */
export function MonthCalendar({
  selected,
  onSelect,
  marks,
  initialMonth,
}: {
  selected?: YMD;
  onSelect?: (d: YMD) => void;
  /** วันที่ -> สีจุด */
  marks?: Map<YMD, string>;
  initialMonth?: Date;
}) {
  const t = useTheme();
  const [cursor, setCursor] = useState(() => {
    const base = initialMonth ?? (selected ? parseYMD(selected) : appNow());
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const today = ymd(appNow());

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // เริ่มวันจันทร์
    const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const list: (Date | null)[] = Array.from({ length: offset }, () => null);
    for (let d = 1; d <= daysInMonth; d++) list.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
    while (list.length % 7) list.push(null);
    return list;
  }, [cursor]);

  const shift = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));

  return (
    <View style={{ gap: 8 }}>
      <View style={styles.calHeader}>
        <Pressable hitSlop={10} onPress={() => shift(-1)}>
          <Ionicons name="chevron-back" size={22} color={t.primary} />
        </Pressable>
        <T size={16} weight="700">
          {MONTH_TH[cursor.getMonth()]} {cursor.getFullYear() + 543}
        </T>
        <Pressable hitSlop={10} onPress={() => shift(1)}>
          <Ionicons name="chevron-forward" size={22} color={t.primary} />
        </Pressable>
      </View>
      <View style={styles.calRow}>
        {WEEK_ORDER.map((d) => (
          <Text key={d} style={[styles.calDow, { color: d === 0 || d === 6 ? t.holiday : t.sub }]}>
            {DAY_SHORT_TH[d]}
          </Text>
        ))}
      </View>
      <View style={styles.calGrid}>
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={styles.calCell} />;
          const key = ymd(d);
          const isSel = key === selected;
          const mark = marks?.get(key);
          return (
            <Pressable
              key={i}
              onPress={() => {
                haptic();
                onSelect?.(key);
              }}
              style={styles.calCell}
            >
              <View
                style={[
                  styles.calCircle,
                  isSel && { backgroundColor: t.primary },
                  !isSel && mark ? { backgroundColor: tint(mark, 0.18) } : null,
                  key === today && !isSel && { borderWidth: 1.5, borderColor: t.primary },
                ]}
              >
                <Text
                  style={[
                    styles.calNum,
                    {
                      color: isSel ? t.onPrimary : mark ? mark : d.getDay() === 0 || d.getDay() === 6 ? t.sub : t.text,
                      fontWeight: isSel || mark || key === today ? '700' : '500',
                    },
                  ]}
                >
                  {d.getDate()}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function DayPicker({
  value,
  onChange,
  single,
}: {
  value: Weekday[];
  onChange: (v: Weekday[]) => void;
  single?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {WEEK_ORDER.map((d) => (
        <Chip
          key={d}
          label={DAY_SHORT_TH[d]}
          active={value.includes(d)}
          onPress={() => {
            if (single) onChange([d]);
            else onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d]);
          }}
        />
      ))}
    </View>
  );
}

export function ColorPicker({ colors, value, onChange }: { colors: string[]; value: string; onChange: (c: string) => void }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {colors.map((c) => (
        <Pressable
          key={c}
          onPress={() => {
            haptic();
            onChange(c);
          }}
          style={[
            styles.swatch,
            { backgroundColor: c, borderColor: value === c ? t.text : 'transparent' },
          ]}
        >
          {value === c && <Ionicons name="checkmark" size={18} color="#fff" />}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 20 },
  sheet: { borderRadius: 28, padding: 20, gap: 16 },
  fieldBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  cell: { height: 42, marginVertical: 2, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  calRow: { flexDirection: 'row' },
  calDow: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: { width: `${100 / 7}%`, height: 46, alignItems: 'center', justifyContent: 'center' },
  // วงกลมขนาดคงที่ + บรรทัดตัวเลขสูงพอดี ให้ตัวเลขอยู่กลางวงจริง ๆ (ฟอนต์ไทยมีพื้นที่ด้านบนเผื่อสระ)
  calCircle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  calNum: { fontSize: 15, lineHeight: 18, textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center' },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
