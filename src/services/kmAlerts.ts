import * as Notifications from 'expo-notifications';
import { getDB, getConfig, setConfig } from './database';
import { loadCars, sortRecordsNewestFirst } from './storage';
import { parseDateString } from '../utils/dateUtils';

// Hedef km'ye kalan mesafe bu eşiklerin altına indikçe bir kez bildirim gider.
// 0 = hedef km'ye ulaşıldı/geçildi.
const LEVELS = [2000, 1000, 500, 0];

const fmtKm = (n: number): string => n.toLocaleString('tr-TR');

export interface LatestKm {
  km:     number;
  source: 'yakıt' | 'bakım';
  date:   string;
}

// Aracın bilinen en yüksek kilometresi (yakıt ve bakım kayıtları birlikte, aynı carId).
export async function getLatestKm(carId: string): Promise<LatestKm | null> {
  const db = await getDB();
  const fuel = await db.getFirstAsync<{ currentKm: number; date: string }>(
    'SELECT currentKm, date FROM fuel_records WHERE carId = ? ORDER BY currentKm DESC, rowid DESC LIMIT 1',
    [carId],
  );
  const maint = await db.getFirstAsync<{ km: number; date: string }>(
    'SELECT km, date FROM maintenance_records WHERE carId = ? AND km IS NOT NULL ORDER BY km DESC, rowid DESC LIMIT 1',
    [carId],
  );
  const f: LatestKm | null = fuel  ? { km: fuel.currentKm, source: 'yakıt', date: fuel.date  } : null;
  const m: LatestKm | null = maint ? { km: maint.km,       source: 'bakım', date: maint.date } : null;
  if (f && m) return f.km >= m.km ? f : m;
  return f ?? m;
}

// Aracın her bakım türü için EN SON kaydındaki "sonraki bakım km"sini güncel km ile karşılaştırır;
// hedefe 2000/1000/500 km kala (ve geçince) bildirim gönderir. Aynı eşik için tekrar göndermez.
// knownKm: az önce girilen km (yakıt/bakım kaydı); veritabanındaki en yüksek km ile birlikte değerlendirilir.
export async function checkKmDueForCar(carId: string, knownKm?: number): Promise<void> {
  try {
    const db = await getDB();
    const latest = await getLatestKm(carId);
    const current = Math.max(knownKm || 0, latest?.km || 0);
    if (!current) return;

    // Her türün EN SON (işlem tarihine göre) kaydı; hedefi yoksa o tür atlanır.
    const all = await db.getAllAsync<{ id: string; type: string; nextKm: number | null; date: string; km: number | null }>(
      'SELECT id, type, nextKm, date, km FROM maintenance_records WHERE carId = ? ORDER BY rowid DESC',
      [carId],
    );
    const seen = new Set<string>();
    const rows: { id: string; type: string; nextKm: number }[] = [];
    for (const r of sortRecordsNewestFirst(all)) {
      if (seen.has(r.type)) continue;
      seen.add(r.type);
      if (r.nextKm) rows.push({ id: r.id, type: r.type, nextKm: r.nextKm });
    }
    if (!rows.length) return;

    const car = await db.getFirstAsync<{ brand: string; model: string; nickname: string | null }>(
      'SELECT brand, model, nickname FROM cars WHERE id = ?',
      [carId],
    );
    const carName = car ? (car.nickname || `${car.brand} ${car.model}`) : 'Aracınız';

    for (const r of rows) {
      const remaining = r.nextKm - current;
      let level: number | null = null;
      for (const l of LEVELS) if (remaining <= l) level = l;   // sağlanan en sıkı eşik
      if (level === null) continue;

      const key = `kmAlert:${r.id}:${r.nextKm}`;
      const prev = await getConfig(key);
      if (prev !== null && Number(prev) <= level) continue;
      await setConfig(key, String(level));

      const due = remaining <= 0;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: due ? 'Bakım zamanı geldi' : 'Bakım yaklaşıyor',
          body: due
            ? `${carName} • ${r.type}: hedef km'ye (${fmtKm(r.nextKm)} km) ulaşıldı. Şu an ${fmtKm(current)} km.`
            : `${carName} • ${r.type}: şu an ${fmtKm(current)} km, hedef ${fmtKm(r.nextKm)} km. Yaklaşık ${fmtKm(remaining)} km kaldı.`,
        },
        trigger: null,
      });
    }
  } catch (err) {
    // Hatırlatıcı kritik bir akış değil; kayıt işlemini asla bozmasın.
    console.warn('checkKmDueForCar hatası:', err);
  }
}

export interface MaintenanceAlert {
  carId:   string;
  carName: string;
  type:    string;
  kind:    'km' | 'date';
  remainingKm?:   number; // kind === 'km' — negatifse hedef km zaten geçilmiş
  remainingDays?: number; // kind === 'date' — negatifse tarih zaten geçilmiş
  // "Görüldü" takibi için kararlı kimlik (bkz. useMaintenanceAlert.ts) — aynı
  // bakım/tarih kaldığı sürece sabit kalır, hedef değişince (yeni kayıt
  // girilince) değişir ki rozet tekrar yansın.
  key: string;
}

// Bu eşiklerin altındaki (veya geçmiş) bir bakım "dikkat gerektirir" sayılır —
// Ana Sayfa'daki uyarı şeridi ve "Araç Yönetimi" sekme rozeti aynı eşiği
// kullanır (bkz. useMaintenanceAlert.ts, MainNavigator.tsx).
export const MAINTENANCE_ALERT_THRESHOLD_KM   = 1000;
export const MAINTENANCE_ALERT_THRESHOLD_DAYS = 30;

// Yalnız tarihe göre takip edilen türler — CarDetailsView'daki isDateType ile
// aynı liste. Bunlarda km hedefi hiç değerlendirilmez; diğer türlerde hem
// sonraki tarih hem sonraki km'ye bakılır.
const DATE_BASED_TYPES = ['Muayene', 'Sigorta', 'Kasko'];

const MS_PER_DAY = 1000 * 60 * 60 * 24;

// Tüm araçlar arasında en acil bakımı bulur — her kaydın sonraki tarihini
// (30 gün eşiği) ve, tarih-only türler dışında, sonraki km'sini (1.000 km
// eşiği) aynı anda değerlendirir.
// İkisi farklı birimde olduğu için "kalan / eşik" oranı üzerinden kıyaslanır
// (0'a yaklaşan/negatif olan daha acildir) — CarDetailsView'daki remainingById
// mantığının çok-araçlı ve tarih-farkındalı hâli.
export async function findMostUrgentMaintenance(): Promise<MaintenanceAlert | null> {
  const cars = await loadCars();
  let best: MaintenanceAlert | null = null;
  let bestRatio = Infinity;

  const consider = (candidate: MaintenanceAlert, ratio: number) => {
    if (ratio > 1) return; // eşiğin dışında, dikkat gerektirmiyor
    if (ratio < bestRatio) { bestRatio = ratio; best = candidate; }
  };

  for (const car of cars) {
    const carName = car.nickname || `${car.brand} ${car.model}`;
    const latest = await getLatestKm(car.id);

    const seenTypes = new Set<string>();
    for (const r of car.records) { // en yeniden eskiye sıralı (bkz. storage.ts#loadCars)
      if (seenTypes.has(r.type)) continue;
      seenTypes.add(r.type);

      // Her tür hem tarihe hem km'ye göre değerlendirilir: Muayene/Sigorta/
      // Kasko'nun yalnız tarihi olur, Periyodik Bakım gibi türlerde ikisi de
      // girilebilir — hangisi önce yaklaşırsa o uyarı olarak çıkar.
      if (r.nextDate) {
        const target = parseDateString(r.nextDate);
        if (target) {
          const remainingDays = Math.round((target.getTime() - Date.now()) / MS_PER_DAY);
          consider(
            {
              carId: car.id, carName, type: r.type, kind: 'date',
              remainingDays, key: `${car.id}:${r.type}:${r.nextDate}`,
            },
            remainingDays / MAINTENANCE_ALERT_THRESHOLD_DAYS,
          );
        }
      }
      if (latest && !DATE_BASED_TYPES.includes(r.type)) {
        const next = parseInt(r.nextKm || '', 10);
        if (next) {
          const remainingKm = next - latest.km;
          consider(
            {
              carId: car.id, carName, type: r.type, kind: 'km',
              remainingKm, key: `${car.id}:${r.type}:${next}`,
            },
            remainingKm / MAINTENANCE_ALERT_THRESHOLD_KM,
          );
        }
      }
    }
  }
  return best;
}
