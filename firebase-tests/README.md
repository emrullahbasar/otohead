# Firebase güvenlik kuralı testleri

`firestore.rules` ve `storage.rules` değiştiğinde, konsolda yayınlamadan ÖNCE çalıştırın
(CI'da `firebase-rules` işi de aynısını yapar).

Gerekenler: Java 21+, Node 20+. Bağımlılık sürümleri `package-lock.json` ile sabitlenmiştir
(`firebase-tools`, `@firebase/rules-unit-testing`, `firebase`).

```bash
cd firebase-tests
npm ci
npm test
```

Beklenen: tüm testler `ok`, sonda `N geçti, 0 başarısız`.

`npm test`, repo kökündeki `firebase.json` içindeki emülatör ayarlarını kullanır
(Firestore 8085, Storage 9199; kullanıcı arayüzü kapalı).

## Ne test ediliyor?

- **Erişim modeli:** kim neyi okur/yazar (işletme sahibi, başka işletme, anonim, ziyaretçi).
- **Halka açık rapor yüzeyi:** her alanın tipi ve uzunluğu; fotoğraf/logo yalnızca bu projenin
  Storage'ına; bilinmeyen alan eklenemez.
- **MEŞRU yükler:** canlı istemcinin gönderdiği gerçek rapor biçimi (en büyük hali dahil)
  reddedilmemeli — reddedilen yazma giden kutusunda takılı kalır.
- **Yaşam döngüsü:** sahibi yalnızca kendi raporlarını listeler; olmayan raporu silmek
  zararsızdır; hesap silinirken Storage klasörleri temizlenebilir.

## Yeni bir alan eklerken

İstemci rapora yeni bir alan gönderecekse (`src/business/sync.ts#reportPayload`) önce
`firestore.rules` içindeki `hasOnly` listesine ekleyin ve `rules.test.mjs`'deki `report()`
örneğini güncelleyin; sonra kuralları **istemciden önce** yayınlayın.
