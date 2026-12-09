// Giden kutusu: telefondaki değişiklikler önce buraya yazılır, internet ve
// oturum varken Firebase'e gönderilir. Aynı belgeye ardışık değişiklikler tek
// satırda birleşir (yalnızca en son hali gönderilir). Gönderilemeyen satır
// kutuda kalır; uygulama açılınca / ekrana dönülünce yeniden denenir.
import { getDB } from '../services/database';
import { applyOp, CloudOp, currentUser } from './cloud';
import { isPermanentCloudError } from './cloudErrors';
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
//
// İki tür hata ayrılır (bkz. cloudErrors.ts):
//  • GEÇİCİ (ağ yok, sunucu meşgul…): sıra korunur — rapor, fotoğrafları
//    yüklenmeden gönderilmesin — kuyruk burada durur, sonra yeniden denenir.
//  • KALICI (kural reddi, geçersiz veri): aynı satır asla başarılı olmayacağı için
//    kuyruğun GERİSİNİ bloke etmemeli. Aksi halde tek bir reddedilen kayıt, o
//    andan sonraki TÜM değişikliklerin buluta (yani yedeğe) gitmesini sonsuza dek
//    engellerdi. Satır silinmez (veri kaybı yok), kuyrukta kalır ve sayıya dahildir.
//    Tek istisna bağımlılık: atlanan bir iş kaydının RAPORU da bekler (aşağıda).
export function flush(): Promise<number> {
  if (!flushing) {
    flushing = (async () => {
      await ensureOutbox();
      const db = await getDB();
      const remaining = async () =>
        (await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM biz_outbox'))?.c ?? 0;
      if (!currentUser()) return remaining();
      const skipped = new Set<string>();
      // Gönderim sürerken kuyruğa yeni kayıt düşebilir (ör. iş kaydı gönderilirken
      // raporun güncellenmesi); kuyruk boşalana ya da bir hata olana kadar devam et.
      for (let round = 0; round < 20; round++) {
        const rows = (await db.getAllAsync<{ key: string; op: string; ts: string }>(
          'SELECT * FROM biz_outbox ORDER BY ts',
        )).filter(r => !skipped.has(r.key));
        if (!rows.length) break;
        for (const row of rows) {
          try {
            await applyOp(JSON.parse(row.op) as CloudOp);
            // Gönderim sırasında aynı belge yeniden değiştiyse (ts farklı) silme.
            await db.runAsync('DELETE FROM biz_outbox WHERE key = ? AND ts = ?', [row.key, row.ts]);
          } catch (e) {
            if (isPermanentCloudError(e)) {
              skipped.add(row.key);
              // Rapor, iş kaydı gönderilirken yüklenen fotoğrafların bağlantılarını kullanır
              // (cloud.applyOp). İş satırı atlandıysa ona bağlı rapor da bu turda beklesin;
              // aksi halde rapor fotoğrafsız yayınlanır ve sonradan düzelmez.
              const failed = JSON.parse(row.op) as CloudOp;
              if (failed.kind === 'job' && failed.data?.reportToken) skipped.add(`report/${String(failed.data.reportToken)}`);
              continue;
            }
            return Math.max(await remaining(), 1);
          }
        }
      }
      return remaining();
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
