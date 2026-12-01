// Giden kutusu: telefondaki değişiklikler önce buraya yazılır, internet ve
// oturum varken Firebase'e gönderilir. Aynı belgeye ardışık değişiklikler tek
// satırda birleşir (yalnızca en son hali gönderilir). Gönderilemeyen satır
// kutuda kalır; uygulama açılınca / ekrana dönülünce yeniden denenir.
import { getDB } from '../services/database';
import { applyOp, CloudOp, currentUser } from './cloud';
import { BizJob, BizVehicle, BusinessProfile, DEFAULT_THANK_YOU } from './types';
import { reportIssues } from './checklist';

let tableReady: Promise<void> | null = null;
const ensureOutbox = () => {
  if (!tableReady) {
    tableReady = getDB().then(db => db.execAsync(
      'CREATE TABLE IF NOT EXISTS biz_outbox (key TEXT PRIMARY KEY, op TEXT NOT NULL, ts TEXT NOT NULL);',
    )).catch(e => { tableReady = null; throw e; });
  }
  return tableReady;
};

const keyOf = (op: CloudOp) => (op.kind === 'profile' ? 'profile' : `${op.kind}/${op.id}`);

export async function enqueue(op: CloudOp) {
  await ensureOutbox();
  const db = await getDB();
  await db.runAsync('INSERT OR REPLACE INTO biz_outbox (key, op, ts) VALUES (?, ?, ?)',
    [keyOf(op), JSON.stringify(op), new Date().toISOString()]);
  flush().catch(() => {});
}

let flushing: Promise<number> | null = null;

// Bekleyen değişiklikleri gönderir; gönderilemeyen kalır. Kalan sayısını döner.
export function flush(): Promise<number> {
  if (!flushing) {
    flushing = (async () => {
      await ensureOutbox();
      const db = await getDB();
      if (!currentUser()) {
        const r = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM biz_outbox');
        return r?.c ?? 0;
      }
      // Gönderim sürerken kuyruğa yeni kayıt düşebilir (ör. iş kaydı gönderilirken
      // raporun güncellenmesi); kuyruk boşalana ya da bir hata olana kadar devam et.
      for (let round = 0; round < 20; round++) {
        const rows = await db.getAllAsync<{ key: string; op: string; ts: string }>('SELECT * FROM biz_outbox ORDER BY ts');
        if (!rows.length) return 0;
        for (const row of rows) {
          try {
            await applyOp(JSON.parse(row.op) as CloudOp);
            // Gönderim sırasında aynı belge yeniden değiştiyse (ts farklı) silme.
            await db.runAsync('DELETE FROM biz_outbox WHERE key = ? AND ts = ?', [row.key, row.ts]);
          } catch {
            // Sırayı bozma: rapor, fotoğrafları yüklenmeden gönderilmesin.
            const r = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM biz_outbox');
            return r?.c ?? 1;
          }
        }
      }
      const r = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM biz_outbox');
      return r?.c ?? 0;
    })().finally(() => { flushing = null; });
  }
  return flushing;
}

export async function pendingCount(): Promise<number> {
  await ensureOutbox();
  const db = await getDB();
  const r = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM biz_outbox');
  return r?.c ?? 0;
}

export async function clearOutbox() {
  await ensureOutbox();
  const db = await getDB();
  await db.runAsync('DELETE FROM biz_outbox');
}

// Müşterinin göreceği rapor: kişisel müşteri verisi (ad/telefon) konmaz.
export function reportPayload(biz: BusinessProfile, vehicle: BizVehicle, job: BizJob): Record<string, unknown> {
  return {
    v: 1,
    // logoUri ve photos yerel yollardır; gönderimde (cloud.applyOp) yüklenmiş
    // dosyaların bağlantılarıyla değiştirilir.
    biz: { name: biz.name, phone: biz.phone, address: biz.address, thankYou: biz.thankYou || DEFAULT_THANK_YOU, logoUri: biz.logoUri },
    vehicle: { plate: vehicle.plate, brand: vehicle.brand, model: vehicle.model },
    job: {
      date: job.date, km: job.km ?? null, operations: job.operations,
      costMode: job.costMode ?? 'split', laborCost: job.laborCost ?? null, partsCost: job.partsCost ?? null,
      totalCost: job.totalCost ?? null, note: job.note ?? null,
      warranty: job.warranty ?? null, nextService: job.nextService ?? null,
      // Kontrol listesinden YALNIZCA "acil" ve "takip" maddeler; "iyi" işaretlenenler
      // müşteriye gitmez (bkz. checklist.ts#reportIssues).
      inspection: (() => {
        const issues = reportIssues(job.inspection).map(i => ({
          label: i.label, status: i.status, note: i.note ?? null,
          withinKm: i.withinKm ?? null, dueKm: i.dueKm ?? null, byDate: i.byDate ?? null,
        }));
        return issues.length ? issues : null;
      })(),
      photos: job.photos,
    },
  };
}
