import { BizJob, BizVehicle, BusinessProfile, Warranty } from './types';
import { formatPlate } from '../utils/plate';

// ── Tarih ────────────────────────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, '0');

export const todayIso = (): string => toIso(new Date());
export const toIso = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const displayDate = (iso?: string): string => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}.${m}.${y}`;
};
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const displayDateLong = (iso?: string): string => {
  if (!iso) return '';
  const d = fromIso(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

export const addMonths = (iso: string, months: number): string => {
  const d = fromIso(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  // 31 Ocak + 1 ay → 28/29 Şubat (taşma yok)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toIso(d);
};

export const daysBetween = (fromIsoStr: string, toIsoStr: string): number =>
  Math.round((fromIso(toIsoStr).getTime() - fromIso(fromIsoStr).getTime()) / 86400000);

// ── Sayı / para ──────────────────────────────────────────────────────────
export const fmtNum = (n?: number): string => (n === undefined || n === null ? '' : n.toLocaleString('tr-TR'));
export const fmtTL = (n?: number): string => (n ? `${n.toLocaleString('tr-TR')} ₺` : '');
export const toInt = (s: string): number | undefined => {
  const d = s.replace(/[^\d]/g, '');
  return d ? parseInt(d, 10) : undefined;
};

// ── Telefon ──────────────────────────────────────────────────────────────
// Türkiye cep/sabit: 10 hane (başında 0 olmadan). +90 / 0 / boşluk toleranslı.
export const phoneDigits = (raw: string): string => {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('90') && d.length === 12) d = d.slice(2);
  if (d.startsWith('0') && d.length === 11) d = d.slice(1);
  return d;
};
// Harf vb. içeren girişi (ör. yanlış alana yazılmış adres) sessizce
// ayıklayıp geçerli saymamak için yalnızca rakam, boşluk ve + ( ) - kabul edilir.
export const isValidPhone = (raw: string): boolean =>
  !/[^\d\s+()-]/.test(raw.trim()) && /^[2-5]\d{9}$/.test(phoneDigits(raw));
export const displayPhone = (raw: string): string => {
  const d = phoneDigits(raw);
  if (d.length !== 10) return raw.trim();
  return `0${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`;
};
export const intlPhone = (raw: string): string => `90${phoneDigits(raw)}`;

// ── Garanti ──────────────────────────────────────────────────────────────
export const completeWarranty = (w: Warranty, jobDate: string, jobKm?: number): Warranty => ({
  ...w,
  endDate: w.months ? addMonths(jobDate, w.months) : undefined,
  endKm: w.km && jobKm ? jobKm + w.km : undefined,
});

// Süreye göre aktif mi (km'yi uygulama bilemez; km sınırı raporda yazılı durur).
export const isWarrantyActive = (w?: Warranty, today = todayIso()): boolean =>
  !!w && (w.endDate ? w.endDate >= today : !!w.endKm);

export const warrantySummary = (w: Warranty): string => {
  const parts: string[] = [];
  if (w.months) parts.push(w.months % 12 === 0 ? `${w.months / 12} yıl` : `${w.months} ay`);
  if (w.km) parts.push(`${fmtNum(w.km)} km`);
  return parts.join(' / ');
};

export const warrantyRemaining = (w: Warranty, today = todayIso()): string => {
  if (!w.endDate) return w.endKm ? `${fmtNum(w.endKm)} km'ye kadar` : '';
  const days = daysBetween(today, w.endDate);
  if (days < 0) return 'Süresi doldu';
  if (days === 0) return 'Bugün bitiyor';
  if (days < 31) return `${days} gün kaldı`;
  const months = Math.floor(days / 30);
  return `${months} ay kaldı`;
};

// ── Rapor linki ve müşteriye giden mesaj ────────────────────────────────
export const REPORT_BASE_URL = 'https://otohead.com.tr/r/';
export const reportUrl = (job: BizJob): string => REPORT_BASE_URL + job.reportToken;

export const customerMessage = (biz: BusinessProfile, vehicle: BizVehicle, job: BizJob): string => {
  const greeting = vehicle.customerName.trim() ? `Merhaba ${vehicle.customerName.trim()},` : 'Merhaba,';
  const lines = [
    greeting,
    `${formatPlate(vehicle.plate)} plakalı aracınızın servis raporu hazır.`,
    '',
    `Yapılan işlemler, fotoğraflar${job.warranty ? ', garanti bilgisi' : ''} ve bir sonraki bakım bilgisine buradan ulaşabilirsiniz:`,
    reportUrl(job),
    '',
    biz.name.trim(),
  ];
  return lines.join('\n');
};
