// CAMERA izni, Android'de kamerayı otomatik olarak "zorunlu donanım" sayar;
// Play de kamerası olmayan cihazları (bazı tablet/Chromebook) uyumsuz işaretler.
// Kamera yalnızca fiş/plaka okuma için isteğe bağlı kullanıldığından
// android.hardware.camera* özelliklerini required="false" olarak beyan ederiz.
const { withAndroidManifest } = require('expo/config-plugins');

const FEATURES = ['android.hardware.camera', 'android.hardware.camera.autofocus'];

module.exports = function withOptionalCamera(config) {
  return withAndroidManifest(config, cfg => {
    const manifest = cfg.modResults.manifest;
    const list = manifest['uses-feature'] ?? [];
    for (const name of FEATURES) {
      const existing = list.find(f => f.$?.['android:name'] === name);
      if (existing) existing.$['android:required'] = 'false';
      else list.push({ $: { 'android:name': name, 'android:required': 'false' } });
    }
    manifest['uses-feature'] = list;
    return cfg;
  });
};
