// Ücretli özelliklerin ana anahtarı. Kod tamamen hazır; açılış adımları
// docs/ODEME-ACILIS.md'de. KAPALIYKEN:
//   • bireyselde sınır yok, reklam yok, Pro ekranı görünmez,
//   • işletme modu ücretsiz (abonelik istenmez, kilit/şerit görünmez).
// Açılış günü: PAYMENTS_ENABLED / ADS_ENABLED = true + mağaza ürünleri,
// RevenueCat ve AdMob anahtarları, yeni derleme.
export const PAYMENTS_ENABLED = false;
export const ADS_ENABLED = false;

// Ücretsiz bireysel sınırlar (Pro'da sınır yok).
export const FREE_CAR_LIMIT = 1;            // + açılış günü kayıtlı olan araçlar korunur
export const FREE_FUEL_PER_MONTH = 10;      // takvim ayı başına yakıt kaydı

// Geçiş reklamı kuralları.
export const INTERSTITIAL_MIN_GAP_MIN = 10; // iki geçiş reklamı arası en az (dakika)
export const INTERSTITIAL_GRACE_DAYS = 3;   // kurulumdan sonraki ilk günlerde hiç yok

// ── Geliştirme: ücretli akışları kapalıyken deneyebilmek için ─────────────
let devPayments = false;
const listeners = new Set<() => void>();
export const paymentsOn = () => PAYMENTS_ENABLED || (__DEV__ && devPayments);
export const adsOn = () => paymentsOn() && (ADS_ENABLED || (__DEV__ && devPayments));
export function setDevPayments(on: boolean) {
  if (!__DEV__) return;
  devPayments = on;
  listeners.forEach(l => l());
}
export function onMonetizationChange(cb: () => void) {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
