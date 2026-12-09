# SECURITY-REVIEW-2026-12-09 — OtoHead İşletme modu (Firebase)

Tarih: 2026-12-09
Kapsam: Firebase tarafı — `firestore.rules`, `storage.rules`, `src/business/**` (istemci),
`web/` (halka açık rapor ve hesap sayfaları, hosting başlıkları), `.github/` (CI).
Önceki incelemeler (Apps Script / tüketici tarafı) için bkz.
[SECURITY-REVIEW-2026-10-05.md](./SECURITY-REVIEW-2026-10-05.md).

Yöntem: kural ve istemci kodunun saldırgan gözüyle incelenmesi; her bulgu için önce
**başarısız olan bir test** yazıldı (Firebase emülatörü), sonra düzeltme yapıldı. Üretim
sistemlerine yazma/saldırı denemesi yapılmadı; yalnızca salt-okunur doğrulama.

> Bu belge herkese açık bir depodadır: yalnızca **kapatılmış** bulguların ayrıntısı
> verilir. Henüz kapatılmamış maddeler yüksek seviyede listelenir (bkz. "Bilinen sınırlar").

## Özet

İşletme modunun temel erişim modeli doğruydu (her işletme yalnızca kendi verisini görür,
anonim hesaplar yazamaz, rapor bağlantıları tahmin edilemez uzunlukta, tekil okunur).
Bununla birlikte **halka açık rapor yüzeyi** ve **hesap silme/senkron** akışlarında
düzeltilmesi gereken boşluklar bulundu ve kapatıldı. Kural test paketi 60'tan 95 teste çıktı.

## Kapatılan bulgular

| # | Önem | Bulgu | Çözüm |
|---|------|-------|-------|
| 1 | Yüksek | Rapor sayfası güvenilen alan adında müşteriye gösterilir; ancak rapordaki fotoğraf/logo bağlantıları kurallarda **kısıtlanmıyordu** (başka site ya da başka proje de olabilirdi). Bu, güvenilen sayfada üçüncü taraf içeriğinin gösterilmesine / müşteri izlenmesine kapı açıyordu. | Kurallar: bağlantılar yalnızca bu projenin Storage'ına işaret edebilir (liste birleştirmesiyle öğe-bazlı, `\|` gizleme saldırısına karşı testli). Sayfa: aynı süzgeç `r.js`'de, CSP `img-src` yalnızca bu projenin bucket'ına daraltıldı. |
| 2 | Orta | Rapor belgesi sınırsızdı: bilinmeyen alan eklenebiliyor, metin alanları uzunluksuz, sayısal alanlara metin yazılabiliyordu. | `reports` için `hasOnly` alan listeleri, tip ve uzunluk sınırları (üstte istemci sınırlarının üzerinde, meşru yük hiç reddedilmeyecek şekilde). |
| 3 | Orta (KVKK) | **Hesap silme eksikti:** iş belgesi olmayan raporlar ve Storage'daki yetim fotoğraflar bulunamıyor, hatalar sessizce yutuluyor, silinemeyen halka açık rapor/fotoğraf hesap gittikten sonra da açık kalıyordu. | Sahibi yalnızca kendi raporlarını (`where owner == uid`) listeleyip siler; `businesses/<uid>` altı Storage'dan özyinelemeli silinir; yalnızca "izin reddedildi" türü hatalar (eski kurallar) yutulur, ağ hatasında hesap **silinmez**, tekrar denenir. |
| 4 | Orta (erişilebilirlik) | Giden kutusunda tek bir **kalıcı** hata (ör. kural reddi) tüm sonraki değişikliklerin buluta (yedeğe) gitmesini sonsuza dek engelliyordu; henüz buluta hiç gitmemiş bir raporun silinmesi de "izin reddedildi" ile sıkışıyordu. | Olmayan belgeyi silmek zararsız (idempotent) hale getirildi; `flush()` kalıcı hataları (`cloudErrors.ts`) atlayıp devam eder, satırı silmez (veri kaybı yok); geçici hatalarda sıra korunur. |
| 5 | Orta | Rapor sayfasında `script-src 'unsafe-inline'` açıktı: bir HTML enjeksiyonu betiğe dönüşebilirdi. | Üç sayfanın betikleri `web/public/js/` altına taşındı, `script-src 'self'`; ek olarak `Permissions-Policy` ve `Cross-Origin-Opener-Policy`. Tarayıcıda doğrulandı (satır içi betik ve harici görsel CSP tarafından engelleniyor, sayfalar çalışıyor). |
| 6 | Düşük | Kural testlerinin README komutu çalışmıyordu (emülatör, proje dışı dosya reddi); testler CI'da hiç koşmuyordu. | Emülatör yapılandırması kök `firebase.json`'a taşındı, `npm test`; sürümler kilitli; CI'da `firebase-rules` ve `typecheck` işleri. |
| 7 | Düşük | CI: üçüncü taraf action'lar etikete bağlıydı; gitleaks, herkese açık Firebase web anahtarında yanlış alarm verecekti. | Action'lar commit SHA'sına sabitlendi, `persist-credentials: false`; `.gitleaks.toml` yalnızca o tek anahtarı muaf tutar; Dependabot (yalnızca Actions). |

## Bilinen sınırlar (kapatılmadı — takip)

Ayrıntılı gerekçe ve yol haritası: [docs/adr/0001-isletme-yetkisi-ve-dogrulama-sunucuda.md](./docs/adr/0001-isletme-yetkisi-ve-dogrulama-sunucuda.md).

- İşletme aboneliği (RevenueCat) yalnızca istemcide denetlenir; kurallar abonelikten habersizdir.
- App Check yok.
- Rapor listesi öğelerinin (işlem/kontrol maddeleri) *içeriği* kurallarda tek tek
  doğrulanamaz (kural ifade bütçesi); öğe sayısı sınırlı, gösterim `textContent` ile.
- Çıkış yaparken bekleyen (buluta gitmemiş) değişiklikler cihazdan silinir ("Yine de Çık"
  uyarısı vardır; kullanıcı onaylar).
- `npm audit` uyarılarının çoğu Expo build-tooling'in transitive bağımlılıklarıdır.
  **`npm audit fix --force`'un önerdiği `firebase@9` düşürmesini UYGULAMAYIN** (eski, daha
  zayıf sürüme gider).

## Konsol/operasyon yapılacakları

Kodla yapılamayan Google Cloud / Firebase konsol ayarları ve yayın sırası:
[docs/FIREBASE-YAYIN-KONTROL-LISTESI.md](./docs/FIREBASE-YAYIN-KONTROL-LISTESI.md).
**Önemli:** kurallar istemciden *önce* yayınlanmalıdır.
