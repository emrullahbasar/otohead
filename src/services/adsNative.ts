// AdMob yerel modülüne giden tek kapı (react-native-google-mobile-ads).
// Reklamın gösterilip gösterilmeyeceğine burada değil, ads.ts karar verir
// (ADS_ENABLED kapalıyken modül yüklü olsa da hiçbir reklam istenmez).
// Yerel modül derlemede yoksa (ör. eski bir geliştirme derlemesi) require
// hata fırlatır; o durumda null döner ve reklamlar sessizce kapalı kalır.
let adsNative: unknown = null;
try {
  adsNative = require('react-native-google-mobile-ads');
} catch {
  adsNative = null;
}
export default adsNative;
