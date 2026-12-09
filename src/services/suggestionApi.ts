import {
  getClientId, getClientSecret, setClientSecret, clearClientSecret, rotateClientId,
  getConfig, setConfig,
} from './database';
import { getExpoPushToken } from '../notifications/pushToken';

const APPS_SCRIPT_URL = process.env.EXPO_PUBLIC_APPS_SCRIPT_URL ?? '';
const CONFIG_MISSING_ERROR = 'Danışmanlık servisi yapılandırılmamış. Lütfen uygulamayı güncelleyin.';
if (__DEV__ && !APPS_SCRIPT_URL) {
  // Derleme ortam değişkeni eksikse eskiden istekler sessizce boş adrese
  // gidip anlaşılmaz bir ağ hatası veriyordu — geliştirici konsolunda erkenden
  // uyar, kullanıcıya da net bir mesaj göster (aşağıdaki assertConfigured).
  console.warn('[suggestionApi] EXPO_PUBLIC_APPS_SCRIPT_URL tanımlı değil — Danışmanlık istekleri başarısız olacak.');
}
function assertConfigured(): void {
  if (!APPS_SCRIPT_URL) throw new Error(CONFIG_MISSING_ERROR);
}

export type SuggestionStatus = 'BEKLİYOR' | 'HAZIR' | 'GÖRÜLDÜ' | 'YOK';

export interface SuggestionResult {
  status:         SuggestionStatus;
  recommendation: string | null;
  requestId:      string | null;
  name:           string | null;
  budget:         string | null;
  yearMin:        string | null;
  yearMax:        string | null;
  brand:          string | null;
  fuel:           string | null;
  caseType:       string[] | string | null;
  createdAt:      string | null;
  remaining:      number | null;
}

export interface SimpleResult {
  status:    SuggestionStatus;
  answer:    string | null;
  name:      string | null;
  ilanNo:    string | null;
  message:   string | null;
  requestId: string | null;
  createdAt: string | null;
  remaining: number | null;
}

export interface SubmitRequest {
  clientId:    string;
  name:        string;
  budget:      string;
  yearMin:     string;
  yearMax:     string;
  brand:       string;
  caseType:    string;
  fuel:        string;
  gear:        string;
  description: string;
}

export interface SimpleRequest {
  clientId: string;
  name:     string;
  ilanNo:   string;
  message:  string;
}

// "Satacağım Araç" akışındaki 11 kaporta parçası — önden arkaya doğru,
// apps-script/Code.gs#SELL_PANEL_COLUMNS ile aynı sıra/anahtarlar (Sheets
// sütunları bu sırayla yazılır/okunur, sıra değişirse ikisi birlikte güncellenmeli).
export const SELL_PANEL_KEYS = [
  'Kaput', 'SolÖnÇamurluk', 'SağÖnÇamurluk', 'SolÖnKapı', 'SağÖnKapı',
  'Tavan', 'SolArkaKapı', 'SağArkaKapı', 'SolArkaÇamurluk', 'SağArkaÇamurluk',
  'Bagaj',
] as const;

export type SellPanelKey    = typeof SELL_PANEL_KEYS[number];
export type SellPanelStatus = 'Orijinal' | 'Değişen' | 'Boyalı';
export type SellPanels      = Record<SellPanelKey, SellPanelStatus>;
// Satış fiyatını belirgin biçimde etkileyen iki donanım bilgisi (otomatik +
// cam tavanlı araç, manuel ve cam tavansız eşine göre ~200-250 bin TL fark
// edebiliyor) — bu yüzden satış formunda zorunlu.
export type SellGear    = 'Otomatik' | 'Manuel';
export type SellSunroof = 'Var' | 'Yok';

export interface SellEstimateRequest {
  clientId:    string;
  name:        string;
  brand:       string;
  model:       string;
  package:     string;
  year:        string;
  km:          string;
  panels:      SellPanels;
  heavyDamage: boolean;
  gear:        SellGear;
  sunroof:     SellSunroof;
}

export interface SellEstimateResult {
  status:      SuggestionStatus;
  price:       string | null;
  requestId:   string | null;
  name:        string | null;
  brand:       string | null;
  model:       string | null;
  package:     string | null;
  year:        string | null;
  km:          string | null;
  panels:      Partial<SellPanels> | null;
  heavyDamage: boolean;
  // Bu alanlar eklenmeden önce gönderilmiş isteklerde boş/"Belirtilmedi" gelir.
  gear?:       string | null;
  sunroof?:    string | null;
  createdAt:   string | null;
}

const AUTH_ERROR = 'Yetkisiz istek.';
const REGISTER_REFUSED = 'Kayıt oluşturulamadı.';
const REQUEST_TIMEOUT_MS = 35000;
const TIMEOUT_ERROR = 'Sunucu şu anda yanıt vermekte gecikiyor. Lütfen birkaç saniye sonra tekrar deneyin.';
const INVALID_RESPONSE = 'Sunucudan geçersiz yanıt alındı. Lütfen tekrar deneyin.';
const NETWORK_ERROR = 'İnternet bağlantısı yok görünüyor. Bağlantınızı kontrol edip tekrar deneyin.';

// Apps Script bazen 20+ saniye gecikebiliyor — zaman aşımı olmadan fetch
// sonsuza kadar bekler, kullanıcı hiçbir geri bildirim almadan ekranda
// takılı kalır. Bu, isteği makul bir sürede kesip net bir hata verir.
async function fetchWithTimeout(url: string, options?: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw new Error(TIMEOUT_ERROR);
    // React Native'in fetch polyfill'i internet yokken/DNS çözülemezken ham
    // İngilizce "Network request failed" (TypeError) fırlatır — kullanıcı bunu
    // olduğu gibi görüyordu. Anlaşılır bir Türkçe mesaja çeviriyoruz.
    if (err instanceof TypeError) throw new Error(NETWORK_ERROR);
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

// Google bazen JSON yerine HTML hata sayfası döndürür (kota, geçici arıza);
// kullanıcıya "JSON Parse error" yerine anlaşılır bir mesaj gösterilir.
async function readJson(response: Response): Promise<any> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(INVALID_RESPONSE);
  }
}

// Her cihaz için Apps Script'ten kişiye özel bir yetkilendirme sırrı alır ve
// yerelde saklar. Eskiden tüm kullanıcılar için tek/sabit bir secretKey
// uygulama bundle'ına gömülüydü (SEC-001) — artık her clientId'nin kendi
// sırrı var ve bu sır hiçbir zaman uygulama koduna/bundle'ına gömülmüyor.
async function registerSecret(clientId: string): Promise<string> {
  assertConfigured();
  const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
    method: 'POST',
    redirect: 'follow',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'register', clientId }),
  });
  if (!response.ok) throw new Error('Sunucuya ulaşılamadı. Lütfen tekrar deneyin.');
  const result = await readJson(response);
  if (!result.success || !result.secret) throw new Error(result.error || REGISTER_REFUSED);

  await setClientSecret(result.secret);
  // Yeni kayıt = sunucuda bu kimliğin satırı yeni açıldı (ör. Clients sayfası
  // temizlendi); eski bildirim adresi orada artık YOK. Gönderildi işareti
  // silinmezse syncPushToken adresi bir daha göndermiyor, uzman yanıtladığında
  // bildirim gidecek adres bulunamıyordu.
  await setConfig('pushTokenSent', '');
  return result.secret;
}

interface Credentials { clientId: string; secret: string }

// Sunucu bu clientId için yeniden kayıt vermeyi açıkça reddederse (kayıt zaten
// var ama yerelde eşleşen sır yok) cihaz kilitli kalmasın diye yeni kimlik alır.
// Ağ/zaman aşımı hatalarında kimlik değiştirilmez.
async function registerOrRotate(clientId: string): Promise<Credentials> {
  try {
    return { clientId, secret: await registerSecret(clientId) };
  } catch (err) {
    if (err instanceof Error && err.message === REGISTER_REFUSED) {
      const newId = await rotateClientId();
      return { clientId: newId, secret: await registerSecret(newId) };
    }
    throw err;
  }
}

// Kimlik alma/yenileme işlemleri aynı anda yalnızca bir kez çalışır: durum
// kontrolü ve gönderim eşzamanlı başlarsa iki kayıt isteği çakışıp sunucunun
// ikinciyi reddetmesine ve gereksiz yere kimlik değişmesine yol açardı.
let credentialsInFlight: Promise<Credentials> | null = null;
let refreshInFlight: Promise<Credentials> | null = null;

function ensureCredentials(): Promise<Credentials> {
  if (!credentialsInFlight) {
    credentialsInFlight = (async () => {
      const clientId = await getClientId();
      const existing = await getClientSecret();
      if (existing) return { clientId, secret: existing };
      return registerOrRotate(clientId);
    })().finally(() => { credentialsInFlight = null; });
  }
  return credentialsInFlight;
}

function refreshCredentials(failed: Credentials): Promise<Credentials> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const clientId = await getClientId();
      const stored = await getClientSecret();
      // Başka bir istek sırrı zaten yenilemişse tekrar yenileme.
      if (stored && stored !== failed.secret) return { clientId, secret: stored };
      await clearClientSecret();
      return registerOrRotate(clientId);
    })().finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

// Sunucu tarafında kayıt silinmiş/değişmişse yerelde saklanan sır geçersiz
// kalabilir ("Yetkisiz istek" hatası) — bu durumda sırrı temizleyip yeniden
// kayıt olur ve isteği bir kez daha dener, kullanıcı hiçbir şey yapmadan.
// clientId her zaman veritabanından okunur; çağıranın verdiği değer eski
// (döndürülmüş) olabilir.
async function withAuthRetry<T>(run: (creds: Credentials) => Promise<T>): Promise<T> {
  assertConfigured();
  const creds = await ensureCredentials();
  try {
    return await run(creds);
  } catch (err) {
    if (err instanceof Error && err.message === AUTH_ERROR) {
      return run(await refreshCredentials(creds));
    }
    throw err;
  }
}

// Salt okunur isteklerde (durum kontrolü) geçici hatalarda (zaman aşımı,
// bozuk yanıt) bir kez daha dener — Apps Script'in ara sıra 20+ saniyelik
// gecikmeleri ve geçici hata sayfaları genelde tek seferliktir.
async function retryOnTransient<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof Error && (err.message === TIMEOUT_ERROR || err.message === INVALID_RESPONSE)) {
      return fn();
    }
    throw err;
  }
}

// Gönderim zaman aşımına/ağ hatasına uğradığında istek sunucuya ulaşmış olabilir.
// Kullanıcıya hata gösterip tekrar göndermesini istemeden önce bekleyen bir
// kayıt olup olmadığına bakılır (mükerrer istek oluşmasın).
async function landedDespiteError(err: unknown, check: () => Promise<{ status: SuggestionStatus }>): Promise<boolean> {
  const transient = err instanceof TypeError ||
    (err instanceof Error && (err.message === TIMEOUT_ERROR || err.message === INVALID_RESPONSE || err.message === NETWORK_ERROR));
  if (!transient) return false;
  try {
    return (await check()).status === 'BEKLİYOR';
  } catch {
    return false;
  }
}

export async function submitSuggestion(data: SubmitRequest): Promise<void> {
  try {
    await withAuthRetry(async ({ clientId, secret }) => {
      const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'submit', ...data, clientId, secret }),
      });
      if (!response.ok) throw new Error('İstek gönderilemedi.');
      const result = await readJson(response);
      if (!result.success) throw new Error(result.error || 'Bir hata oluştu.');
    });
  } catch (err) {
    if (await landedDespiteError(err, () => checkSuggestion(data.clientId))) return;
    throw err;
  }
}

export async function submitEvaluation(data: SimpleRequest): Promise<void> {
  try {
    await withAuthRetry(async ({ clientId, secret }) => {
      const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'evalSubmit', ...data, clientId, secret }),
      });
      if (!response.ok) throw new Error('İstek gönderilemedi.');
      const result = await readJson(response);
      if (!result.success) throw new Error(result.error || 'Bir hata oluştu.');
    });
  } catch (err) {
    if (await landedDespiteError(err, () => checkEvaluation(data.clientId))) return;
    throw err;
  }
}

export async function submitSellEstimate(data: SellEstimateRequest): Promise<void> {
  try {
    await withAuthRetry(async ({ clientId, secret }) => {
      const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'sellSubmit', ...data, clientId, secret }),
      });
      if (!response.ok) throw new Error('İstek gönderilemedi.');
      const result = await readJson(response);
      if (!result.success) throw new Error(result.error || 'Bir hata oluştu.');
    });
  } catch (err) {
    if (await landedDespiteError(err, () => checkSellEstimate(data.clientId))) return;
    throw err;
  }
}

// Durum sorguları POST ile gider (secret gövdede) — eskiden GET sorgu dizesinde
// (?...&secret=...) gidiyordu, bu URL erişim günlüklerinde görünebilirdi.
// Sunucu tarafı da (apps-script/Code.gs) buna göre güncellendi; ikisi birlikte
// dağıtılmalı (Apps Script'te "Yeni sürüm" ile yeniden yayınlanmadıkça eski
// davranış sunucuda kalmaya devam eder).
export async function checkEvaluation(_clientId: string): Promise<SimpleResult> {
  return withAuthRetry(({ clientId, secret }) => retryOnTransient(async () => {
    const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'checkEval', clientId, secret }),
    });
    if (!response.ok) throw new Error('Durum kontrol edilemedi.');
    const result = await readJson(response);
    if (!result.success) throw new Error(result.error || 'Bir hata oluştu.');
    return result as SimpleResult;
  }));
}

export async function checkSuggestion(_clientId: string): Promise<SuggestionResult> {
  return withAuthRetry(({ clientId, secret }) => retryOnTransient(async () => {
    const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'check', clientId, secret }),
    });
    if (!response.ok) throw new Error('Durum kontrol edilemedi.');
    const result = await readJson(response);
    if (!result.success) throw new Error(result.error || 'Bir hata oluştu.');
    return result as SuggestionResult;
  }));
}

export async function checkSellEstimate(_clientId: string): Promise<SellEstimateResult> {
  return withAuthRetry(({ clientId, secret }) => retryOnTransient(async () => {
    const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'checkSell', clientId, secret }),
    });
    if (!response.ok) throw new Error('Durum kontrol edilemedi.');
    const result = await readJson(response);
    if (!result.success) throw new Error(result.error || 'Bir hata oluştu.');
    return result as SellEstimateResult;
  }));
}

export async function markAsSeen(_clientId: string, target: 'suggestion' | 'evaluation' | 'sell' = 'suggestion'): Promise<void> {
  await withAuthRetry(async ({ clientId, secret }) => {
    await fetchWithTimeout(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'markSeen', secret, clientId, target }),
    });
  });
}

// Hâlâ "BEKLİYOR" durumundaki bir isteği geri çeker — eskiden uzman hiç
// yanıtlamazsa kullanıcı yeni istek gönderemiyordu ("Zaten aktif bir isteğiniz
// var"), bu tek çıkış yoluydu. Uzman zaten yanıtladıysa (HAZIR/GÖRÜLDÜ) sunucu
// isteği reddeder; o durumda kullanıcı cevabı görüp normal akışla devam eder.
async function cancelRequest(action: 'cancel' | 'cancelEval' | 'cancelSell'): Promise<void> {
  await withAuthRetry(async ({ clientId, secret }) => {
    const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, clientId, secret }),
    });
    if (!response.ok) throw new Error('İstek iptal edilemedi.');
    const result = await readJson(response);
    if (!result.success) throw new Error(result.error || 'İstek iptal edilemedi.');
  });
}

export const cancelSuggestion = (): Promise<void> => cancelRequest('cancel');
export const cancelEvaluation = (): Promise<void> => cancelRequest('cancelEval');
export const cancelSellEstimate = (): Promise<void> => cancelRequest('cancelSell');

// Mesajlar ekranından, uzman ilk yanıtını verdikten sonra gönderilebilen takip
// mesajı — yeni bir istek açmaz, mevcut son satırın açıklama/mesaj hücresine
// eklenir ve durum tekrar BEKLİYOR'a döner. Sunucu kalan hakkı (MAX_FOLLOWUPS'tan
// başlar) döndürür; -1 döndüğünde gerçek sayı bilinmiyor demektir (zaman aşımı
// ama istek muhtemelen ulaşmış) — çağıran taraf checkStatus/forceCheck ile
// gerçek durumu tazelemeli.
export const FOLLOWUP_MAX_LENGTH = 500;

export async function sendFollowUp(
  message: string,
  target: 'suggestion' | 'evaluation' = 'suggestion',
): Promise<number> {
  try {
    return await withAuthRetry(async ({ clientId, secret }) => {
      const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'followUp', clientId, secret, target, message }),
      });
      if (!response.ok) throw new Error('Mesaj gönderilemedi.');
      const result = await readJson(response);
      if (!result.success) throw new Error(result.error || 'Mesaj gönderilemedi.');
      return typeof result.remaining === 'number' ? result.remaining : 0;
    });
  } catch (err) {
    const check = target === 'evaluation' ? checkEvaluation : checkSuggestion;
    if (await landedDespiteError(err, () => check(''))) return -1;
    throw err;
  }
}

export type ConsultingRecordType = 'suggestion' | 'evaluation' | 'sell';
export type ConsultingRecordStatus = 'BEKLİYOR' | 'HAZIR' | 'GÖRÜLDÜ' | 'İPTAL EDİLDİ';

export interface ConsultingRecord {
  type:      ConsultingRecordType;
  requestId: string;
  name:      string | null;
  createdAt: string;
  status:    ConsultingRecordStatus;
  answer:    string | null;
  // Uzmana gönderilebilecek kalan takip mesajı hakkı (yalnızca kriter/alım
  // istekleri; satış tahmininde takip mesajı yok).
  remaining?: number | null;
  details: {
    brand?:       string;
    budget?:      string;
    yearMin?:     string;
    yearMax?:     string;
    caseType?:    string;
    fuel?:        string;
    gear?:        string;
    message?:     string;
    ilanNo?:      string;
    model?:       string;
    package?:     string;
    year?:        string;
    km?:          string;
    heavyDamage?: boolean;
    panels?:      Partial<SellPanels>;
    sunroof?:     string;
  };
}

// Danışmanlık Kayıtlarım — üç akıştaki tüm istekler (yanıt bekleyen ve iptal
// edilenler dahil), en yeniden eskiye. Mesajlar ekranının aksine uzman
// yanıtlamadan önce de kullanıcı ne gönderdiğini görebilsin diye.
export async function fetchConsultingRecords(): Promise<ConsultingRecord[]> {
  return withAuthRetry(({ clientId, secret }) => retryOnTransient(async () => {
    const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'records', clientId, secret }),
    });
    if (!response.ok) throw new Error('Kayıtlar yüklenemedi.');
    const result = await readJson(response);
    if (!result.success) throw new Error(result.error || 'Bir hata oluştu.');
    return (result.items || []) as ConsultingRecord[];
  }));
}

// Telefonun push adresini sunucuya bildirir ki uzman cevabı hazırladığında
// uygulama kapalıyken bildirim gönderilebilsin. Adres (bu kimlik için)
// değişmediyse tekrar göndermez; hata sessizce yutulur (bildirim isteğe bağlıdır).
const PUSH_RESYNC_MS = 3 * 24 * 60 * 60 * 1000;

export async function syncPushToken(): Promise<void> {
  try {
    const token = await getExpoPushToken();
    if (!token) return;

    // Aynı adres son 3 gün içinde gönderildiyse tekrar gönderme. Süre sınırı,
    // sunucudaki adres herhangi bir nedenle silinirse (sayfa temizliği, Expo
    // "DeviceNotRegistered" sonrası temizlik) kendiliğinden onarılsın diye.
    const sentKey = `${await getClientId()}|${token}`;
    const sentAt = Number((await getConfig('pushTokenSentAt')) || 0);
    if ((await getConfig('pushTokenSent')) === sentKey && Date.now() - sentAt < PUSH_RESYNC_MS) return;

    const usedClientId = await withAuthRetry(async ({ clientId, secret }) => {
      const response = await fetchWithTimeout(APPS_SCRIPT_URL, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'setPushToken', clientId, secret, pushToken: token }),
      });
      if (!response.ok) throw new Error('Bildirim kaydı yapılamadı.');
      const result = await readJson(response);
      if (!result.success) throw new Error(result.error || 'Bildirim kaydı yapılamadı.');
      return clientId;
    });
    await setConfig('pushTokenSent', `${usedClientId}|${token}`);
    await setConfig('pushTokenSentAt', String(Date.now()));
  } catch {
    // sessizce geç
  }
}
