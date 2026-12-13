import { appNow } from '@/src/utils/clock';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

/** เวลาปัจจุบันที่อัปเดตทุก intervalMs และเมื่อกลับมาที่หน้าจอ */
export function useNow(intervalMs = 30000): Date {
  const [now, setNow] = useState(() => appNow());
  useEffect(() => {
    const id = setInterval(() => setNow(appNow()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  useFocusEffect(
    useCallback(() => {
      setNow(appNow());
    }, []),
  );
  return now;
}
