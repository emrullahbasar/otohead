// OtoHead Firestore kuralları — Firestore emülatöründe gerçek kurallar motoruyla test.
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs, query, where } from 'firebase/firestore';
import { ref, uploadBytes, getBytes, deleteObject, listAll } from 'firebase/storage';
import fs from 'node:fs';

const env = await initializeTestEnvironment({
  projectId: 'otohead-rules-test',
  firestore: { rules: fs.readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8085 },
  storage: { rules: fs.readFileSync(process.argv[3], 'utf8'), host: '127.0.0.1', port: 9199 },
});

const pw = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).firestore();
const anon = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const guest = () => env.unauthenticatedContext().firestore();

let ok = 0, fail = 0;
async function t(name, p) {
  try { await p; ok++; console.log('ok  -', name); }
  catch (e) { fail++; console.log('FAIL-', name, '\n     ', e.message.split('\n')[0]); }
}

const TOKEN = 'a'.repeat(32) + '0123abcd';
const report = owner => ({
  v: 1, owner,
  biz: { name: 'Usta Mehmet Oto', phone: '0532 123 45 67', address: 'Ostim Ankara', thankYou: 'Teşekkürler' },
  vehicle: { plate: '06ABC123', brand: 'Fiat', model: 'Egea' },
  job: {
    date: '2026-11-30', km: 85000, operations: [{ title: 'Fren balatası' }],
    costMode: 'split', laborCost: 1500, partsCost: null, totalCost: null, note: null,
    warranty: null, nextService: null, inspection: null, photos: [],
  },
});
const vehicle = id => ({ id, plate: '06ABC123', brand: 'Fiat', model: 'Egea', customerName: 'Ali', customerPhone: '05321234567', createdAt: 'x' });
const job = (id, vehicleId) => ({ id, vehicleId, date: '2026-11-30', operations: [{ title: 'Yağ' }], photos: [] });

await env.clearFirestore();

console.log('\n— İşletme kendi verisi');
await t('sahibi işletme belgesini (profil+cihaz) yazar', assertSucceeds(setDoc(doc(pw('A'), 'businesses/A'), { profile: { name: 'A' }, activeDevice: 'dev-1' }, { merge: true })));
await t('sahibi kendi belgesini okur', assertSucceeds(getDoc(doc(pw('A'), 'businesses/A'))));
await t('sahibi araç yazar', assertSucceeds(setDoc(doc(pw('A'), 'businesses/A/vehicles/v1'), vehicle('v1'))));
await t('sahibi iş yazar', assertSucceeds(setDoc(doc(pw('A'), 'businesses/A/jobs/j1'), job('j1', 'v1'))));
await t('sahibi araçlarını listeler', assertSucceeds(getDocs(collection(pw('A'), 'businesses/A/vehicles'))));
await t('sahibi işini siler', assertSucceeds(deleteDoc(doc(pw('A'), 'businesses/A/jobs/j1'))));

console.log('\n— Başkasının verisi (saldırı)');
await t('B, A\'nın işletme belgesini OKUYAMAZ', assertFails(getDoc(doc(pw('B'), 'businesses/A'))));
await t('B, A\'nın araçlarını LİSTELEYEMEZ', assertFails(getDocs(collection(pw('B'), 'businesses/A/vehicles'))));
await t('B, A\'nın aracını OKUYAMAZ', assertFails(getDoc(doc(pw('B'), 'businesses/A/vehicles/v1'))));
await t('B, A\'ya araç YAZAMAZ', assertFails(setDoc(doc(pw('B'), 'businesses/A/vehicles/v9'), vehicle('v9'))));
await t('B, A\'nın aracını SİLEMEZ', assertFails(deleteDoc(doc(pw('B'), 'businesses/A/vehicles/v1'))));
await t('B, A\'nın aktif cihazını DEĞİŞTİREMEZ', assertFails(setDoc(doc(pw('B'), 'businesses/A'), { activeDevice: 'evil' }, { merge: true })));
await t('girişsiz kullanıcı işletme verisi OKUYAMAZ', assertFails(getDoc(doc(guest(), 'businesses/A/vehicles/v1'))));
await t('anonim kullanıcı kendi uid\'siyle işletme AÇAMAZ', assertFails(setDoc(doc(anon('Z'), 'businesses/Z'), { profile: { name: 'x' } })));
await t('işletmeler koleksiyonu LİSTELENEMEZ', assertFails(getDocs(collection(pw('A'), 'businesses'))));
await t('işletme belgesine bilinmeyen alan YAZILAMAZ', assertFails(setDoc(doc(pw('A'), 'businesses/A'), { plan: 'pro-bedava' }, { merge: true })));
await t("B, A'nın işletme belgesini SİLEMEZ", assertFails(deleteDoc(doc(pw('B'), 'businesses/A'))));
await t('anonim kullanıcı işletme belgesini SİLEMEZ', assertFails(deleteDoc(doc(anon('A'), 'businesses/A'))));
await t('izinsiz alt koleksiyon YAZILAMAZ', assertFails(setDoc(doc(pw('A'), 'businesses/A/secrets/x'), { a: 1 })));
await t('belge kimliği ile içerikteki id farklıysa YAZILAMAZ', assertFails(setDoc(doc(pw('A'), 'businesses/A/vehicles/v2'), vehicle('baska'))));

console.log('\n— Raporlar');
await t('işletme kendi raporunu yayınlar', assertSucceeds(setDoc(doc(pw('A'), 'reports/' + TOKEN), report('A'))));
await t('girişsiz müşteri raporu linkle OKUR', assertSucceeds(getDoc(doc(guest(), 'reports/' + TOKEN))));
await t('raporlar LİSTELENEMEZ (girişsiz)', assertFails(getDocs(collection(guest(), 'reports'))));
await t('raporlar LİSTELENEMEZ (işletme)', assertFails(getDocs(collection(pw('A'), 'reports'))));
await t('B, A\'nın raporunu DEĞİŞTİREMEZ', assertFails(setDoc(doc(pw('B'), 'reports/' + TOKEN), report('B'))));
await t('B, A\'nın raporunu SİLEMEZ', assertFails(deleteDoc(doc(pw('B'), 'reports/' + TOKEN))));
await t('başkası adına (owner sahte) rapor YAZILAMAZ', assertFails(setDoc(doc(pw('B'), 'reports/' + 'b'.repeat(40)), report('A'))));
await t('anonim kullanıcı rapor YAYINLAYAMAZ', assertFails(setDoc(doc(anon('Z'), 'reports/' + 'c'.repeat(40)), report('Z'))));
await t('girişsiz kullanıcı rapor YAYINLAYAMAZ', assertFails(setDoc(doc(guest(), 'reports/' + 'd'.repeat(40)), report('x'))));
await t('kısa/tahmin edilebilir kimlikle rapor YAZILAMAZ', assertFails(setDoc(doc(pw('A'), 'reports/abc'), report('A'))));
await t('kısa kimlikle rapor OKUNAMAZ', assertFails(getDoc(doc(guest(), 'reports/abc'))));
await t('rapora bilinmeyen alan EKLENEMEZ', assertFails(setDoc(doc(pw('A'), 'reports/' + 'e'.repeat(40)), { ...report('A'), link: 'http://kotu-site' })));
await t('aşırı uzun işletme adı REDDEDİLİR', assertFails(setDoc(doc(pw('A'), 'reports/' + 'f'.repeat(40)), { ...report('A'), biz: { ...report('A').biz, name: 'x'.repeat(500) } })));
await t('rapora müşteri telefonu EKLENEMEZ', assertFails(setDoc(doc(pw('A'), 'reports/' + '1'.repeat(40)), { ...report('A'), vehicle: { ...report('A').vehicle, customerPhone: '0532' } })));
await t('işletme kendi raporunu siler', assertSucceeds(deleteDoc(doc(pw('A'), 'reports/' + TOKEN))));
await t('sahibi hesabını silerken işletme belgesini siler', assertSucceeds(deleteDoc(doc(pw('A'), 'businesses/A'))));

console.log('\n— Rapor: logo ve fotoğraflar');
const LOGO = 'https://firebasestorage.googleapis.com/v0/b/otohead-39e51.firebasestorage.app/o/businesses%2FA%2Flogo.jpg?alt=media&token=abc';
await t('projenin Storage logosu/fotoğrafları raporda kabul edilir', assertSucceeds(setDoc(doc(pw('A'), 'reports/' + '2'.repeat(40)), { ...report('A'), biz: { ...report('A').biz, logoUrl: LOGO }, job: { ...report('A').job, photos: [LOGO, LOGO] } })));
await t('başka siteden logo bağlantısı REDDEDİLİR', assertFails(setDoc(doc(pw('A'), 'reports/' + '3'.repeat(40)), { ...report('A'), biz: { ...report('A').biz, logoUrl: 'https://kotu-site.com/x.jpg' } })));
await t("6'dan fazla fotoğraf REDDEDİLİR", assertFails(setDoc(doc(pw('A'), 'reports/' + '4'.repeat(40)), { ...report('A'), job: { ...report('A').job, photos: Array(7).fill(LOGO) } })));
const ISSUE = { label: 'Ön balatalar', status: 'urgent', note: 'Bitmiş', withinKm: null, dueKm: null, byDate: null };
await t('kontrol sonuçları (acil/takip) raporda kabul edilir', assertSucceeds(setDoc(doc(pw('A'), 'reports/' + '6'.repeat(40)), { ...report('A'), job: { ...report('A').job, inspection: [ISSUE, { ...ISSUE, status: 'watch' }] } })));
await t('kontrol sonucu olmayan (null) rapor kabul edilir', assertSucceeds(setDoc(doc(pw('A'), 'reports/' + '7'.repeat(40)), { ...report('A'), job: { ...report('A').job, inspection: null } })));
await t("40'tan fazla kontrol maddesi REDDEDİLİR", assertFails(setDoc(doc(pw('A'), 'reports/' + '8'.repeat(40)), { ...report('A'), job: { ...report('A').job, inspection: Array(41).fill(ISSUE) } })));
await t('kontrol sonuçları liste değilse REDDEDİLİR', assertFails(setDoc(doc(pw('A'), 'reports/' + '9'.repeat(40)), { ...report('A'), job: { ...report('A').job, inspection: 'hepsi iyi' } })));

console.log('\n— Storage (fotoğraf ve logo dosyaları)');
const pwS = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'password' } }).storage();
const anonS = uid => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).storage();
const guestS = () => env.unauthenticatedContext().storage();
const IMG = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const jpg = { contentType: 'image/jpeg' };
await t('sahibi iş fotoğrafı yükler', assertSucceeds(uploadBytes(ref(pwS('A'), 'businesses/A/jobs/j1/foto-1.jpg'), IMG, jpg)));
await t('sahibi logo yükler', assertSucceeds(uploadBytes(ref(pwS('A'), 'businesses/A/logo.jpg'), IMG, jpg)));
await t('sahibi fotoğrafını okur', assertSucceeds(getBytes(ref(pwS('A'), 'businesses/A/jobs/j1/foto-1.jpg'))));
await t('sahibi klasörünü listeler', assertSucceeds(listAll(ref(pwS('A'), 'businesses/A/jobs/j1'))));
await t("B, A'nın fotoğrafını OKUYAMAZ", assertFails(getBytes(ref(pwS('B'), 'businesses/A/jobs/j1/foto-1.jpg'))));
await t("B, A'nın klasörünü LİSTELEYEMEZ", assertFails(listAll(ref(pwS('B'), 'businesses/A/jobs/j1'))));
await t("B, A'ya fotoğraf YÜKLEYEMEZ", assertFails(uploadBytes(ref(pwS('B'), 'businesses/A/jobs/j1/x.jpg'), IMG, jpg)));
await t("B, A'nın logosunu DEĞİŞTİREMEZ", assertFails(uploadBytes(ref(pwS('B'), 'businesses/A/logo.jpg'), IMG, jpg)));
await t("B, A'nın fotoğrafını SİLEMEZ", assertFails(deleteObject(ref(pwS('B'), 'businesses/A/jobs/j1/foto-1.jpg'))));
await t('girişsiz kullanıcı fotoğraf OKUYAMAZ (kurala göre)', assertFails(getBytes(ref(guestS(), 'businesses/A/jobs/j1/foto-1.jpg'))));
await t('anonim kullanıcı kendi klasörüne YÜKLEYEMEZ', assertFails(uploadBytes(ref(anonS('Z'), 'businesses/Z/jobs/j1/x.jpg'), IMG, jpg)));
await t('resim olmayan dosya YÜKLENEMEZ', assertFails(uploadBytes(ref(pwS('A'), 'businesses/A/jobs/j1/kotu.html'), new Uint8Array([60, 104]), { contentType: 'text/html' })));
await t('8 MB üstü dosya YÜKLENEMEZ', assertFails(uploadBytes(ref(pwS('A'), 'businesses/A/jobs/j1/buyuk.jpg'), new Uint8Array(8 * 1024 * 1024 + 10), jpg)));
await t('izinsiz yola YÜKLENEMEZ', assertFails(uploadBytes(ref(pwS('A'), 'public/x.jpg'), IMG, jpg)));
await t('sahibi fotoğrafını siler', assertSucceeds(deleteObject(ref(pwS('A'), 'businesses/A/jobs/j1/foto-1.jpg'))));


console.log('\n— Sertleştirme: rapor içeriği (halka açık yüzey)');
const FB = 'https://firebasestorage.googleapis.com/v0/b/otohead-39e51.firebasestorage.app/o/';
const photoUrl = i => FB + encodeURIComponent(`businesses/A/jobs/j1/foto-${i}.jpg`) + '?alt=media&token=t-' + i;
const rep = (patch = {}, jobPatch = {}, vehPatch = {}) => {
  const b = report('A');
  return { ...b, ...patch, job: { ...b.job, ...jobPatch }, vehicle: { ...b.vehicle, ...vehPatch } };
};
let n = 100;
const tok = () => (n++).toString(16).padStart(40, '0');

// Meşru yükler REDDEDİLMEMELİ (canlıdaki istemci bunları gönderir; reddedilirse sync kuyruğu tıkanır).
const fullJob = {
  date: '2026-11-30', km: 85000,
  operations: Array.from({ length: 30 }, () => ({ title: 'T'.repeat(80), part: 'P'.repeat(80) })),
  costMode: 'split', laborCost: 1500, partsCost: 3000, totalCost: null, note: 'n'.repeat(400),
  warranty: { description: 'w'.repeat(100), months: 12, km: 20000, endDate: '2027-11-30', endKm: 105000 },
  nextService: { date: '2027-05-30', km: 95000 },
  inspection: Array.from({ length: 40 }, (_, i) => ({ label: 'L'.repeat(60), status: i % 2 ? 'watch' : 'urgent', note: 'x'.repeat(120), withinKm: 5000, dueKm: 90000, byDate: '2027-01-01' })),
  photos: Array.from({ length: 6 }, (_, i) => photoUrl(i)),
};
await t('MEŞRU: en büyük gerçek rapor (30 işlem, 40 kontrol, 6 foto) kabul edilir',
  assertSucceeds(setDoc(doc(pw('A'), 'reports/' + tok()), rep({ biz: { name: 'x'.repeat(60), phone: '0532 123 45 67 89', address: 'a'.repeat(160), thankYou: 't'.repeat(200), logoUrl: photoUrl(0) } }, fullJob, { brand: 'b'.repeat(30), model: 'm'.repeat(40) }))));
await t('MEŞRU: totalCost kipinde, boş işlem alanlarıyla rapor kabul edilir',
  assertSucceeds(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { costMode: 'total', laborCost: null, partsCost: null, totalCost: 4500, operations: [{ title: 'Yağ', part: null }] }))));

// SALDIRI: halka açık rapor sayfasına (güvenilen alan adı) içerik/izleme enjeksiyonu.
await t('SALDIRI: fotoğraf alanına rastgele harici URL KONAMAZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { photos: ['https://kotu-site.example/izleme.png'] }))));
await t('SALDIRI: fotoğraf olarak BAŞKA projenin Storage bağlantısı KONAMAZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { photos: ['https://firebasestorage.googleapis.com/v0/b/baska-proje.firebasestorage.app/o/x.jpg'] }))));
await t('SALDIRI: fotoğraf listesine javascript: şeması KONAMAZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { photos: ['javascript:alert(1)'] }))));
await t('SALDIRI: fotoğraf listesine metin olmayan öğe KONAMAZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { photos: [{ a: 1 }] }))));
await t('SALDIRI: fotoğraf URL\'sinde yol atlama (/o/../../başka-bucket) KONAMAZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { photos: [FB + '../../baska-bucket/o/x.png'] }))));
await t('SALDIRI: fotoğraf URL\'sinde ayraç (|) ile ikinci adres GİZLENEMEZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { photos: [photoUrl(1) + '|https://kotu-site.example/x'] }))));
await t('SALDIRI: job içine bilinmeyen (büyük) alan EKLENEMEZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { depo: 'x'.repeat(200000) }))));
await t('SALDIRI: aşırı uzun usta notu REDDEDİLİR', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { note: 'x'.repeat(5000) }))));
await t('SALDIRI: 31 işlem REDDEDİLİR (liste sayı sınırı)', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { operations: Array(31).fill({ title: 'Yağ' }) }))));
await t('SALDIRI: işlem listesi liste değilse REDDEDİLİR', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { operations: 'x'.repeat(5000) }))));
// NOT: liste ÖĞELERİNİN içeriği kuralda doğrulanmaz (1000 ifade bütçesi, bkz. firestore.rules#listOk).
await t('SALDIRI: araç markası aşırı uzun REDDEDİLİR', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, {}, { brand: 'x'.repeat(100000) }))));
await t('SALDIRI: geçersiz costMode REDDEDİLİR', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { costMode: '<img src=x>' }))));
await t('SALDIRI: sayısal alana metin KONAMAZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { laborCost: 'çok pahalı' }))));
await t('SALDIRI: garanti nesnesine bilinmeyen alan EKLENEMEZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { warranty: { description: 'x', durum: 'y' } }))));
await t('SALDIRI: tarih alanına uzun metin KONAMAZ', assertFails(setDoc(doc(pw('A'), 'reports/' + tok()), rep({}, { date: 'x'.repeat(5000) }))));

console.log('\n— Sertleştirme: rapor yaşam döngüsü (hesap silme sonrası yetim rapor olmasın)');
const OWN1 = tok(), OWN2 = tok();
await t('hazırlık: A iki rapor yayınlar', assertSucceeds(Promise.all([
  setDoc(doc(pw('A'), 'reports/' + OWN1), report('A')), setDoc(doc(pw('A'), 'reports/' + OWN2), report('A')),
])));
await t('A, kendi raporlarını owner süzgeciyle LİSTELEYEBİLİR (hesap silmede temizlik için)',
  assertSucceeds(getDocs(query(collection(pw('A'), 'reports'), where('owner', '==', 'A')))));
await t("B, A'nın raporlarını owner==A süzgeciyle LİSTELEYEMEZ", assertFails(getDocs(query(collection(pw('B'), 'reports'), where('owner', '==', 'A')))));
await t('girişsiz kullanıcı owner süzgeciyle de LİSTELEYEMEZ', assertFails(getDocs(query(collection(guest(), 'reports'), where('owner', '==', 'A')))));
await t('anonim kullanıcı owner süzgeciyle de LİSTELEYEMEZ', assertFails(getDocs(query(collection(anon('A'), 'reports'), where('owner', '==', 'A')))));
await t('süzgeçsiz rapor listesi REDDEDİLİR (sahibi için bile)', assertFails(getDocs(collection(pw('A'), 'reports'))));
await t('olmayan raporu silmek (tekrarlı silme) HATA vermez — aksi halde sync kuyruğu sonsuza dek tıkanır', assertSucceeds(deleteDoc(doc(pw('A'), 'reports/' + tok()))));
await t('girişsiz kullanıcı olmayan raporu da SİLEMEZ', assertFails(deleteDoc(doc(guest(), 'reports/' + tok()))));
await t("B, A'nın raporunu hâlâ SİLEMEZ", assertFails(deleteDoc(doc(pw('B'), 'reports/' + OWN1))));

console.log('\n— Sertleştirme: Storage hesap silme');
await t('hazırlık: A iki iş klasörüne dosya yükler', assertSucceeds(Promise.all([
  uploadBytes(ref(pwS('A'), 'businesses/A/jobs/jx/a.jpg'), IMG, jpg), uploadBytes(ref(pwS('A'), 'businesses/A/jobs/jy/b.jpg'), IMG, jpg),
])));
await t('A, tüm iş klasörlerini üst klasörden LİSTELEYEBİLİR (hesap silmede yetim dosya kalmasın)', assertSucceeds(listAll(ref(pwS('A'), 'businesses/A/jobs'))));
await t('A, kendi kök klasörünü LİSTELEYEBİLİR', assertSucceeds(listAll(ref(pwS('A'), 'businesses/A'))));
await t("B, A'nın üst klasörünü LİSTELEYEMEZ", assertFails(listAll(ref(pwS('B'), 'businesses/A/jobs'))));
await t("B, A'nın kök klasörünü LİSTELEYEMEZ", assertFails(listAll(ref(pwS('B'), 'businesses/A'))));
await t('girişsiz kullanıcı kök klasörü LİSTELEYEMEZ', assertFails(listAll(ref(guestS(), 'businesses/A'))));
await t('A yetim dosyayı siler', assertSucceeds(deleteObject(ref(pwS('A'), 'businesses/A/jobs/jy/b.jpg'))));
await t('YAZMA hâlâ dar: kök klasöre rastgele dosya YÜKLENEMEZ', assertFails(uploadBytes(ref(pwS('A'), 'businesses/A/rastgele.jpg'), IMG, jpg)));
await t('YAZMA hâlâ dar: derin yola dosya YÜKLENEMEZ', assertFails(uploadBytes(ref(pwS('A'), 'businesses/A/jobs/jx/alt/klasor/x.jpg'), IMG, jpg)));
await t('YAZMA hâlâ dar: izinsiz dosya adı (boşluk/uzantı) YÜKLENEMEZ', assertFails(uploadBytes(ref(pwS('A'), 'businesses/A/jobs/jx/ k.jpg'), IMG, jpg)));

console.log('\n— Diğer');
await t('bilinmeyen koleksiyon OKUNAMAZ', assertFails(getDoc(doc(pw('A'), 'other/x'))));
await t('bilinmeyen koleksiyona YAZILAMAZ', assertFails(setDoc(doc(pw('A'), 'other/x'), { a: 1 })));

console.log(`\n${ok} geçti, ${fail} başarısız`);
await env.cleanup();
process.exit(fail ? 1 : 0);
