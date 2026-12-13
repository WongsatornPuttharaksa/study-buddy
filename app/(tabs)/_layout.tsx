import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';

import type { IconName } from '@/src/components/ui';
import { useTheme } from '@/src/theme';

const icon =
  (name: IconName, active: IconName) =>
  ({ color, focused, size }: { color: ColorValue; focused: boolean; size: number }) => (
    <Ionicons name={focused ? active : name} color={color as string} size={size} />
  );

export default function TabLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: t.primary,
        tabBarInactiveTintColor: t.sub,
        tabBarStyle: { backgroundColor: t.card, borderTopColor: t.dark ? t.border : 'transparent', ...t.shadow },
        headerStyle: { backgroundColor: t.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontWeight: '800', fontSize: 22, color: t.text },
        headerTitleAlign: 'left',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'วันนี้', tabBarIcon: icon('today-outline', 'today') }} />
      <Tabs.Screen name="timetable" options={{ title: 'ตาราง', tabBarIcon: icon('grid-outline', 'grid') }} />
      <Tabs.Screen name="notes" options={{ title: 'งาน & โน้ต', tabBarIcon: icon('document-text-outline', 'document-text') }} />
      <Tabs.Screen name="alarms" options={{ title: 'ปลุก', tabBarIcon: icon('alarm-outline', 'alarm') }} />
      <Tabs.Screen name="more" options={{ title: 'ตั้งค่า', tabBarIcon: icon('settings-outline', 'settings') }} />
    </Tabs>
  );
}
