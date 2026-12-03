import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

/** เวลาปัจจุบันที่อัปเดตทุก intervalMs และเมื่อกลับมาที่หน้าจอ */
export function useNow(intervalMs = 30000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  useFocusEffect(
    useCallback(() => {
      setNow(new Date());
    }, []),
  );
  return now;
}
