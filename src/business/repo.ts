// İşletme verisi deposu. Telefon (SQLite) asıl çalışma deposu; her değişiklik
// giden kutusuna (biz_outbox) yazılır ve sync.ts tarafından Firebase'e
// gönderilir. Ekranlar yalnızca bu dosyadaki fonksiyonları kullanır.
import * as FileSystem from 'expo-file-system/legacy';
import { v4 as uuidv4 } from 'uuid';
import { getDB, getConfig, setConfig } from '../services/database';
import { normalizePlate } from '../utils/plate';
import {
  BizJob, BizVehicle, BusinessProfile, JobDraft, VehicleSummary,
} from './types';
import { isWarrantyActive, todayIso } from './format';
import { enqueue, reportPayload } from './sync';

let ready: Promise<void> | null = null;

const ensureTables = (): Promise<void> => {
  if (!ready) {
    ready = (async () => {
      const db = await getDB();
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS biz_vehicles (
          id            TEXT PRIMARY KEY,
          plate         TEXT NOT NULL,
          brand         TEXT NOT NULL DEFAULT '',
          model         TEXT NOT NULL DEFAULT '',
          customerName  TEXT NOT NULL DEFAULT '',
          customerPhone TEXT NOT NULL DEFAULT '',
          createdAt     TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS biz_vehicles_plate ON biz_vehicles(plate);
        CREATE TABLE IF NOT EXISTS biz_jobs (
          id          TEXT PRIMARY KEY,
          vehicleId   TEXT NOT NULL,
          date        TEXT NOT NULL,
          data        TEXT NOT NULL,
          createdAt   TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS biz_jobs_vehicle ON biz_jobs(vehicleId, date);
        CREATE TABLE IF NOT EXISTS biz_outbox (
          key      TEXT PRIMARY KEY,
          op       TEXT NOT NULL,
          ts       TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS biz_parts (
          name     TEXT PRIMARY KEY,
          lastUsed TEXT NOT NULL,
          uses     INTEGER NOT NULL DEFAULT 1
        );
      `);
    })().catch(err => { ready = null; throw err; });
  }
  return ready;
};

// ── Profil ───────────────────────────────────────────────────────────────
const PROFILE_KEY = 'bizProfile';

export const getProfile = async (): Promise<BusinessProfile | null> => {
  const raw = await getConfig(PROFILE_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw) as BusinessProfile; } catch { return null; }
};

export const saveProfile = async (p: BusinessProfile): Promise<void> => {
  let logoUri = p.logoUri;
  if (logoUri && !/^https:/.test(logoUri) && !logoUri.startsWith(FileSystem.documentDirectory ?? '#')) {
    logoUri = await persistImage(logoUri, `logo-${Date.now()}`);
  }
  await setConfig(PROFILE_KEY, JSON.stringify({ ...p, logoUri }));
  await enqueue({ kind: 'profile', data: { ...p, logoUri } as Record<string, unknown> });
};


// ── Fotoğraflar ──────────────────────────────────────────────────────────
// Seçici/kamera dosyaları önbellek klasöründe durur ve sistem silebilir;
// kalıcı klasöre kopyalanır.
const PHOTO_DIR = `${FileSystem.documentDirectory}biz-photos/`;
const persistImage = async (uri: string, name: string): Promise<string> => {
  await FileSystem.makeDirectoryAsync(PHOTO_DIR, { intermediates: true }).catch(() => {});
  const dest = `${PHOTO_DIR}${name}.jpg`;
  await FileSystem.copyAsync({ from: uri, to: dest });
  return dest;
};
const deleteImages = async (uris: string[]) => {
  await Promise.all(uris.filter(u => u.startsWith(PHOTO_DIR))
    .map(u => FileSystem.deleteAsync(u, { idempotent: true }).catch(() => {})));
};

// ── Araçlar ──────────────────────────────────────────────────────────────
interface VehicleRow extends BizVehicle {}

export const findVehicleByPlate = async (plate: string): Promise<BizVehicle | null> => {
  await ensureTables();
  const db = await getDB();
  return (await db.getFirstAsync<VehicleRow>(
    'SELECT * FROM biz_vehicles WHERE plate = ?', [normalizePlate(plate)],
  )) ?? null;
};

export const getVehicle = async (id: string): Promise<BizVehicle | null> => {
  await ensureTables();
  const db = await getDB();
  return (await db.getFirstAsync<VehicleRow>('SELECT * FROM biz_vehicles WHERE id = ?', [id])) ?? null;
};

export const saveVehicle = async (v: Omit<BizVehicle, 'id' | 'createdAt'> & { id?: string }): Promise<BizVehicle> => {
  await ensureTables();
  const db = await getDB();
  const plate = normalizePlate(v.plate);
  const existing = await findVehicleByPlate(plate);
  if (existing && existing.id !== v.id) {
    throw new Error('Bu plakayla kayıtlı bir araç zaten var.');
  }
  const full: BizVehicle = {
    id: v.id ?? uuidv4(),
    plate,
    brand: v.brand.trim(),
    model: v.model.trim(),
    customerName: v.customerName.trim(),
    customerPhone: v.customerPhone.trim(),
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  if (v.id) {
    await db.runAsync(
      'UPDATE biz_vehicles SET plate=?, brand=?, model=?, customerName=?, customerPhone=? WHERE id=?',
      [full.plate, full.brand, full.model, full.customerName, full.customerPhone, full.id],
    );
  } else {
    await db.runAsync(
      'INSERT INTO biz_vehicles (id, plate, brand, model, customerName, customerPhone, createdAt) VALUES (?,?,?,?,?,?,?)',
      [full.id, full.plate, full.brand, full.model, full.customerName, full.customerPhone, full.createdAt],
    );
  }
  await enqueue({ kind: 'vehicle', id: full.id, data: { ...full } });
  return full;
};

export const deleteVehicle = async (id: string): Promise<void> => {
  await ensureTables();
  const db = await getDB();
  const jobs = await listJobs(id);
  await deleteImages(jobs.flatMap(j => j.photos));
  await db.runAsync('DELETE FROM biz_jobs WHERE vehicleId = ?', [id]);
  await db.runAsync('DELETE FROM biz_vehicles WHERE id = ?', [id]);
  for (const j of jobs) {
    await enqueue({ kind: 'job', id: j.id, data: null });
    if (j.sentAt) await enqueue({ kind: 'report', id: j.reportToken, data: null });
  }
  await enqueue({ kind: 'vehicle', id, data: null });
};

// Ana listedeki araçlar: en son iş yapılan en üstte.
export const listVehicles = async (): Promise<VehicleSummary[]> => {
  await ensureTables();
  const db = await getDB();
  const vehicles = await db.getAllAsync<VehicleRow>('SELECT * FROM biz_vehicles');
  const jobs = await db.getAllAsync<{ vehicleId: string; date: string; data: string }>(
    'SELECT vehicleId, date, data FROM biz_jobs',
  );
  const byVehicle = new Map<string, { last?: string; count: number; active: number }>();
  for (const j of jobs) {
    const s = byVehicle.get(j.vehicleId) ?? { count: 0, active: 0 };
    s.count++;
    if (!s.last || j.date > s.last) s.last = j.date;
    try { if (isWarrantyActive((JSON.parse(j.data) as BizJob).warranty)) s.active++; } catch {}
    byVehicle.set(j.vehicleId, s);
  }
  return vehicles
    .map(v => {
      const s = byVehicle.get(v.id);
      return { ...v, lastJobDate: s?.last, jobCount: s?.count ?? 0, activeWarranties: s?.active ?? 0 };
    })
    .sort((a, b) => (b.lastJobDate ?? b.createdAt).localeCompare(a.lastJobDate ?? a.createdAt));
};

// ── İşler ────────────────────────────────────────────────────────────────
export const listJobs = async (vehicleId: string): Promise<BizJob[]> => {
  await ensureTables();
  const db = await getDB();
  const rows = await db.getAllAsync<{ data: string }>(
    'SELECT data FROM biz_jobs WHERE vehicleId = ? ORDER BY date DESC, createdAt DESC', [vehicleId],
  );
  return rows.map(r => JSON.parse(r.data) as BizJob);
};

export const getJob = async (id: string): Promise<BizJob | null> => {
  await ensureTables();
  const db = await getDB();
  const row = await db.getFirstAsync<{ data: string }>('SELECT data FROM biz_jobs WHERE id = ?', [id]);
  return row ? (JSON.parse(row.data) as BizJob) : null;
};

const writeJob = async (job: BizJob) => {
  const db = await getDB();
  await db.runAsync(
    'INSERT OR REPLACE INTO biz_jobs (id, vehicleId, date, data, createdAt) VALUES (?,?,?,?,?)',
    [job.id, job.vehicleId, job.date, JSON.stringify(job), job.createdAt],
  );
};

export const saveJob = async (draft: JobDraft, existing?: BizJob): Promise<BizJob> => {
  await ensureTables();
  const id = existing?.id ?? uuidv4();
  // Yeni eklenen fotoğrafları kalıcı klasöre al, çıkarılanları sil.
  const photos: string[] = [];
  for (let i = 0; i < draft.photos.length; i++) {
    const uri = draft.photos[i];
    // Telefondaki ya da buluttan gelmiş (https) fotoğraf olduğu gibi kalır.
    photos.push(uri.startsWith(PHOTO_DIR) || /^https:/.test(uri) ? uri : await persistImage(uri, `${id}-${Date.now()}-${i}`));
  }
  if (existing) await deleteImages(existing.photos.filter(p => !photos.includes(p)));

  const job: BizJob = {
    ...draft,
    photos,
    id,
    reportToken: existing?.reportToken ?? uuidv4().replace(/-/g, '') + uuidv4().replace(/-/g, '').slice(0, 8),
    sentAt: existing?.sentAt,
    createdAt: existing?.createdAt ?? new Date().toISOString(),
  };
  await writeJob(job);
  await enqueue({ kind: 'job', id: job.id, data: { ...job } });
  // Gönderilmiş bir rapor düzenlenirse müşterinin gördüğü sayfa da güncellenir.
  if (job.sentAt) await publishReport(job);
  await rememberParts(draft.operations.map(o => o.part).filter((p): p is string => !!p));
  return job;
};

export const markJobSent = async (job: BizJob): Promise<BizJob> => {
  const updated = { ...job, sentAt: new Date().toISOString() };
  await writeJob(updated);
  await enqueue({ kind: 'job', id: updated.id, data: { ...updated } });
  await publishReport(updated);
  return updated;
};

// Müşterinin linkle göreceği rapor (yalnızca rapor için gereken alanlar —
// müşterinin adı/telefonu gibi kişisel veriler rapora konmaz).
const publishReport = async (job: BizJob) => {
  const [vehicle, profile] = await Promise.all([getVehicle(job.vehicleId), getProfile()]);
  if (!vehicle || !profile) return;
  await enqueue({ kind: 'report', id: job.reportToken, data: reportPayload(profile, vehicle, job) });
};

export const deleteJob = async (job: BizJob): Promise<void> => {
  await ensureTables();
  const db = await getDB();
  await deleteImages(job.photos);
  await db.runAsync('DELETE FROM biz_jobs WHERE id = ?', [job.id]);
  await enqueue({ kind: 'job', id: job.id, data: null });
  if (job.sentAt) await enqueue({ kind: 'report', id: job.reportToken, data: null });
};

// ── Parça önerileri (işletmenin kendi geçmişinden) ──────────────────────
const rememberParts = async (parts: string[]) => {
  const db = await getDB();
  const now = new Date().toISOString();
  for (const p of parts.map(s => s.trim()).filter(Boolean)) {
    await db.runAsync(
      `INSERT INTO biz_parts (name, lastUsed, uses) VALUES (?, ?, 1)
       ON CONFLICT(name) DO UPDATE SET lastUsed = excluded.lastUsed, uses = uses + 1`,
      [p, now],
    );
  }
};

export const listParts = async (): Promise<string[]> => {
  await ensureTables();
  const db = await getDB();
  const rows = await db.getAllAsync<{ name: string }>('SELECT name FROM biz_parts ORDER BY uses DESC, lastUsed DESC LIMIT 300');
  return rows.map(r => r.name);
};

// İşletme istatistiği (ana ekran üst kartı)
export const getStats = async (): Promise<{ vehicles: number; jobsThisMonth: number; activeWarranties: number }> => {
  const list = await listVehicles();
  const db = await getDB();
  const monthPrefix = todayIso().slice(0, 7);
  const row = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM biz_jobs WHERE substr(date,1,7) = ?', [monthPrefix]);
  return {
    vehicles: list.length,
    jobsThisMonth: row?.c ?? 0,
    activeWarranties: list.reduce((s, v) => s + v.activeWarranties, 0),
  };
};

// ── Bugün / Garantiler ekranları için: tüm işler, araç bilgisiyle ──────────
export interface JobWithVehicle { job: BizJob; vehicle: BizVehicle }

export const listAllJobs = async (): Promise<JobWithVehicle[]> => {
  await ensureTables();
  const db = await getDB();
  const vehicles = await db.getAllAsync<VehicleRow>('SELECT * FROM biz_vehicles');
  const byId = new Map(vehicles.map(v => [v.id, v]));
  const rows = await db.getAllAsync<{ data: string }>('SELECT data FROM biz_jobs ORDER BY date DESC, createdAt DESC');
  const out: JobWithVehicle[] = [];
  for (const r of rows) {
    const job = JSON.parse(r.data) as BizJob;
    const vehicle = byId.get(job.vehicleId);
    if (vehicle) out.push({ job, vehicle });
  }
  return out;
};

// ── Hesap değişimi / geri yükleme ─────────────────────────────────────────
// Telefondaki tüm işletme verisini siler (başka hesapla girişte ya da çıkışta).
export const wipeLocalBusiness = async (): Promise<void> => {
  await ensureTables();
  const db = await getDB();
  const rows = await db.getAllAsync<{ data: string }>('SELECT data FROM biz_jobs');
  await deleteImages(rows.flatMap(r => { try { return (JSON.parse(r.data) as BizJob).photos; } catch { return []; } }));
  await db.execAsync('DELETE FROM biz_jobs; DELETE FROM biz_vehicles; DELETE FROM biz_parts; DELETE FROM biz_outbox;');
  await db.execAsync('CREATE TABLE IF NOT EXISTS biz_uploads (local TEXT PRIMARY KEY, url TEXT NOT NULL); DELETE FROM biz_uploads;');
  await setConfig(PROFILE_KEY, '');
  // Bu telefondaki veri artık hiçbir hesaba ait değil (tekrar girişte buluttan indirilsin).
  await setConfig('bizOwnerUid', '');
};

// Buluttaki verileri telefona yazar (yeni cihazda giriş). Fotoğraflar şimdilik
// bulutta olmadığı için bu cihazda görünmez.
export const restoreLocal = async (data: {
  profile: Record<string, unknown> | null;
  vehicles: Record<string, unknown>[];
  jobs: Record<string, unknown>[];
}): Promise<void> => {
  await ensureTables();
  const db = await getDB();
  if (data.profile) {
    // Buluttaki logo bağlantısı (logoUrl) telefonda logoUri olarak kullanılır.
    const { logoUrl, ...rest } = data.profile as Record<string, unknown> & { logoUrl?: string };
    await setConfig(PROFILE_KEY, JSON.stringify({ ...rest, logoUri: logoUrl || undefined }));
  }
  for (const raw of data.vehicles) {
    const v = raw as unknown as BizVehicle;
    await db.runAsync(
      'INSERT OR REPLACE INTO biz_vehicles (id, plate, brand, model, customerName, customerPhone, createdAt) VALUES (?,?,?,?,?,?,?)',
      [v.id, v.plate, v.brand ?? '', v.model ?? '', v.customerName ?? '', v.customerPhone ?? '', v.createdAt ?? new Date().toISOString()],
    );
  }
  for (const raw of data.jobs) {
    const j = { ...(raw as unknown as BizJob) };
    j.photos = (j.photos ?? []).filter(p => p.startsWith(PHOTO_DIR) || /^https:/.test(p));
    await writeJob(j);
    await rememberParts(j.operations.map(o => o.part).filter((p): p is string => !!p));
  }
};

// Bu telefonda hesapsız oluşturulmuş veriyi (ör. ilk deneme) yeni hesaba yükler.
export const enqueueAllLocal = async (): Promise<void> => {
  await ensureTables();
  const db = await getDB();
  const profile = await getProfile();
  if (profile) {
    await enqueue({ kind: 'profile', data: { ...profile } as Record<string, unknown> });
  }
  for (const v of await db.getAllAsync<VehicleRow>('SELECT * FROM biz_vehicles')) {
    await enqueue({ kind: 'vehicle', id: v.id, data: { ...v } });
  }
  for (const r of await db.getAllAsync<{ data: string }>('SELECT data FROM biz_jobs')) {
    const j = JSON.parse(r.data) as BizJob;
    await enqueue({ kind: 'job', id: j.id, data: { ...j } });
    if (j.sentAt) await publishReport(j);
  }
};
