import { getDB, getRecordNotificationIdsForCar, clearRecordNotificationRowsForCar } from './database';
import { Car, MaintenanceRecord } from '../types';
import { DatabaseError } from '../config/errors';
import { cancelNotificationIds } from '../notifications';
import { parseDateString } from '../utils/dateUtils';

// Kayıtlar her yerde (liste, Ana Sayfa, hatırlatmalar) "en yeniden eskiye"
// varsayılır. Giriş sırası yetmez: eski tarihli bir bakım sonradan girilirse
// o kayıt "en son" sayılıp hedefleri bozuyordu. Sıra: işlem tarihi, aynı
// günse km, o da aynıysa giriş sırası (gelen dizi zaten yeniden eskiye).
export function sortRecordsNewestFirst<T extends { date: string; km?: string | number | null }>(records: T[]): T[] {
  const time = (r: T) => parseDateString(r.date)?.getTime() ?? 0;
  const km = (r: T) => Number(r.km) || 0;
  return records
    .map((r, i) => ({ r, i }))
    .sort((a, b) => time(b.r) - time(a.r) || km(b.r) - km(a.r) || a.i - b.i)
    .map(x => x.r);
}

// DB'den gelen ham satır tipleri
interface CarRow {
  id: string;
  brand: string;
  model: string;
  year: string;
  nickname: string | null;
  plate?: string | null;
}

interface MaintenanceRecordRow {
  id: string;
  carId: string;
  type: string;
  date: string;
  km: number | null;
  nextKm: number | null;
  nextDate: string | null;
  note: string | null;
  price: number | null;
}

export const loadCars = async (): Promise<Car[]> => {
  try {
    const db = await getDB();
    const cars = await db.getAllAsync<CarRow>(
      'SELECT * FROM cars ORDER BY rowid DESC'
    );

    const result: Car[] = [];
    for (const car of cars) {
      const records = await db.getAllAsync<MaintenanceRecordRow>(
        'SELECT * FROM maintenance_records WHERE carId = ? ORDER BY rowid DESC',
        [car.id]
      );
      result.push({
        id: car.id,
        brand: car.brand,
        model: car.model,
        year: car.year,
        nickname: car.nickname || '',
        plate: car.plate || '',
        records: sortRecordsNewestFirst(records.map(r => ({
          id: r.id,
          type: r.type,
          date: r.date,
          km: String(r.km || ''),
          nextKm: r.nextKm ? String(r.nextKm) : '',
          nextDate: r.nextDate || '',
          note: r.note || '',
          price: r.price ? String(r.price) : '',
        }))),
      });
    }
    return result;
  } catch (error) {
    if (error instanceof DatabaseError) throw error;
    throw new DatabaseError('Araçlar yüklenemedi.');
  }
};

export const saveCar = async (car: Car): Promise<void> => {
  try {
    const db = await getDB();
    await db.runAsync(
      'INSERT OR REPLACE INTO cars (id, brand, model, year, nickname, plate) VALUES (?, ?, ?, ?, ?, ?)',
      [car.id, car.brand, car.model, car.year, car.nickname, car.plate || null]
    );
  } catch {
    throw new DatabaseError('Araç kaydedilemedi.');
  }
};

// Mevcut aracın plakasını günceller. saveCar'daki INSERT OR REPLACE satırı
// silip yeniden eklediği için rowid (liste sırası) değişirdi; burada UPDATE.
export const updateCarPlate = async (carId: string, plate: string): Promise<void> => {
  try {
    const db = await getDB();
    await db.runAsync('UPDATE cars SET plate = ? WHERE id = ?', [plate || null, carId]);
  } catch {
    throw new DatabaseError('Plaka kaydedilemedi.');
  }
};

export const deleteCar = async (carId: string): Promise<void> => {
  try {
    const db = await getDB();
    // "Aracı ve tüm kayıtlarını sil" uyarısına rağmen eskiden yakıt kayıtları
    // ve kurulmuş hatırlatma alarmları silinmeden kalıyordu (ulaşılamaz veri +
    // silinen bir araç için yıllar sonra bildirim). Hepsini burada temizle.
    const notificationIds = await getRecordNotificationIdsForCar(carId);
    await cancelNotificationIds(notificationIds);
    await clearRecordNotificationRowsForCar(carId);
    await db.runAsync('DELETE FROM fuel_records WHERE carId = ?', [carId]);
    await db.runAsync('DELETE FROM maintenance_records WHERE carId = ?', [carId]);
    await db.runAsync('DELETE FROM cars WHERE id = ?', [carId]);
  } catch {
    throw new DatabaseError('Araç silinemedi.');
  }
};

export const saveMaintenanceRecord = async (
  record: MaintenanceRecord,
  carId: string,
): Promise<void> => {
  try {
    const db = await getDB();
    await db.runAsync(
      'INSERT OR REPLACE INTO maintenance_records (id, carId, type, date, km, nextKm, nextDate, note, price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        record.id, carId, record.type, record.date, record.km,
        record.nextKm ?? null, record.nextDate ?? null,
        record.note ?? null, record.price ?? null,
      ]
    );
  } catch {
    throw new DatabaseError('İşlem kaydedilemedi.');
  }
};

export const updateMaintenanceRecord = async (
  record: MaintenanceRecord,
): Promise<void> => {
  try {
    const db = await getDB();
    await db.runAsync(
      'UPDATE maintenance_records SET type=?, date=?, km=?, nextKm=?, nextDate=?, note=?, price=? WHERE id=?',
      [
        record.type, record.date, record.km,
        record.nextKm ?? null, record.nextDate ?? null,
        record.note ?? null, record.price ?? null,
        record.id,
      ]
    );
  } catch {
    throw new DatabaseError('İşlem güncellenemedi.');
  }
};

export const deleteMaintenanceRecord = async (recordId: string): Promise<void> => {
  try {
    const db = await getDB();
    await db.runAsync('DELETE FROM maintenance_records WHERE id = ?', [recordId]);
  } catch {
    throw new DatabaseError('İşlem silinemedi.');
  }
};