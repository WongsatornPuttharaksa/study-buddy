/**
 * Config plugin: ให้ MainActivity แสดงบนหน้าจอล็อกและเปิดหน้าจอได้
 * (จำเป็นสำหรับนาฬิกาปลุกแบบเต็มจอบน Android) + เพิ่มสิทธิ์ USE_FULL_SCREEN_INTENT
 */
const { withAndroidManifest, AndroidConfig } = require('expo/config-plugins');

module.exports = function withAlarmActivity(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    const main = AndroidConfig.Manifest.getMainActivityOrThrow(manifest);
    main.$['android:showWhenLocked'] = 'true';
    main.$['android:turnScreenOn'] = 'true';

    const perms = (manifest.manifest['uses-permission'] = manifest.manifest['uses-permission'] || []);
    for (const name of ['android.permission.USE_FULL_SCREEN_INTENT', 'android.permission.WAKE_LOCK']) {
      if (!perms.some((p) => p.$['android:name'] === name)) perms.push({ $: { 'android:name': name } });
    }
    return cfg;
  });
};
