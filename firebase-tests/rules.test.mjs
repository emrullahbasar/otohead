// OtoHead Firestore kuralları — Firestore emülatöründe gerçek kurallar motoruyla test.
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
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
  job: { date: '2026-11-30', km: 85000, operations: [{ title: 'Fren balatası' }], warranty: null, nextService: null, photoCount: 1 },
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

console.log('\n— Diğer');
await t('bilinmeyen koleksiyon OKUNAMAZ', assertFails(getDoc(doc(pw('A'), 'other/x'))));
await t('bilinmeyen koleksiyona YAZILAMAZ', assertFails(setDoc(doc(pw('A'), 'other/x'), { a: 1 })));

console.log(`\n${ok} geçti, ${fail} başarısız`);
await env.cleanup();
process.exit(fail ? 1 : 0);
