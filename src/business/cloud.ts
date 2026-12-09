// İşletme modunun bulut tarafı (Firebase).
//
// Mimari: telefon (SQLite) asıl çalışma deposudur — internet yokken de her şey
// çalışır. Her kayıt değişikliği bir "giden kutusu"na (biz_outbox) yazılır ve
// internet varken Firestore'a gönderilir. Yeni telefonda giriş yapılınca
// buluttaki veriler telefona indirilir. Bir hesap aynı anda TEK cihazda açıktır
// (activeDevice): başka cihazda giriş yapılınca eski cihaz oturumu kapatır.
//
// Firestore düzeni:
//   businesses/{uid}                  profil + activeDevice
//   businesses/{uid}/vehicles/{id}    araçlar
//   businesses/{uid}/jobs/{id}        iş kayıtları
//   reports/{token}                   müşteriye giden rapor (yalnızca link sahibi okur)
// Güvenlik kuralları: /firestore.rules
import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  initializeAuth, getAuth, Auth, User,
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut as fbSignOut,
  sendPasswordResetEmail, onAuthStateChanged, sendEmailVerification, reload,
  EmailAuthProvider, reauthenticateWithCredential, deleteUser,
} from 'firebase/auth';
import {
  initializeFirestore, Firestore, DocumentReference, doc, setDoc, getDoc, getDocs, deleteDoc, collection,
  query, where, serverTimestamp,
} from 'firebase/firestore';
import { getStorage, FirebaseStorage, ref, uploadBytes, getDownloadURL, listAll, deleteObject } from 'firebase/storage';
import { getConfig, setConfig, deleteConfig, getClientId, getDB } from '../services/database';

// RN kalıcılığı yalnızca react-native paket koşulunda dışa açık (Metro bunu
// seçer); TypeScript tarayıcı tiplerini gördüğü için require ile alınır.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { getReactNativePersistence } = require('firebase/auth') as {
  getReactNativePersistence: (s: unknown) => import('firebase/auth').Persistence;
};

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

// Oturum bilgisi uygulamanın kendi SQLite ayar tablosunda tutulur (ayrı bir
// yerel modül — AsyncStorage — gerektirmesin diye).
const sqliteStorage = {
  getItem: (k: string) => getConfig('fb:' + k),
  setItem: (k: string, v: string) => setConfig('fb:' + k, v),
  removeItem: (k: string) => deleteConfig('fb:' + k),
};

let app: FirebaseApp, auth: Auth, db: Firestore, storage: FirebaseStorage;
function init() {
  if (app) return;
  if (getApps().length) {
    app = getApps()[0];
    auth = getAuth(app);
  } else {
    app = initializeApp(config);
    auth = initializeAuth(app, { persistence: getReactNativePersistence(sqliteStorage) });
  }
  // Doğrulama ve şifre sıfırlama e-postaları Türkçe gitsin.
  auth.languageCode = 'tr';
  // RN'de WebChannel akışı bazı ağlarda takılıyor; uzun yoklama daha güvenilir.
  db = initializeFirestore(app, { experimentalForceLongPolling: true });
  storage = getStorage(app);
}

export const cloudReady = () => { init(); return { auth, db }; };
export const currentUser = (): User | null => { init(); return auth.currentUser; };
export const onUserChange = (cb: (u: User | null) => void) => { init(); return onAuthStateChanged(auth, cb); };

// ── Hata mesajları (Türkçe) ───────────────────────────────────────────────
export function authErrorText(e: unknown): string {
  const code = (e as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use': return 'Bu e-posta ile zaten bir hesap var. "Giriş Yap" sekmesinden girin.';
    case 'auth/invalid-email': return 'Geçerli bir e-posta adresi yazın.';
    case 'auth/weak-password': return 'Şifre en az 8 karakter olmalı.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'E-posta ya da şifre hatalı.';
    case 'auth/too-many-requests': return 'Çok fazla deneme yapıldı. Biraz sonra tekrar deneyin.';
    case 'auth/network-request-failed': return 'İnternet bağlantısı yok. Bağlantınızı kontrol edip tekrar deneyin.';
    default: return 'İşlem tamamlanamadı. Lütfen tekrar deneyin.';
  }
}

// ── Tek cihaz kuralı ─────────────────────────────────────────────────────
const bizRef = (uid: string) => doc(db, 'businesses', uid);

async function claimDevice(uid: string) {
  const deviceId = await getClientId();
  await setDoc(bizRef(uid), { activeDevice: deviceId, deviceAt: serverTimestamp() }, { merge: true });
}

// true → bu cihaz hâlâ hesabın aktif cihazı. Ağ yoksa true kabul edilir
// (çevrimdışı çalışma kesilmesin).
export async function isActiveDevice(): Promise<boolean> {
  init();
  const u = auth.currentUser;
  if (!u) return false;
  try {
    const snap = await getDoc(bizRef(u.uid));
    const active = snap.exists() ? snap.data().activeDevice : undefined;
    return !active || active === (await getClientId());
  } catch {
    return true;
  }
}

// ── Hesap ─────────────────────────────────────────────────────────────────
export async function signUp(email: string, password: string) {
  init();
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await claimDevice(cred.user.uid);
  // Yanlış yazılmış e-posta erken fark edilsin (sonra şifre sıfırlama oraya gider).
  // Engelleyici değil: kullanıcı hemen kullanmaya başlar, doğrulama hatırlatılır.
  sendEmailVerification(cred.user).catch(() => {});
  return cred.user;
}

export async function resendVerification(): Promise<void> {
  init();
  if (auth.currentUser) await sendEmailVerification(auth.currentUser);
}

// Kullanıcı bağlantıya tıkladıktan sonra durumu sunucudan yeniden okur.
export async function refreshEmailVerified(): Promise<boolean> {
  init();
  const u = auth.currentUser;
  if (!u) return false;
  try { await reload(u); } catch { /* çevrimdışı: son bilinen durum */ }
  return !!auth.currentUser?.emailVerified;
}

export async function signIn(email: string, password: string) {
  init();
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  await claimDevice(cred.user.uid);
  return cred.user;
}

export async function signOut() { init(); await fbSignOut(auth); }

export async function resetPassword(email: string) { init(); await sendPasswordResetEmail(auth, email.trim()); }

// Hesap silme sırasında YALNIZCA şu hatalar yutulabilir: eski kurallarda (henüz
// yayınlanmamış yeni kurallar) var olmayan bir belgeyi/klasörü silmek ya da
// listelemek "izin reddedildi" döner. Ağ hatası gibi diğer her şey hesap silmeyi
// DURDURUR — yoksa halka açık rapor ve fotoğraflar hesap gittikten sonra bile
// (artık silinemeyecekleri için) sonsuza dek açık kalırdı.
const isIgnorable = (e: unknown) => {
  const c = (e as { code?: string })?.code ?? '';
  return c === 'permission-denied' || c === 'storage/unauthorized' || c === 'storage/object-not-found';
};

// Klasörü ve altındaki her şeyi siler (iş belgesi artık olmayan yetim dosyalar dahil).
async function deleteFolder(path: string): Promise<void> {
  const res = await listAll(ref(storage, path));
  for (const item of res.items) await deleteObject(item);
  for (const sub of res.prefixes) await deleteFolder(sub.fullPath);
}

// Hesabı ve buluttaki tüm işletme verisini kalıcı olarak siler (App Store
// 5.1.1(v) ve KVKK silme hakkı). Sıra önemli: önce yeniden kimlik doğrulama
// (Firebase silme için yakın tarihli giriş ister), sonra veriler, en son hesap.
// Bir adım ağ hatasıyla yarıda kalırsa hesap silinmez; kullanıcı tekrar dener.
export async function deleteAccount(password: string): Promise<void> {
  init();
  const u = auth.currentUser;
  if (!u || !u.email) throw new Error('not-signed-in');
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, password));
  const uid = u.uid;

  const jobs = await getDocs(collection(db, 'businesses', uid, 'jobs'));

  // 1) Müşterilere açık raporlar. Sahibi olduğu TÜM raporlar bulunur (iş kaydı
  //    silinmiş ya da hiç eşitlenmemiş olsa bile). Kurallar henüz güncellenmediyse
  //    (listeleme reddedilir) iş kayıtlarındaki bağlantı kimliklerine düşülür.
  let reports: DocumentReference[];
  try {
    reports = (await getDocs(query(collection(db, 'reports'), where('owner', '==', uid)))).docs.map(d => d.ref);
  } catch (e) {
    if (!isIgnorable(e)) throw e;
    reports = jobs.docs
      .map(j => j.data().reportToken as string | undefined)
      .filter((t): t is string => !!t)
      .map(t => doc(db, 'reports', t));
  }
  for (const r of reports) {
    try { await deleteDoc(r); } catch (e) { if (!isIgnorable(e)) throw e; }
  }

  // 2) Fotoğraflar ve logo (Storage). Üst klasörden tek seferde; kurallar eski ise
  //    iş belgelerinden bilinen klasörlere düşülür.
  try {
    await deleteFolder(`businesses/${uid}`);
  } catch (e) {
    if (!isIgnorable(e)) throw e;
    for (const j of jobs.docs) await deleteFolder(`businesses/${uid}/jobs/${j.id}`).catch(x => { if (!isIgnorable(x)) throw x; });
    await deleteObject(ref(storage, `businesses/${uid}/logo.jpg`)).catch(x => { if (!isIgnorable(x)) throw x; });
  }

  // 3) Belgeler: işler, araçlar, işletme kaydı. En son hesabın kendisi.
  for (const j of jobs.docs) await deleteDoc(j.ref);
  const vehicles = await getDocs(collection(db, 'businesses', uid, 'vehicles'));
  for (const v of vehicles.docs) await deleteDoc(v.ref);
  await deleteDoc(bizRef(uid));
  await deleteUser(u);
}

// ── Belge yazma/silme (giden kutusundan çağrılır) ─────────────────────────
export type CloudOp =
  | { kind: 'profile'; data: Record<string, unknown> }
  | { kind: 'vehicle' | 'job'; id: string; data: Record<string, unknown> | null }
  | { kind: 'report'; id: string; data: Record<string, unknown> | null };

const strip = (o: Record<string, unknown>) => JSON.parse(JSON.stringify(o)); // undefined alanları at

export async function applyOp(op: CloudOp) {
  init();
  const u = auth.currentUser;
  if (!u) throw new Error('not-signed-in');
  const uid = u.uid;
  if (op.kind === 'profile') {
    const { logoUri, ...profile } = op.data as Record<string, unknown> & { logoUri?: string };
    const logoPath = `businesses/${uid}/logo.jpg`;
    const logoUrl = logoUri ? await uploadFile(logoUri, logoPath) : null;
    if (!logoUri) await deleteObject(ref(storage, logoPath)).catch(() => {});
    await setDoc(bizRef(uid), { profile: strip({ ...profile, logoUrl }), updatedAt: serverTimestamp() }, { merge: true });
    return;
  }
  if (op.kind === 'report') {
    const docRef = doc(db, 'reports', op.id);
    if (op.data) {
      // Rapordaki yerel dosya yolları, iş kaydı gönderilirken yüklenmiş
      // dosyaların indirme bağlantılarıyla değiştirilir.
      const d = op.data as { biz: Record<string, unknown>; job: Record<string, unknown> };
      const logo = d.biz.logoUri as string | undefined;
      const { logoUri: _l, ...biz } = d.biz;
      const logoUrl = logo ? await uploadedUrl(logo) : null;
      const photos = await Promise.all(((d.job.photos as string[]) || []).map(uploadedUrl));
      const data = { ...op.data, biz: logoUrl ? { ...biz, logoUrl } : biz, job: { ...d.job, photos: photos.filter(Boolean) } };
      await setDoc(docRef, { ...strip(data), owner: uid, updatedAt: serverTimestamp() });
    } else {
      await deleteDoc(docRef);
    }
    return;
  }
  const kind = op.kind === 'vehicle' ? 'vehicles' : 'jobs';
  const docRef = doc(db, 'businesses', uid, kind, op.id);
  if (op.kind === 'job') {
    const folder = `businesses/${uid}/jobs/${op.id}`;
    if (op.data) {
      const local = (op.data.photos as string[]) || [];
      const urls: string[] = [];
      for (const p of local) urls.push(await uploadFile(p, `${folder}/${fileName(p)}`));
      await pruneFolder(folder, new Set(local.map(fileName)));
      await setDoc(docRef, { ...strip({ ...op.data, photos: urls }), updatedAt: serverTimestamp() });
    } else {
      await pruneFolder(folder, new Set());
      await deleteDoc(docRef);
    }
    return;
  }
  if (op.data) await setDoc(docRef, { ...strip(op.data), updatedAt: serverTimestamp() });
  else await deleteDoc(docRef);
}

// ── Fotoğraflar (Storage) ─────────────────────────────────────────────────
// Yüklenen her yerel dosyanın bağlantısı biz_uploads'ta tutulur; aynı dosya
// ikinci kez yüklenmez. Buluttan gelmiş (https) bağlantılar olduğu gibi kalır.
let uploadsReady: Promise<void> | null = null;
const ensureUploads = () => {
  if (!uploadsReady) {
    uploadsReady = getDB().then(d => d.execAsync(
      'CREATE TABLE IF NOT EXISTS biz_uploads (local TEXT PRIMARY KEY, url TEXT NOT NULL);',
    )).catch(e => { uploadsReady = null; throw e; });
  }
  return uploadsReady;
};

// Yerel yol ya da indirme bağlantısından dosya adı (ör. "abc-123-0.jpg").
export function fileName(p: string): string {
  if (/^https?:/.test(p)) {
    const m = decodeURIComponent(p.split('?')[0]).match(/([^/]+)$/);
    return m ? m[1] : p;
  }
  return p.split('/').pop() || p;
}

async function uploadedUrl(p: string): Promise<string> {
  if (/^https?:/.test(p)) return p;
  await ensureUploads();
  const row = await (await getDB()).getFirstAsync<{ url: string }>('SELECT url FROM biz_uploads WHERE local = ?', [p]);
  return row?.url ?? '';
}

async function uploadFile(p: string, path: string): Promise<string> {
  if (/^https?:/.test(p)) return p;
  await ensureUploads();
  const d = await getDB();
  const cached = await d.getFirstAsync<{ url: string }>('SELECT url FROM biz_uploads WHERE local = ?', [p]);
  if (cached) return cached.url;
  const blob = await (await fetch(p)).blob();
  const r = ref(storage, path);
  await uploadBytes(r, blob, { contentType: 'image/jpeg' });
  const url = await getDownloadURL(r);
  await d.runAsync('INSERT OR REPLACE INTO biz_uploads (local, url) VALUES (?, ?)', [p, url]);
  return url;
}

// Klasörde, artık işte olmayan fotoğrafları siler.
async function pruneFolder(folder: string, keep: Set<string>) {
  const res = await listAll(ref(storage, folder));
  await Promise.all(res.items.filter(i => !keep.has(i.name)).map(i => deleteObject(i)));
}

// ── Yeni cihazda geri yükleme ─────────────────────────────────────────────
export async function fetchAll(): Promise<{
  profile: Record<string, unknown> | null;
  vehicles: Record<string, unknown>[];
  jobs: Record<string, unknown>[];
}> {
  init();
  const u = auth.currentUser;
  if (!u) throw new Error('not-signed-in');
  const [b, vs, js] = await Promise.all([
    getDoc(bizRef(u.uid)),
    getDocs(collection(db, 'businesses', u.uid, 'vehicles')),
    getDocs(collection(db, 'businesses', u.uid, 'jobs')),
  ]);
  const clean = (d: Record<string, unknown>) => { const { updatedAt, ...rest } = d; return rest; };
  return {
    profile: b.exists() && b.data().profile ? (b.data().profile as Record<string, unknown>) : null,
    vehicles: vs.docs.map(d => clean(d.data())),
    jobs: js.docs.map(d => clean(d.data())),
  };
}

// Hangi hesabın verisi bu telefonda (başka hesapla girilirse yerel veri temizlenir).
export const LOCAL_OWNER_KEY = 'bizOwnerUid';
export const getLocalOwner = () => getConfig(LOCAL_OWNER_KEY);
export const setLocalOwner = (uid: string) => setConfig(LOCAL_OWNER_KEY, uid);
