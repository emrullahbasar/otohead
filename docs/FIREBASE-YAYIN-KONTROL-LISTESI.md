# Firebase — yayın ve konsol kontrol listesi

Kurallar ve istemci birlikte çalışır; **sıralama önemlidir**. Bu liste hem yayın
sırasını hem de kodla yapılamayan, Firebase/Google Cloud konsolundaki ayarları içerir.

## A. Yayın sırası (kural değişikliği içeren her sürüm)

1. **Testler yeşil:** `cd firebase-tests && npm test` → `N geçti, 0 başarısız`
   (CI'daki `firebase-rules` işi de aynısını çalıştırır).
2. **Önce kuralları yayınla**, sonra istemciyi (mağaza sürümü) çıkar:
   - Firebase konsolu → Firestore → *Rules* → `firestore.rules` içeriğini yapıştır → *Publish*
   - Firebase konsolu → Storage → *Rules* → `storage.rules` içeriğini yapıştır → *Publish*
   - Web (rapor sayfası): `cd web && firebase deploy --only hosting`
3. **Depolama bucket adı:** kurallar, rapor sayfası ve CSP, indirme bağlantılarını
   `https://firebasestorage.googleapis.com/v0/b/otohead-39e51.firebasestorage.app/…`
   biçimine sabitler. Uygulama derlemesindeki (`EAS` ortam değişkenleri / `.env`)
   `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` **tam olarak `otohead-39e51.firebasestorage.app`**
   olmalı. `…appspot.com` gibi başka bir ad kullanılıyorsa fotoğraflı raporlar kural tarafından
   reddedilir. Yayından önce bunu doğrulayın.
4. Yeni kurallar **eski istemcileri bozmaz** (kurallar, canlı istemcinin gönderdiği hiçbir
   meşru yükü reddetmez — testlerde "MEŞRU" ile işaretli). Yine de yayından sonra
   gerçek cihazdan bir rapor gönderip açarak doğrulayın.
5. Yeni istemci sürümü eski kurallarla da çalışır (hesap silme, geri dönüş yoluyla).
   Yine de sıra: önce kurallar.

> Geri alma: konsolda *Rules* → *Rules history* eski sürüme dönülebilir.

## B. Google Cloud konsolu (kodla yapılamaz) — bir kez

Firebase web API anahtarı **gizli değildir** (tarayıcı kodunda görünür); erişimi kurallar ve
aşağıdaki kısıtlamalar sınırlar. Yine de kötüye kullanım yüzeyini daraltın:

- [ ] **APIs & Services → Credentials → ilgili Web API key → API restrictions:**
      yalnızca gerçekten kullanılanlar (Identity Toolkit, Cloud Firestore, Cloud Storage,
      Token Service). Gerekmeyenleri kaldırın.
- [ ] **Application restrictions — DİKKAT, canlıyı bozabilir:** mobil uygulama Firebase'i
      **JS SDK ile (React Native)** kullanıyor; bu SDK HTTP referrer'ı da Android/iOS uygulama
      kimliğini de göndermez. Yani mobil anahtara *HTTP referrers* ya da *Android/iOS apps*
      kısıtlaması koyarsanız giriş ve senkronizasyon **çalışmaz**. Önerilen: web rapor sayfası
      için **ayrı bir anahtar** oluşturun (yalnızca Firestore REST + Identity Toolkit
      anonim/okuma için) ve ona `https://otohead.com.tr/*` referrer kısıtlaması koyun;
      mobil anahtarı yalnızca *API restrictions* ile daraltın. Kısıtlamayı önce bir **test
      projesinde** deneyin. Mobil tarafın asıl koruması kurallar + App Check'tir (ADR 0001).
- [ ] **Billing → Budgets & alerts:** aylık bütçe belirleyin, %50/%90/%100'de e-posta
      uyarısı açın. (Kötüye kullanımı en erken bu yakalar.)
- [ ] **Firebase Authentication → Sign-in method:** kullanılmayan sağlayıcıları kapatın.
      Anonim giriş yalnızca bireysel tarafta gerçekten kullanılıyorsa açık kalsın.
- [ ] **Authentication → Settings → Password policy:** asgari uzunluk ≥ 8 ve (varsa)
      zorunlu karakter sınıfı. *E-posta numaralandırma korumasını* (email enumeration
      protection) açın.
- [ ] **Authentication → Settings → Authorized domains:** yalnızca `otohead.com.tr`
      (ve geliştirme için gereken `localhost`) kalsın.
- [ ] **Authentication → Templates:** şifre sıfırlama/e-posta doğrulama gönderen adı ve
      yönlendirme adresi doğru alan adına işaret etsin.

## C. Bir kerelik temizlik

- [ ] Eski sürümlerde, hesap silme sırasında silinmeyip **yetim kalmış rapor ve fotoğraf**
      olabilir (rapor, iş kaydından önce silinmişse bağlantısı kaybolurdu). Konsolda
      `reports` koleksiyonunda `owner` alanı artık var olmayan bir hesaba ait kayıtları ve
      Storage'da `businesses/<uid>/` altında sahibi olmayan klasörleri silin.
      (Yeni sürümle birlikte hesap silme bunları kendiliğinden temizler.)

## D. Sonraki adımlar (mimari)

- [ ] App Check (Play Integrity / App Attest) — bkz. `docs/adr/0001-…`
- [ ] Sunucu tarafı abonelik doğrulaması ve rapor doğrulaması — bkz. `docs/adr/0001-…`
