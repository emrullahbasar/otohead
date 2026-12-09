# ADR 0001 — İşletme yetkisi ve rapor doğrulaması sunucu tarafına taşınmalı

- **Durum:** Önerildi (uygulanmadı)
- **Tarih:** 2026-12-09
- **Karar vericiler:** uygulama sahipleri

## Bağlam

İşletme modu Firebase'i (Auth + Firestore + Storage) **doğrudan istemciden** kullanır;
arada kendi sunucumuz yoktur. Bu, küçük ekip için doğru bir başlangıçtı (operasyon yükü
yok, çevrimdışı-öncelikli mimariyle uyumlu), ama iki sınırı vardır:

1. **Ödeme/yetki (entitlement) yalnızca istemcide denetlenir.** RevenueCat'in "işletme
   aboneliği aktif mi?" kararı uygulamanın kendi kodunda verilir. Firestore/Storage
   kuralları ise yalnızca "e-posta/şifre ile giriş yapmış kullanıcı" şartını arar. Yani
   kural katmanı abonelikten habersizdir; yetki kontrolü, istemci kodunu atlayan bir
   çağrıyı durduramaz. Sonuç: ücretli özelliğin ücretsiz kullanılabilmesi ve
   Firebase kotasının/faturasının kötüye kullanımı riski.
2. **Halka açık rapor içeriği kurallarla sınırlı doğrulanabilir.** Firestore kuralları
   istek başına en çok 1000 ifade değerlendirir. Rapordaki 30 işlem ve 40 kontrol
   maddesinin her birinin alanları kurallarda tek tek doğrulanamaz (denendi: bütçeyi
   aşıp **meşru** raporları da reddediyor). Bu yüzden kurallar öğe *sayısını* ve üst
   düzey alanları sınırlar; öğelerin içeriği ise rapor sayfasında `textContent` ile
   güvenli biçimde gösterilerek (HTML olarak değil) savunulur.

Bunlar şu an kabul edilebilir bir risk seviyesindedir (kullanıcı sayısı az, veri
hassasiyeti düşük, kötüye kullanımın doğrudan maliyeti sınırlı), ama büyüdükçe
ölçeklenmez.

## Karar

Ölçek veya ücretli kullanıcı sayısı büyümeye başladığında, **işletme yazma yolunu**
sunucu tarafı bir katmana taşıyacağız:

- **Cloud Functions (callable/HTTPS) ile `publishReport`:** istemci raporu doğrudan
  Firestore'a yazmak yerine fonksiyona gönderir. Fonksiyon (a) RevenueCat REST API'si ile
  aboneliği doğrular, (b) rapor yükünü tam şemaya karşı doğrular (liste öğeleri dahil),
  (c) yazar. Kurallarda `reports` için istemci yazması kapatılır.
- **Özel talep (custom claim) ile yetki:** RevenueCat webhook'u bir fonksiyonu tetikler,
  fonksiyon kullanıcıya `business: true` talebi ekler. Kurallar `request.auth.token.business`
  ile abonelik durumunu *sunucu kaynaklı* olarak denetler.
- **App Check (Play Integrity / App Attest):** Firebase'e yalnızca gerçek uygulama
  kopyasının erişmesini sağlar; herkese açık web API anahtarıyla yapılan betikli
  istekleri zorlaştırır.

## Neden şimdi değil

- Cloud Functions Blaze (kullandıkça öde) planı ve ek operasyon yükü getirir.
- Çevrimdışı-öncelikli giden kutusunun sözleşmesi değişir: yazma artık fonksiyon
  çağrısıdır (hata kodları, yeniden deneme davranışı gözden geçirilmeli).
- Mevcut azaltıcı önlemler (aşağıda) şimdilik yeterli.

## Mevcut azaltıcı önlemler

- Kurallar: yalnızca e-posta/şifre hesapları yazabilir; rapor alanları katı tipli ve
  sınırlı; fotoğraf/logo bağlantıları yalnızca bu projenin Storage'ına işaret edebilir;
  Storage'da yazma türü ve boyutu sınırlı (görüntü, < 8 MB).
- Rapor sayfası: sıkı CSP (`script-src 'self'`, görüntüler yalnızca bu projenin
  bucket'ından), içerik `textContent` ile basılır.
- Faturalandırma: Google Cloud'da **bütçe uyarısı** + API anahtarı kısıtlamaları
  (bkz. `docs/FIREBASE-YAYIN-KONTROL-LISTESI.md`).

## Sonuçlar

- (+) Yetki ve içerik doğrulaması istemciden bağımsız, atlanamaz hale gelir.
- (+) Rapor şeması tek yerde, kural bütçesi sınırı olmadan doğrulanır.
- (−) Ek bileşen: dağıtım, izleme, maliyet. Çevrimdışı mimariyle uyum testi gerekir.

## Tetikleyiciler (karara dönme ölçütleri)

Aşağıdakilerden biri olursa bu ADR uygulanır:
- Firebase faturasında beklenmedik artış / bütçe uyarısı tetiklenmesi,
- ücretli işletme sayısı belirgin biçimde artması (ör. > 50),
- halka açık rapor sayfasında kötüye kullanım/şikâyet.
