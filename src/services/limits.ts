// Ücretsiz bireysel kullanım sınırları (Pro'da yok; ücretli özellikler
// kapalıyken hiç devreye girmez).
//  • Araç: FREE_CAR_LIMIT + ödeme açıldığı gün zaten kayıtlı olan araçlar.
//    Mevcut kullanıcıların araçları korunur; yalnızca YENİ araç eklerken bakılır.
//  • Yakıt: takvim ayı başına FREE_FUEL_PER_MONTH kayıt (tüm araçlar toplamı).
import { getConfig, getDB, setConfig } from './database';
import { loadCars } from './storage';
import { hasEntitlement } from './subscriptions';
import { FREE_CAR_LIMIT, FREE_FUEL_PER_MONTH, paymentsOn } from '../config/monetization';

const GRANDFATHER_KEY = 'freeGrandfatheredCars';

// Ödeme açıldıktan sonraki ilk kontrolde o anki araçlar "korunan" olarak
// kaydedilir (yalnızca bir kez). Yeni kurulumda bu sayı 0 olur.
async function grandfatheredCount(): Promise<number> {
  const saved = await getConfig(GRANDFATHER_KEY);
  if (saved !== null) {
    try { return (JSON.parse(saved) as string[]).length; } catch { return 0; }
  }
  const ids = (await loadCars()).map(c => c.id);
  await setConfig(GRANDFATHER_KEY, JSON.stringify(ids));
  return ids.length;
}

async function limited(): Promise<boolean> {
  if (!paymentsOn()) return false;
  return !(await hasEntitlement('pro'));
}

export async function canAddCar(): Promise<boolean> {
  if (!(await limited())) return true;
  const [count, kept] = await Promise.all([loadCars().then(c => c.length), grandfatheredCount()]);
  return count < Math.max(FREE_CAR_LIMIT, kept);
}

export async function fuelRecordsThisMonth(): Promise<number> {
  const db = await getDB();
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  // Tarihler "gg.aa.yyyy" saklanır.
  const row = await db.getFirstAsync<{ c: number }>(
    'SELECT COUNT(*) AS c FROM fuel_records WHERE substr(date, 4, 7) = ?', [`${mm}.${now.getFullYear()}`],
  );
  return row?.c ?? 0;
}

export async function canAddFuel(): Promise<boolean> {
  if (!(await limited())) return true;
  return (await fuelRecordsThisMonth()) < FREE_FUEL_PER_MONTH;
}

// Uygulamanın herhangi bir yerinden Pro ekranını açmak için (ekranı
// ProPaywallHost çizer).
export type ProReason = 'car' | 'fuel' | 'ads' | 'menu';
type Opener = (reason: ProReason) => void;
let opener: Opener | null = null;
export function registerProPaywall(fn: Opener | null) { opener = fn; }
export function openProPaywall(reason: ProReason) { opener?.(reason); }
export { FREE_CAR_LIMIT, FREE_FUEL_PER_MONTH };
