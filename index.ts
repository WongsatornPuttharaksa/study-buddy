/**
 * จุดเริ่มต้นของแอป
 * ลงทะเบียนตัวจัดการปุ่มบนการแจ้งเตือนปลุกก่อน เพื่อให้ทำงานได้แม้แอปปิดอยู่ (Android)
 */
import { handleAlarmAction } from './src/services/alarmActions';
import { notifyKit } from './src/services/androidAlarm';

const k = notifyKit();
if (k) {
  k.default.onBackgroundEvent(async ({ type, detail }) => {
    if (type === k.EventType.ACTION_PRESS && detail.pressAction?.id) {
      await handleAlarmAction(detail.pressAction.id, detail.notification?.data);
    }
  });
}

import 'expo-router/entry';
