// Uygulama içi abonelikler (RevenueCat). İki yetki var:
//   'pro'      — bireysel: reklamsız + sınırsız araç ve yakıt (99 ₺/ay, 699 ₺/yıl)
//   'business' — işletme: tüm işletme özellikleri (14 gün deneme, 599 ₺/ay, 5.990 ₺/yıl)
// Satın alma, iade, iptal ve deneme hakkı tamamen mağazalarda (Apple/Google)
// yönetilir; RevenueCat bunları doğrular ve hangi yetkinin açık olduğunu söyler.
//
// react-native-purchases YEREL bir modüldür. Bu modülü içermeyen eski bir
// derlemede (ör. eski geliştirme uygulaması) dosya başında yüklenirse uygulama
// açılışta çöker; bu yüzden yalnızca kullanıldığında yüklenir.
import { Linking, Platform } from 'react-native';
import { onMonetizationChange, paymentsOn } from '../config/monetization';

export type EntitlementId = 'pro' | 'business';

export interface PlanOption {
  id: string;                 // RevenueCat paket kimliği
  period: 'monthly' | 'annual';
  priceText: string;          // mağazanın yerel fiyat metni, ör. "599,99 ₺"
  price: number;              // aynı fiyatın sayısal değeri (tasarruf hesabı için)
  trialDays: number | null;   // ücretsiz deneme günü (varsa)
  raw: unknown;               // satın alma için RevenueCat paketi
}

// Mağaza fiyatı alınamazsa (ör. bağlantı yok) gösterilecek fiyatlar.
export const FALLBACK_PRICES: Record<EntitlementId, { monthly: string; annual: string }> = {
  pro: { monthly: '99 ₺', annual: '699 ₺' },
  business: { monthly: '599 ₺', annual: '5.990 ₺' },
};
export const BUSINESS_TRIAL_DAYS = 14;

// ── Geliştirme kolaylığı ────────────────────────────────────────────────
// Mağaza ürünleri/anahtarlar hazır olmadan kilitleri deneyebilmek için
// YALNIZCA geliştirme derlemesinde yetki elle açılıp kapatılabilir.
const devOverride: Partial<Record<EntitlementId, boolean>> = {};
export function setDevEntitlement(id: EntitlementId, on: boolean) {
  if (__DEV__) { devOverride[id] = on; devListeners.forEach(l => l()); }
}
const devListeners = new Set<() => void>();

const API_KEY = Platform.select({
  ios: process.env.EXPO_PUBLIC_RC_IOS_KEY,
  android: process.env.EXPO_PUBLIC_RC_ANDROID_KEY,
});

type RC = typeof import('react-native-purchases').default;
let rc: RC | null = null;
let configured = false;

function load(): RC | null {
  if (rc) return rc;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    rc = (require('react-native-purchases') as typeof import('react-native-purchases')).default;
  } catch {
    rc = null; // modül bu derlemede yok
  }
  return rc;
}

// Anahtar girilmemiş ya da modül yoksa ödeme altyapısı "kapalı" sayılır.
export function isAvailable(): boolean {
  return !!API_KEY && !!load();
}

export async function initSubscriptions(): Promise<void> {
  if (configured || !isAvailable()) return;
  rc!.configure({ apiKey: API_KEY! });
  configured = true;
}

// İşletme aboneliği hesaba bağlıdır: telefon değişse de aynı hesapla gelir.
export async function linkAccount(uid: string | null): Promise<void> {
  if (!isAvailable()) return;
  await initSubscriptions();
  try {
    if (uid) await rc!.logIn(uid);
    else if (!(await rc!.isAnonymous())) await rc!.logOut();
  } catch { /* bağlantı yoksa bir sonraki açılışta tekrar denenir */ }
}

export async function hasEntitlement(id: EntitlementId): Promise<boolean> {
  // Ücretli özellikler kapalıyken herkes tam erişimli sayılır (sınır, kilit, reklam yok).
  if (!paymentsOn()) return true;
  if (__DEV__ && devOverride[id] !== undefined) return devOverride[id]!;
  if (!isAvailable()) return false;
  await initSubscriptions();
  try {
    const info = await rc!.getCustomerInfo();
    return !!info.entitlements.active[id];
  } catch {
    return false;
  }
}

export function onEntitlementsChange(cb: () => void): () => void {
  devListeners.add(cb);
  const offFlag = onMonetizationChange(cb);
  if (!isAvailable()) return () => { devListeners.delete(cb); offFlag(); };
  const listener = () => cb();
  rc!.addCustomerInfoUpdateListener(listener);
  return () => { devListeners.delete(cb); offFlag(); rc!.removeCustomerInfoUpdateListener(listener); };
}

// Teklif kimlikleri RevenueCat panelinde bu adlarla açılır: 'pro', 'business'.
export async function getPlans(id: EntitlementId): Promise<PlanOption[]> {
  if (!isAvailable()) return [];
  await initSubscriptions();
  const offerings = await rc!.getOfferings();
  const offering = offerings.all[id] ?? (id === 'pro' ? offerings.current : null);
  if (!offering) return [];
  const out: PlanOption[] = [];
  for (const pkg of offering.availablePackages) {
    const period = pkg.packageType === 'ANNUAL' ? 'annual' : pkg.packageType === 'MONTHLY' ? 'monthly' : null;
    if (!period) continue;
    // iOS'ta deneme "introPrice" (0 ₺) olarak, Android'de abonelik seçeneğinin
    // "freePhase"i olarak gelir.
    const toDays = (unit?: string, n?: number) =>
      !n ? null : unit === 'DAY' ? n : unit === 'WEEK' ? n * 7 : null;
    const intro = pkg.product.introPrice;
    const free = pkg.product.defaultOption?.freePhase?.billingPeriod;
    const trialDays = intro && intro.price === 0
      ? toDays(intro.periodUnit, intro.periodNumberOfUnits)
      : free ? toDays(free.unit, free.value) : null;
    out.push({ id: pkg.identifier, period, priceText: pkg.product.priceString, price: pkg.product.price, trialDays, raw: pkg });
  }
  return out.sort((a, b) => (a.period === 'monthly' ? -1 : 1) - (b.period === 'monthly' ? -1 : 1));
}

export type PurchaseResult = 'ok' | 'cancelled' | 'error';

export async function purchase(plan: PlanOption, id: EntitlementId): Promise<PurchaseResult> {
  if (!isAvailable()) return 'error';
  try {
    const { customerInfo } = await rc!.purchasePackage(plan.raw as never);
    return customerInfo.entitlements.active[id] ? 'ok' : 'error';
  } catch (e) {
    return (e as { userCancelled?: boolean })?.userCancelled ? 'cancelled' : 'error';
  }
}

export async function restore(id: EntitlementId): Promise<boolean> {
  if (!isAvailable()) return false;
  await initSubscriptions();
  try {
    const info = await rc!.restorePurchases();
    return !!info.entitlements.active[id];
  } catch {
    return false;
  }
}

// Mağazanın abonelik yönetim sayfası (iptal burada yapılır).
export function openManageSubscriptions() {
  const url = Platform.OS === 'ios'
    ? 'https://apps.apple.com/account/subscriptions'
    : 'https://play.google.com/store/account/subscriptions?package=com.emrullah4.otohead';
  Linking.openURL(url).catch(() => {});
}

// Kendi koşullarımız; Apple Standart EULA'ya da bu sayfadan bağlantı verilir.
export { TERMS_OF_USE_URL as TERMS_URL } from '../config/legal';
