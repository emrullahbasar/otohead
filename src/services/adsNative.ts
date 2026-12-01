// AdMob yerel modülüne giden tek kapı. Paket BİLEREK henüz kurulu değil
// (bkz. docs/ODEME-ACILIS.md); bu yüzden şimdilik boş.
//
// AÇILIŞ GÜNÜ bu dosyanın içeriğini şu tek satırla değiştirin:
//   export default require('react-native-google-mobile-ads');
// (Kurulu olmayan bir paketi require etmek, try/catch içinde bile olsa Metro
// paketlemesini bozduğu için doğrudan ads.ts içinde yapılmıyor.)
const adsNative: unknown = null;
export default adsNative;
