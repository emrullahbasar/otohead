# Ücretli özellikleri açma kontrol listesi

Kod hazır ve **kapalı** (`src/config/monetization.ts` → `PAYMENTS_ENABLED = false`, `ADS_ENABLED = false`).
Kapalıyken: bireyselde sınır/reklam/Pro ekranı yok, işletme modu ücretsiz.

## Kararlar (2026-12)

| | Fiyat | İçerik |
|---|---|---|
| Bireysel ücretsiz | — | Reklamlı; 1 araç (açılış günü kayıtlı araçlar korunur), ayda 10 yakıt kaydı |
| Bireysel Pro | 99 ₺/ay · 699 ₺/yıl | Reklamsız, sınırsız araç ve yakıt |
| İşletme | 14 gün deneme → 599 ₺/ay · 5.990 ₺/yıl | Reklam yok; abonelik yoksa salt okunur |
| Danışmanlık | Ücretsiz | — |

Reklam: banner (Ana Sayfa, Yakıt geçmişi, Araç listesi) + kayıt sonrası geçiş reklamı
(en fazla 10 dakikada bir, kurulumdan sonraki ilk 3 gün yok). Formlarda, Danışmanlık'ta ve işletmede reklam yok.

## 1. Önce (hukuki/mali)
- [ ] Vergi: 20/B istisna belgesi + geliştirici banka hesabı + 1 ay içinde IBAN bildirimi (mali müşavirle).
- [ ] App Store Connect: Paid Apps sözleşmesi, vergi ve banka (geliştirici hesabının IBAN'ı), Small Business Program.
- [ ] Google Play Console: ödeme profili, banka.

## 2. Mağaza ürünleri
- [ ] Abonelik grubu "OtoHead Pro": `pro_monthly` (99 ₺), `pro_annual` (699 ₺).
- [ ] Abonelik grubu "OtoHead İşletme": `business_monthly` (599 ₺), `business_annual` (5.990 ₺) — ikisine de **14 gün ücretsiz deneme** (Apple: Introductory Offer; Google: base plan + free trial phase).
- [ ] TL fiyat basamağı tam yoksa en yakın basamak (ör. 599,99 ₺); paywall fiyatı mağazadan okur, "2 ay bedava" etiketi fiyattan hesaplanır.

## 3. RevenueCat
- [ ] Proje + iOS (In-App Purchase Key .p8) + Android (Service Account JSON) bağlantısı.
- [ ] Entitlements: **`pro`**, **`business`** (koddaki adlarla birebir).
- [ ] Offerings: **`pro`** (aylık + yıllık), **`business`** (aylık + yıllık).
- [ ] Public API anahtarları → `.env` ve EAS ortamına:
  `EXPO_PUBLIC_RC_IOS_KEY=appl_…`, `EXPO_PUBLIC_RC_ANDROID_KEY=goog_…`

## 4. AdMob (reklam)
- [ ] AdMob hesabı; iOS ve Android uygulamaları; birimler: 1 adaptive banner + 1 interstitial (her platform).
- [ ] Gizlilik ve mesajlar: GDPR/KVKK rıza mesajı + iOS IDFA (ATT) açıklama mesajı (UMP).
- [ ] Paketi kur: `npx expo install react-native-google-mobile-ads`
- [ ] `app.config.ts` plugins: `['react-native-google-mobile-ads', { androidAppId: 'ca-app-pub-…~…', iosAppId: 'ca-app-pub-…~…', userTrackingUsageDescription: 'Size daha ilgili reklamlar gösterebilmek için' }]`
- [ ] `src/services/adsNative.ts` içeriği: `export default require('react-native-google-mobile-ads');`
- [ ] Birim kimlikleri → `.env` ve EAS: `EXPO_PUBLIC_ADMOB_BANNER_IOS / _ANDROID`, `EXPO_PUBLIC_ADMOB_INTER_IOS / _ANDROID`
- [ ] web/public/app-ads.txt (AdMob'un verdiği satır) → otohead.com.tr/app-ads.txt

## 5. Metinler ve mağaza formları
- [ ] Gizlilik politikası: reklam (AdMob), satın alma (RevenueCat/Apple/Google), işletme bulut verisi.
- [ ] Apple App Privacy: Tracking = Evet (reklam), Purchases, Identifiers (IDFA).
- [ ] Google Play Data safety: Advertising ID, purchase history.
- [ ] Mağaza açıklamalarında Pro/İşletme fiyatları ve deneme.

## 6. Aç ve derle
- [ ] `src/config/monetization.ts`: `PAYMENTS_ENABLED = true`, `ADS_ENABLED = true`
- [ ] İşletme modunu da açacaksak: `src/business/flags.ts` → `BUSINESS_ENABLED = true`
- [ ] EAS build (iOS + Android) → TestFlight / dahili test: sandbox satın alma, deneme, geri yükleme, iptal, reklam rızası.
- [ ] App Review notu: "Abonelik ekranı: Ayarlar > Abonelik ve İşletme modu; Pro: Ana Sayfa alt bilgisi."

## Geliştirmede deneme
Geliştirme derlemesinde Ana Sayfa'nın en altında **"[Geliştirici] Ücretli özellikler: KAPALI/AÇIK"** düğmesi var; açınca sınırlar, Pro ekranı ve işletme kilidi devreye girer (mağaza ürünleri olmadan satın alma düğmesi pasif; abonelik ekranındaki "[Geliştirici] Aboneliği aç" ile yetki elle açılır).
