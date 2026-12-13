import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState, type ComponentProps, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '@/src/store';
import { opaque, tint, useTheme } from '@/src/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function haptic(kind: 'light' | 'success' | 'warning' = 'light') {
  if (!useApp.getState().settings.haptics) return;
  if (kind === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  else
    Haptics.notificationAsync(
      kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning,
    ).catch(() => undefined);
}

/** ทำให้การเปลี่ยนแปลงของรายการถัดไปมีแอนิเมชันนุ่ม ๆ */
export function animate() {
  LayoutAnimation.configureNext({
    duration: 220,
    create: { type: 'easeInEaseOut', property: 'opacity' },
    update: { type: 'easeInEaseOut' },
    delete: { type: 'easeInEaseOut', property: 'opacity' },
  });
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  style,
}: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const innerRef = useRef<ComponentRef<typeof View>>(null);
  const scrollY = useRef(0);
  const kbTop = useRef<number | null>(null);
  const [kb, setKb] = useState(0);

  /** เลื่อนให้ช่องที่กำลังพิมพ์อยู่เหนือคีย์บอร์ด */
  const revealFocused = useCallback(() => {
    const input = TextInput.State.currentlyFocusedInput();
    const sv = scrollRef.current;
    const inner = innerRef.current;
    if (!input || !sv || !inner || kbTop.current == null) return;
    sv.measureInWindow((_x, svY, _w, svH) => {
      const visible = Math.min(svH, (kbTop.current ?? svY + svH) - svY);
      input.measureLayout(
        inner as never,
        (_ix, iy, _iw, ih) => {
          const bottomNeeded = iy + ih + 24;
          if (bottomNeeded > scrollY.current + visible) {
            sv.scrollTo({ y: bottomNeeded - visible, animated: true });
          } else if (iy < scrollY.current) {
            sv.scrollTo({ y: Math.max(0, iy - 16), animated: true });
          }
        },
        () => undefined,
      );
    });
  }, []);

  useEffect(() => {
    if (!scroll) return;
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e) => {
      kbTop.current = e.endCoordinates.screenY;
      setKb(e.endCoordinates.height);
      setTimeout(revealFocused, Platform.OS === 'ios' ? 280 : 60);
    });
    const hide = Keyboard.addListener(hideEvt, () => {
      kbTop.current = null;
      setKb(0);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, [scroll, revealFocused]);

  const content = [{ padding: padded ? 16 : 0, paddingBottom: insets.bottom + 96 + kb, gap: 14 }, style];
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: t.bg }, content]}>{children}</View>;
  return (
    <ScrollView
      ref={scrollRef}
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      scrollEventThrottle={32}
      onScroll={(e) => {
        scrollY.current = e.nativeEvent.contentOffset.y;
      }}
      // พิมพ์หลายบรรทัดแล้วช่องยาวขึ้น: เลื่อนตามให้ยังเห็นบรรทัดที่พิมพ์
      onContentSizeChange={() => {
        if (kbTop.current != null) revealFocused();
      }}
    >
      <View ref={innerRef} collapsable={false} style={content}>
        {children}
      </View>
    </ScrollView>
  );
}

export function Card({
  children,
  style,
  onPress,
  onLongPress,
  accent,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  accent?: string;
}) {
  const t = useTheme();
  const flat = StyleSheet.flatten(style) ?? {};
  const bg = typeof flat.backgroundColor === 'string' ? flat.backgroundColor : undefined;
  const bd = typeof flat.borderColor === 'string' ? flat.borderColor : undefined;
  const base: StyleProp<ViewStyle> = [
    styles.card,
    // การ์ดสี (มีพื้นกำหนดเอง) ไม่ใส่เงา กันกรอบเงาซ้อนบน Android
    bg ? null : t.shadow,
    { backgroundColor: t.card, borderColor: t.dark ? t.border : 'transparent' },
    accent ? { paddingLeft: 20 } : null,
    style,
    // สีพื้น/ขอบโปร่งแสง -> ทึบ เพื่อไม่ให้เงาทะลุ
    bg ? { backgroundColor: opaque(bg, t.bg) } : null,
    bd ? { borderColor: opaque(bd, t.bg) } : null,
  ];
  const bar = accent ? <View pointerEvents="none" style={[styles.accentBar, { backgroundColor: accent }]} /> : null;
  if (!onPress && !onLongPress)
    return (
      <View style={base}>
        {bar}
        {children}
      </View>
    );
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [base, pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] }]}
    >
      {bar}
      {children}
    </Pressable>
  );
}

export function T({
  children,
  size = 15,
  weight = '400',
  color,
  sub,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  size?: number;
  weight?: '400' | '500' | '600' | '700' | '800';
  color?: string;
  sub?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const t = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[{ fontSize: size, fontWeight: weight, color: color ?? (sub ? t.sub : t.text) }, style]}
    >
      {children}
    </Text>
  );
}

export function Button({
  title,
  onPress,
  icon,
  variant = 'primary',
  loading,
  disabled,
  style,
  small,
}: {
  title: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'soft' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
}) {
  const t = useTheme();
  const bg =
    variant === 'primary' ? t.primary : variant === 'danger' ? tint(t.danger, 0.12) : variant === 'soft' ? t.primarySoft : 'transparent';
  const fg = variant === 'primary' ? t.onPrimary : variant === 'danger' ? t.danger : t.primary;
  return (
    <Pressable
      disabled={disabled || loading}
      onPress={() => {
        haptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && !t.dark && {
          shadowColor: t.primary,
          shadowOpacity: 0.3,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: 3,
        },
        small && { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 12 },
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={small ? 16 : 19} color={fg} />}
          <Text style={{ color: fg, fontWeight: '700', fontSize: small ? 13 : 15 }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  color,
  size = 22,
  bg,
}: {
  icon: IconName;
  onPress: () => void;
  color?: string;
  size?: number;
  bg?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      hitSlop={10}
      onPress={() => {
        haptic();
        onPress();
      }}
      style={({ pressed }) => [
        { padding: 6, borderRadius: 999, backgroundColor: bg, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Ionicons name={icon} size={size} color={color ?? t.primary} />
    </Pressable>
  );
}

export function Chip({
  label,
  active,
  onPress,
  color,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  color?: string;
  icon?: IconName;
}) {
  const t = useTheme();
  const c = color ?? t.primary;
  return (
    <Pressable
      onPress={() => {
        haptic();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: active ? c : t.border,
          backgroundColor: active ? (color ? tint(c, t.dark ? 0.3 : 0.16) : c) : t.card,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon && <Ionicons name={icon} size={14} color={active ? (color ? c : t.onPrimary) : t.sub} />}
      <Text
        style={{
          color: active ? (color ? (t.dark ? t.text : c) : t.onPrimary) : t.text,
          fontWeight: active ? '700' : '500',
          fontSize: 13,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string }) {
  const t = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label && <T size={13} sub weight="600">{label}</T>}
      <TextInput
        placeholderTextColor={t.sub}
        {...props}
        style={[
          styles.input,
          { color: t.text, backgroundColor: t.cardAlt, borderColor: t.cardAlt },
          props.multiline && { minHeight: 90, textAlignVertical: 'top' },
          style,
        ]}
      />
    </View>
  );
}

export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionTitle}>
      <T size={19} weight="800">{title}</T>
      {action}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: t.primarySoft }]}>
        <Ionicons name={icon} size={34} color={t.primary} />
      </View>
      <T size={17} weight="700" style={{ textAlign: 'center' }}>{title}</T>
      {subtitle && <T sub style={{ textAlign: 'center' }}>{subtitle}</T>}
      {action}
    </View>
  );
}

export function ToggleRow({
  label,
  hint,
  value,
  onChange,
  icon,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  icon?: IconName;
}) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      {icon && <Ionicons name={icon} size={20} color={t.primary} />}
      <View style={{ flex: 1 }}>
        <T weight="600">{label}</T>
        {hint && <T size={12} sub>{hint}</T>}
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          haptic();
          onChange(v);
        }}
        trackColor={{ true: t.primary, false: t.border }}
        thumbColor="#fff"
      />
    </View>
  );
}

export function ListRow({
  icon,
  label,
  value,
  onPress,
  color,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  color?: string;
}) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}>
      <View style={[styles.rowIcon, { backgroundColor: tint(color ?? t.primary, 0.15) }]}>
        <Ionicons name={icon} size={18} color={color ?? t.primary} />
      </View>
      <T weight="600" style={{ flex: 1 }}>{label}</T>
      {value && <T sub size={13}>{value}</T>}
      {onPress && <Ionicons name="chevron-forward" size={18} color={t.sub} />}
    </Pressable>
  );
}

export function Divider() {
  const t = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: t.border, marginVertical: 2 }} />;
}

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={{ backgroundColor: tint(color, 0.16), paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99 }}>
      <Text style={{ color, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, color }: { value: number; color?: string }) {
  const t = useTheme();
  return (
    <View style={{ height: 8, borderRadius: 99, backgroundColor: t.cardAlt, overflow: 'hidden' }}>
      <View
        style={{
          width: `${Math.max(0, Math.min(1, value)) * 100}%`,
          height: '100%',
          borderRadius: 99,
          backgroundColor: color ?? t.primary,
        }}
      />
    </View>
  );
}

export function Segmented<K extends string>({
  options,
  value,
  onChange,
}: {
  options: { key: K; label: string; icon?: IconName }[];
  value: K;
  onChange: (k: K) => void;
}) {
  const t = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: t.cardAlt }]}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <Pressable
            key={o.key}
            onPress={() => {
              haptic();
              animate();
              onChange(o.key);
            }}
            style={[styles.segmentItem, on && [{ backgroundColor: t.card }, t.shadow]]}
          >
            {o.icon && <Ionicons name={o.icon} size={16} color={on ? t.primary : t.sub} />}
            <Text style={{ color: on ? t.text : t.sub, fontWeight: on ? '700' : '500', fontSize: 13 }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  accentBar: { position: 'absolute', left: 8, top: 14, bottom: 14, width: 4, borderRadius: 2 },
  segment: { flexDirection: 'row', borderRadius: 14, padding: 4, gap: 4 },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 16,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 99,
    borderWidth: 1,
  },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
  },
  sectionTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 24 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
