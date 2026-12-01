// Reklamlar (Google AdMob, react-native-google-mobile-ads). Yalnızca bireysel
// ücretsiz kullanımda; Pro'da, işletme modunda, formlarda ve Danışmanlık'ta yok.
//
// Paket BİLEREK henüz kurulu değil: kurulursa reklam gösterilmese bile yayındaki
// sürümler için mağazalara reklam/izleme beyanı gerekir. Açılış günü kurulur
// (docs/ODEME-ACILIS.md). Modül yoksa bu dosyadaki her şey sessizce "reklam
// yok" davranır — uygulama çökmez.
import { Platform } from 'react-native';
import adsNative from './adsNative';
import { getConfig, setConfig } from './database';
import { hasEntitlement } from './subscriptions';
import { INTERSTITIAL_GRACE_DAYS, INTERSTITIAL_MIN_GAP_MIN, adsOn } from '../config/monetization';

// Kullandığımız kadarıyla modülün şekli (paket kurulunca gerçek tipleriyle aynı).
interface AdsModule {
  default: () => { initialize: () => Promise<unknown> };
  AdsConsent: {
    gatherConsent: () => Promise<{ canRequestAds: boolean }>;
  };
  InterstitialAd: {
    createForAdRequest: (unitId: string, opts?: object) => {
      load: () => void;
      show: () => Promise<void>;
      loaded: boolean;
      addAdEventListener: (type: string, cb: () => void) => () => void;
    };
  };
  AdEventType: { LOADED: string; CLOSED: string; ERROR: string };
  BannerAd: React.ComponentType<{ unitId: string; size: string; requestOptions?: object; onAdFailedToLoad?: () => void }>;
  BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: string };
  TestIds: { ADAPTIVE_BANNER: string; INTERSTITIAL: string };
}

let mod: AdsModule | null | undefined;
export function adsModule(): AdsModule | null {
  if (mod !== undefined) return mod;
  mod = (adsNative as AdsModule | null) ?? null;
  return mod;
}

const env = (ios?: string, android?: string) => Platform.select({ ios, android });
export function unitId(kind: 'banner' | 'interstitial'): string | null {
  const m = adsModule();
  if (!m) return null;
  if (__DEV__) return kind === 'banner' ? m.TestIds.ADAPTIVE_BANNER : m.TestIds.INTERSTITIAL;
  return (kind === 'banner'
    ? env(process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS, process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID)
    : env(process.env.EXPO_PUBLIC_ADMOB_INTER_IOS, process.env.EXPO_PUBLIC_ADMOB_INTER_ANDROID)) ?? null;
}

let started: Promise<boolean> | null = null;
// Rıza (KVKK/GDPR — Google UMP; iOS'ta ATT sorusu da UMP üzerinden gösterilir)
// alınır, sonra SDK başlatılır. Rıza vermeyen kullanıcıya kişiselleştirilmemiş
// reklam gösterilir ya da hiç gösterilmez (UMP karar verir).
export function startAds(): Promise<boolean> {
  if (!started) {
    started = (async () => {
      const m = adsModule();
      if (!m || !adsOn()) return false;
      try {
        const { canRequestAds } = await m.AdsConsent.gatherConsent();
        if (!canRequestAds) return false;
        await m.default().initialize();
        return true;
      } catch {
        return false;
      }
    })();
  }
  return started;
}

// Reklam gösterilsin mi: açık + Pro değil + modül var.
export async function shouldShowAds(): Promise<boolean> {
  if (!adsOn() || !adsModule()) return false;
  return !(await hasEntitlement('pro'));
}

// ── Geçiş reklamı: yalnızca bir kayıt kaydedildikten sonra ─────────────
const FIRST_OPEN_KEY = 'adsFirstOpenAt';
const LAST_INTER_KEY = 'adsLastInterstitialAt';
let inter: ReturnType<AdsModule['InterstitialAd']['createForAdRequest']> | null = null;

async function interstitialAllowed(): Promise<boolean> {
  if (!(await shouldShowAds())) return false;
  const now = Date.now();
  let first = Number(await getConfig(FIRST_OPEN_KEY));
  if (!first) { first = now; await setConfig(FIRST_OPEN_KEY, String(now)); }
  if (now - first < INTERSTITIAL_GRACE_DAYS * 86_400_000) return false;   // ilk günler yok
  const last = Number(await getConfig(LAST_INTER_KEY)) || 0;
  return now - last >= INTERSTITIAL_MIN_GAP_MIN * 60_000;                  // sıklık sınırı
}

// Kaydetme sonrasında çağrılır; uygun değilse hiçbir şey yapmaz. Reklam
// önceden yüklenir ki kullanıcı beklemesin; yüklü değilse bu sefer atlanır.
export async function maybeShowInterstitial(): Promise<void> {
  try {
    if (!(await interstitialAllowed()) || !(await startAds())) return;
    const m = adsModule()!;
    const id = unitId('interstitial');
    if (!id) return;
    if (!inter) {
      inter = m.InterstitialAd.createForAdRequest(id);
      inter.addAdEventListener(m.AdEventType.CLOSED, () => inter?.load());
      inter.load();
      return; // ilk seferde yalnızca yükle; bir sonraki uygun anda gösterilir
    }
    if (!inter.loaded) { inter.load(); return; }
    await setConfig(LAST_INTER_KEY, String(Date.now()));
    await inter.show();
  } catch { /* reklam hatası kullanıcı akışını asla bozmaz */ }
}
