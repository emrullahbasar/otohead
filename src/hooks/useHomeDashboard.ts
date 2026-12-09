// Ana Sayfa'nın verisi: seçili araç, yakıt özeti ve yaklaşan işlemler.
// Hiçbir değer tahmin edilmez; hepsi kullanıcının girdiği kayıtlardan, Yakıt
// Takip ve Araç Yönetimi ekranlarının kullandığı hesaplarla üretilir.
import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { loadCars } from '../services/storage';
import { getFuelRecords } from '../services/fuelApi';
import { getLatestKm, MAINTENANCE_ALERT_THRESHOLD_DAYS, MAINTENANCE_ALERT_THRESHOLD_KM } from '../services/kmAlerts';
import { getConfig, setConfig } from '../services/database';
import { computeAnalysis, consumptionSeries } from '../utils/fuelUtils';
import { parseDateString } from '../utils/dateUtils';
import { Car, FuelAnalysis } from '../types';

const HOME_CAR_KEY = 'homeCarId';
const DATE_BASED_TYPES = ['Muayene', 'Sigorta', 'Kasko']; // bkz. kmAlerts.ts
const MS_PER_DAY = 1000 * 60 * 60 * 24;

export interface UpcomingItem {
  recordId: string;
  type: string;
  nextDate?: string;      // "dd.MM.yyyy"
  daysLeft?: number;      // negatifse tarih geçti
  nextKm?: number;
  kmLeft?: number;        // negatifse hedef km geçildi
  lead: 'date' | 'km';    // aciliyeti belirleyen ölçü
  progress: number | null; // son işlemden hedefe geçen oran (0–1); hesaplanamazsa null
  urgency: number;        // kalan / eşik — küçük olan daha acil
}

export interface HomeDashboard {
  loading: boolean;
  cars: Car[];
  car: Car | null;
  latestKm: number | null;
  analysis: FuelAnalysis | null;
  fuelCount: number;
  series: number[];               // full–full tüketimleri (eskiden yeniye)
  monthSpend: number;             // bu takvim ayındaki dolumların toplamı
  monthFills: number;
  upcoming: UpcomingItem[];       // en aciliyetliden başlayarak
  selectCar: (id: string) => void;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function buildUpcoming(car: Car, latestKm: number | null): UpcomingItem[] {
  const today = startOfDay(new Date());
  const seen = new Set<string>();
  const items: UpcomingItem[] = [];
  for (const r of car.records) {                  // en yeniden eskiye sıralı
    if (seen.has(r.type)) continue;
    seen.add(r.type);

    let daysLeft: number | undefined;
    let dateProgress: number | null = null;
    const target = r.nextDate ? parseDateString(r.nextDate) : null;
    if (target) {
      daysLeft = Math.round((startOfDay(target).getTime() - today.getTime()) / MS_PER_DAY);
      const from = parseDateString(r.date);
      if (from && target.getTime() > from.getTime()) {
        dateProgress = (today.getTime() - startOfDay(from).getTime()) / (startOfDay(target).getTime() - startOfDay(from).getTime());
      }
    }

    let kmLeft: number | undefined;
    let kmProgress: number | null = null;
    const nextKm = parseInt(r.nextKm || '', 10) || undefined;
    if (nextKm && latestKm != null && !DATE_BASED_TYPES.includes(r.type)) {
      kmLeft = nextKm - latestKm;
      const fromKm = parseInt(r.km || '', 10);
      if (fromKm > 0 && nextKm > fromKm) kmProgress = (latestKm - fromKm) / (nextKm - fromKm);
    }

    if (daysLeft === undefined && kmLeft === undefined) continue;
    const dRatio = daysLeft !== undefined ? daysLeft / MAINTENANCE_ALERT_THRESHOLD_DAYS : Infinity;
    const kRatio = kmLeft !== undefined ? kmLeft / MAINTENANCE_ALERT_THRESHOLD_KM : Infinity;
    const lead: 'date' | 'km' = kRatio < dRatio ? 'km' : 'date';
    const raw = lead === 'km' ? kmProgress : dateProgress;
    items.push({
      recordId: r.id,
      type: r.type,
      nextDate: target ? r.nextDate : undefined,
      daysLeft,
      nextKm: kmLeft !== undefined ? nextKm : undefined,
      kmLeft,
      lead,
      progress: raw == null ? null : Math.min(1, Math.max(0, raw)),
      urgency: Math.min(dRatio, kRatio),
    });
  }
  return items.sort((a, b) => a.urgency - b.urgency);
}

export function useHomeDashboard(): HomeDashboard {
  const [state, setState] = useState<Omit<HomeDashboard, 'selectCar'>>({
    loading: true, cars: [], car: null, latestKm: null, analysis: null, fuelCount: 0,
    series: [], monthSpend: 0, monthFills: 0, upcoming: [],
  });
  const selectedRef = useRef<string | null>(null);
  // Hızlı art arda araç değişiminde yalnızca en son başlatılan yükleme uygulanır.
  const seqRef = useRef(0);
  // Son yüklenen araç listesi: başlıktan araç değişiminde liste diskten yeniden
  // okunmaz, yalnızca seçilen aracın yakıt/km verisi yüklenir (geçiş hızlı olsun).
  const carsRef = useRef<Car[] | null>(null);

  const load = useCallback(async (preferId?: string, reuseCars = false) => {
    const seq = ++seqRef.current;
    try {
      const cars = reuseCars && carsRef.current ? carsRef.current : await loadCars();
      carsRef.current = cars;
      const saved = preferId ?? selectedRef.current ?? (await getConfig(HOME_CAR_KEY));
      const car = cars.find(c => c.id === saved) ?? cars[0] ?? null;
      selectedRef.current = car?.id ?? null;
      if (!car) {
        setState({ loading: false, cars, car: null, latestKm: null, analysis: null, fuelCount: 0, series: [], monthSpend: 0, monthFills: 0, upcoming: [] });
        return;
      }
      const [fuel, latest] = await Promise.all([getFuelRecords(car.id), getLatestKm(car.id).catch(() => null)]);
      if (seq !== seqRef.current) return;
      const { analysis } = computeAnalysis(fuel);
      const now = new Date();
      let monthSpend = 0, monthFills = 0;
      for (const f of fuel) {
        const d = parseDateString(f.date);
        if (d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) {
          monthSpend += f.pricePerLiter * f.totalLiters;
          monthFills++;
        }
      }
      setState({
        loading: false, cars, car,
        latestKm: latest?.km ?? null,
        analysis,
        fuelCount: fuel.length,
        series: consumptionSeries(fuel),
        monthSpend: Math.round(monthSpend * 100) / 100,
        monthFills,
        upcoming: buildUpcoming(car, latest?.km ?? null),
      });
    } catch {
      if (seq === seqRef.current) setState(s => ({ ...s, loading: false }));
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const selectCar = useCallback((id: string) => {
    selectedRef.current = id;
    setConfig(HOME_CAR_KEY, id).catch(() => {});
    load(id, true);
  }, [load]);

  return { ...state, selectCar };
}
