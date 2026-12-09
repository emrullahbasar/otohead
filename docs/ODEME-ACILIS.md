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
- [-] (2026-12-07 kullanıcı kararı: 20/B beklenmeden kişisel hesapla başlandı) Vergi: 20/B istisna belgesi + geliştirici banka hesabı + 1 ay içinde IBAN bildirimi (mali müşavirle).
- [x] App Store Connect: Paid Apps sözleşmesi, vergi ve banka (geliştirici hesabının IBAN'ı), Small Business Program.
- [x] Google Play Console: ödeme profili, banka (deneme tutarıyla doğrulandı 2026-12-09). Apple AB: tüccar değil beyanı + AB ülkeleri kaldırıldı (2026-12-08). Google AB trader beyanı: yapılacak.

## 2. Mağaza ürünleri
- [x] Apple: Abonelik grubu "OtoHead Pro": `pro_monthly` (99,99 ₺), `pro_annual` (699,99 ₺) oluşturuldu (2026-12-07; inceleme ekran görüntüsü yeni derlemeden sonra).
- [x] Apple (2026-12-07): Abonelik grubu "OtoHead İşletme" (Pro ile AYRI grup — aynı gruptaysa Pro ile birlikte alınamaz, deneme hakkı da paylaşılır): `biz_monthly` (599,99 ₺), `biz_yearly` (5.999,99 ₺). Not: Apple'da yanlışlıkla açılıp silinen `business_monthly`, `business_annual`, `biz_annual`, `biz_annuals` bir daha kullanılamaz — ikisine de **14 gün ücretsiz deneme** (Apple: Introductory Offer; Google: base plan + free trial phase). 2026-12-08: grup görünen adı "OtoHead İşletme" (TR) ve iki üründe 2 haftalık ücretsiz Introductory Offer tamam.
- [ ] TL fiyat basamağı tam yoksa en yakın basamak (ör. 599,99 ₺); paywall fiyatı mağazadan okur, "2 ay bedava" etiketi fiyattan hesaplanır.

## 3. RevenueCat
- [x] Proje "OtoHead" + iOS uygulaması (2026-12-08): In-App Purchase Key + App Store Connect API key ("RevenueCat API", App Manager) yüklü; Vendor Number boş (isteğe bağlı).
- [ ] Android uygulaması (Play Service Account JSON) — Google ödeme profili doğrulanıp BILLING izinli derleme yüklendikten sonra.
- [ ] Apple Server Notification URL → App Store Connect > App Information > App Store Server Notifications (Production + Sandbox, V2). 2026-12-08: Apple "An error has occurred" veriyor (gizli pencerede de); yayından önce tekrar dene, olmazsa Apple Developer destek.
- [x] 4 iOS ürünü import edildi. "Missing Metadata" = Apple inceleme ekran görüntüsü eksik; TestFlight paywall görüntüsüyle kalkar.
- [x] Entitlements: **`pro`** (pro_monthly, pro_annual), **`business`** (biz_monthly, biz_yearly) — ürün bağlarını kontrol et.
- [x] Offerings: **`pro`** (varsayılan) ve **`business`**; paketler `$rc_monthly` / `$rc_annual` (kod paket TÜRÜNE bakıyor — Custom kullanma).
- [x] iOS public anahtar → `.env` + EAS (production/preview/development): `EXPO_PUBLIC_RC_IOS_KEY`.
- [ ] Android public anahtar `EXPO_PUBLIC_RC_ANDROID_KEY=goog_…` → `.env` + EAS.
- [x] Not: EAS ortamına `EXPO_PUBLIC_FIREBASE_*` değerleri de eklendi (2026-12-08) — işletme modu derlemede bunlara muhtaç.

## 4. AdMob (reklam)
- [x] AdMob hesabı (2026-12-09); iOS App ID `~2072757154` (App Store'a bağlı), Android App ID `~1421699667`; birimler Banner + Gecis (her platform). iOS durumu "Sınırlı reklam sunumu" — doğrulama Marketing URL'li sürümden sonra.
- [x] Gizlilik ve mesajlar (2026-12-09): "OtoHead GDPR" (iki uygulama, İzin vermeyin açık, 198 otomatik iş ortağı) + IDFA açıklama mesajı (iOS, Türkçe) yayında.
- [x] Paket kuruldu: `react-native-google-mobile-ads@16.3.4` (sabit). 17.x RN 0.81 ile derlenmiyor; 16.4+ Ads SDK 25.4 Kotlin 2.3 istiyor (bizde 2.1). 2026-12-09 emülatörde test banner yüklendi, UMP çalıştı (TR: gdprApplies 0, form yok).
- [x] `app.config.ts` plugins (delayAppMeasurementInit + Türkçe ATT metni eklendi): `['react-native-google-mobile-ads', { androidAppId: 'ca-app-pub-…~…', iosAppId: 'ca-app-pub-…~…', userTrackingUsageDescription: 'Size daha ilgili reklamlar gösterebilmek için' }]`
- [x] `src/services/adsNative.ts` paketi try/catch ile yüklüyor.
- [x] Birim kimlikleri → `.env` ve EAS (3 ortam): `EXPO_PUBLIC_ADMOB_BANNER_IOS / _ANDROID`, `EXPO_PUBLIC_ADMOB_INTER_IOS / _ANDROID`
- [x] web/public/app-ads.txt (pub-4015398746296658) → otohead.com.tr/app-ads.txt YAYINDA (2026-12-09).
- [ ] App Store yeni sürüm sayfasında **Marketing URL = https://otohead.com.tr** (Support URL de bu alan adında). App Store kaydında geliştirici sitesi YOK → AdMob iOS doğrulaması bunsuz geçmez. Sürüm yayına çıkınca AdMob → Uygulamalar → "Verify app". (Play'de de Mağaza girişi → Web sitesi aynı olmalı.)

## 5. Metinler ve mağaza formları
- [x] Gizlilik politikası (otohead.com.tr/gizlilik, yayında): reklam (AdMob), satın alma (RevenueCat/Apple/Google), işletme bulut verisi.
- [ ] Apple App Privacy: Tracking = Evet (reklam), Purchases, Identifiers (IDFA).
- [ ] Google Play Data safety: Advertising ID, purchase history.
- [ ] Mağaza açıklamalarında Pro/İşletme fiyatları ve deneme.

## 6. Aç ve derle
- [ ] `src/config/monetization.ts`: `PAYMENTS_ENABLED = true`, `ADS_ENABLED = true`
- [ ] İşletme modunu da açacaksak: `src/business/flags.ts` → `BUSINESS_ENABLED = true`
- [ ] EAS build (iOS + Android) → TestFlight / dahili test: sandbox satın alma, deneme, geri yükleme, iptal, reklam rızası.
- [ ] App Review notu: Pro → Ana Sayfa alt bilgisi "OtoHead Pro"; İşletme → "İşletme moduna geçin" > demo hesap > İşletme sekmesi > Abonelik. (Hazır metin: Mağaza Görselleri 1.0.1/MAGAZA-1.0.1.md)

## Geliştirmede deneme
Geliştirme derlemesinde Ana Sayfa'nın en altında **"[Geliştirici] Ücretli özellikler: KAPALI/AÇIK"** düğmesi var; açınca sınırlar, Pro ekranı ve işletme kilidi devreye girer (mağaza ürünleri olmadan satın alma düğmesi pasif; abonelik ekranındaki "[Geliştirici] Aboneliği aç" ile yetki elle açılır).
