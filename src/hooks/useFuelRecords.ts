import { useState, useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import { FuelRecord, FuelAnalysis } from '../types';
import { getFuelRecords, addFuelRecord, deleteFuelRecord } from '../services/fuelApi';
import { checkKmDueForCar } from '../services/kmAlerts';
import { confirmKmJump } from '../utils/kmGuard';
import { computeAnalysis, filterRecords, FilterType } from '../utils/fuelUtils';
import { getErrorMessage } from '../config/errors';
import { FuelForm } from './useFuelForm';
import { canAddFuel, openProPaywall } from '../services/limits';
import { maybeShowInterstitial } from '../services/ads';
import { formatDateToString, parseDateString, isAfterToday } from '../utils/dateUtils';

// Bu değerlerin üstü olağan dışı: büyük olasılıkla toplam tutar litre fiyatına
// ya da fazladan bir rakam yazıldı. Engellemez, bir kez onay sorar.
const UNUSUAL_LITERS = 150;
const UNUSUAL_PRICE  = 250;

const confirmUnusual = (message: string) =>
  new Promise<boolean>(resolve => {
    Alert.alert('Değerleri kontrol edin', message, [
      { text: 'Düzelt',        style: 'cancel', onPress: () => resolve(false) },
      { text: 'Doğru, Kaydet',                  onPress: () => resolve(true)  },
    ], { cancelable: false });
  });

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

export const useFuelRecords = (
  selectedCarId: string | null,
  onRecordsLoaded: (previousKm: string) => void,
  onReset: () => void,
) => {
  const [history,         setHistory]         = useState<FuelRecord[]>([]);
  const [analysis,        setAnalysis]        = useState<FuelAnalysis | null>(null);
  const [pendingAnalysis, setPendingAnalysis] = useState(false);
  const [filter,          setFilter]          = useState<FilterType>('last5');
  // Araç hızlı değiştirilirse önceki (yavaş kalan) sorgunun sonucu, yeni aracın
  // sonucunun ÜSTÜNE yazmasın diye yalnızca en son başlatılan istek uygulanır.
  const requestSeqRef = useRef(0);

  const loadRecordsForCar = useCallback(async (carId: string) => {
    const seq = ++requestSeqRef.current;
    const records = await getFuelRecords(carId);
    if (seq !== requestSeqRef.current) return; // araya başka bir araç seçimi girdi
    setHistory(records);
    const { analysis: a, pending } = computeAnalysis(records);
    setAnalysis(a);
    setPendingAnalysis(pending);
    if (records.length > 0) {
      onRecordsLoaded(String(records[0].currentKm));
    } else {
      onReset();
    }
  }, [onRecordsLoaded, onReset]);

  const handleCalculateAndSave = useCallback(async (
    record: FuelForm,
  ): Promise<boolean> => {
    if (!selectedCarId) return false;
    // Ücretsiz sürümde aylık yakıt kaydı sınırı (Pro/ödeme kapalıyken hep açık).
    if (!(await canAddFuel())) { openProPaywall('fuel'); return false; }
    if (!record.pricePerLiter || !record.totalLiters || !record.currentKm) {
      Alert.alert('Eksik Bilgi', 'Litre fiyatı, alınan yakıt ve güncel kilometre zorunludur.');
      return false;
    }

    const recordDate = record.date ? parseDateString(record.date) : new Date();
    if (!recordDate) {
      Alert.alert('Hatalı Tarih', 'Geçerli bir tarih seçin.');
      return false;
    }
    if (isAfterToday(recordDate)) {
      Alert.alert('Hatalı Tarih', 'Tarih bugünden ileri olamaz.');
      return false;
    }

    // "0", "," ya da "." gibi girişler eskiden kabul ediliyordu: 0 litre/fiyat
    // tüketim analizini bozuyor, NaN ise kaydı anlaşılmaz bir hatayla düşürüyordu.
    const pricePerLiter = parseFloat(record.pricePerLiter.replace(',', '.'));
    const totalLiters   = parseFloat(record.totalLiters.replace(',', '.'));
    if (!Number.isFinite(pricePerLiter) || pricePerLiter <= 0 || !Number.isFinite(totalLiters) || totalLiters <= 0) {
      Alert.alert('Hatalı Değer', 'Litre fiyatı ve alınan yakıt sıfırdan büyük bir sayı olmalıdır.');
      return false;
    }

    const fmt = (n: number) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
    if (totalLiters > UNUSUAL_LITERS && !(await confirmUnusual(`Alınan yakıt ${fmt(totalLiters)} litre girildi. Doğru mu?`))) return false;
    if (pricePerLiter > UNUSUAL_PRICE && !(await confirmUnusual(`Litre fiyatı ${fmt(pricePerLiter)} TL girildi. Toplam tutarı değil, 1 litrenin fiyatını yazdığınızdan emin olun.`))) return false;

    const previousKm = parseFloat(record.previousKm || '0');
    const currentKmValue = parseFloat(record.currentKm);
    if (!Number.isFinite(currentKmValue) || currentKmValue <= 0) {
      Alert.alert('Hatalı Kilometre', 'Güncel kilometre sıfırdan büyük olmalıdır.');
      return false;
    }
    if (record.previousKm && currentKmValue < previousKm) {
      Alert.alert('Hatalı Kilometre', 'Güncel kilometre, önceki kilometreden küçük olamaz.');
      return false;
    }

    // Aşırı büyük km atlamasında (ör. fazladan bir rakam) kaydetmeden önce onay iste.
    if (!(await confirmKmJump(selectedCarId, currentKmValue))) return false;

    try {
      const newRecord: FuelRecord = {
        id:            generateId(),
        date:          formatDateToString(recordDate),
        pricePerLiter,
        totalLiters,
        previousKm,
        currentKm:     currentKmValue,
        isFull:        record.isFull,
        station:       record.station || undefined,
      };

      await addFuelRecord(newRecord, selectedCarId);
      await loadRecordsForCar(selectedCarId);
      // Girilen km bakım hedeflerine yaklaştıysa (aynı carId) bildirim gönder.
      await checkKmDueForCar(selectedCarId, currentKmValue);
      // Ücretsiz kullanımda, kayıt bittikten sonra (uygunsa) geçiş reklamı.
      maybeShowInterstitial();
      return true;
    } catch (err) {
      console.error('Kayıt hatası:', err);
      Alert.alert('Hata', getErrorMessage(err));
      return false;
    }
  }, [selectedCarId, loadRecordsForCar]);

  // Araç ve bakım kaydı silmedeki gibi önce onay istenir — eskiden kaydırıp
  // "Sil"e dokunmak kaydı geri alınamaz biçimde hemen siliyordu; veritabanı
  // hatası da yakalanmadığı için sessizce kayboluyordu.
  const handleDeleteRecord = useCallback((id: string) => {
    Alert.alert(
      'Kaydı Sil',
      'Bu yakıt kaydını silmek istediğinize emin misiniz?',
      [
        { text: 'İptal', style: 'cancel' },
        {
          text: 'Sil', style: 'destructive',
          onPress: async () => {
            try {
              await deleteFuelRecord(id);
              if (selectedCarId) await loadRecordsForCar(selectedCarId);
            } catch (err) {
              Alert.alert('Hata', getErrorMessage(err));
            }
          },
        },
      ],
    );
  }, [selectedCarId, loadRecordsForCar]);

  const filteredHistory = filterRecords(history, filter);

  return {
    history,
    filteredHistory,
    filter,
    setFilter,
    analysis,
    pendingAnalysis,
    loadRecordsForCar,
    handleCalculateAndSave,
    handleDeleteRecord,
  };
};