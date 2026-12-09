// Aracın bakım geçmişini OtoHead logolu bir PDF'e döker ve paylaşım ekranını
// açar. Araç satılırken alıcıya göndermek için düşünüldü: kayıtlar yalnızca
// kullanıcının uygulamaya girdiklerinden oluşur, belgenin altında bu belirtilir.
// expo-print / expo-sharing yerel modüldür. Dosyanın başında yüklenirse bu
// modülleri içermeyen eski bir derlemede (ör. eski geliştirme uygulaması)
// uygulama AÇILIŞTA çöker. Bu yüzden yalnızca PDF istendiğinde yüklenir.
type PrintModule = typeof import('expo-print');
type SharingModule = typeof import('expo-sharing');

export class PdfUnavailableError extends Error {}

function loadNative(): { Print: PrintModule; Sharing: SharingModule } {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Print = require('expo-print') as PrintModule;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Sharing = require('expo-sharing') as SharingModule;
    return { Print, Sharing };
  } catch {
    throw new PdfUnavailableError('PDF modülü bu sürümde yok.');
  }
}
import * as FileSystem from 'expo-file-system/legacy';
import { Asset } from 'expo-asset';
import { Car, MaintenanceRecord } from '../types';
import { formatPlate } from '../utils/plate';
import { formatAmountDisplay } from '../utils/numberFormat';
import { getLatestKm } from './kmAlerts';

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

// "dd.MM.yyyy" → sıralanabilir sayı (yyyymmdd); bozuk tarih en sona düşer.
const dateKey = (d: string) => {
  const p = (d || '').split('.');
  return p.length === 3 ? Number(p[2]) * 10000 + Number(p[1]) * 100 + Number(p[0]) : 0;
};

const km = (v?: string) => {
  const n = parseInt(v || '', 10);
  return n > 0 ? `${n.toLocaleString('tr-TR')} km` : '';
};

const amount = (v?: string) => {
  const n = parseFloat(v || '');
  return n > 0 ? `${formatAmountDisplay(v!)} ₺` : '';
};

async function logoDataUri(): Promise<string | null> {
  try {
    const asset = Asset.fromModule(require('../../assets/icon.png'));
    await asset.downloadAsync();
    const uri = asset.localUri || asset.uri;
    if (!uri) return null;
    const b64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
    return `data:image/png;base64,${b64}`;
  } catch {
    return null;
  }
}

const today = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};

export function buildHistoryHtml(car: Car, opts: { logo: string | null; latestKm: number | null }): string {
  const records = [...car.records].sort((a, b) => dateKey(b.date) - dateKey(a.date));
  const total = records.reduce((s, r) => s + (parseFloat(r.price || '') || 0), 0);
  const first = records[records.length - 1]?.date;
  const last = records[0]?.date;
  const title = car.nickname || `${car.brand} ${car.model}`;

  // Her işlem türünün en son kaydındaki "sonraki" bilgisi → planlanan işlemler.
  const seen = new Set<string>();
  const upcoming: MaintenanceRecord[] = [];
  for (const r of records) {
    if (seen.has(r.type)) continue;
    seen.add(r.type);
    if (r.nextDate || parseInt(r.nextKm || '', 10) > 0) upcoming.push(r);
  }

  const rows = records.map(r => `
      <tr>
        <td class="d">${esc(r.date)}</td>
        <td><b>${esc(r.type)}</b>${r.note ? `<div class="note">${esc(r.note)}</div>` : ''}</td>
        <td class="n">${esc(km(r.km))}</td>
        <td class="n">${esc(amount(r.price))}</td>
      </tr>`).join('');

  const next = upcoming.map(r => `
      <div class="nx"><b>${esc(r.type)}</b><span>${esc([r.nextDate, km(r.nextKm)].filter(Boolean).join('  ·  '))}</span></div>`).join('');

  const info: [string, string][] = [
    ['Marka / Model', `${car.brand} ${car.model}`],
    ['Model yılı', car.year],
    ['Son bilinen km', opts.latestKm ? `${opts.latestKm.toLocaleString('tr-TR')} km` : '—'],
    ['Kayıt sayısı', String(records.length)],
    ['Kayıt aralığı', first && last ? (first === last ? first : `${first} – ${last}`) : '—'],
    ['Toplam bakım harcaması', total > 0
      ? `${total.toLocaleString('tr-TR', { minimumFractionDigits: total % 1 ? 2 : 0, maximumFractionDigits: 2 })} ₺`
      : '—'],
  ];

  return `<!doctype html><html lang="tr"><head><meta charset="utf-8">
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: -apple-system, "Helvetica Neue", Roboto, Arial, sans-serif; color: #0D1520; font-size: 12px; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .head { background: #0A2552; color: #F4F1E8; padding: 28px 40px 24px; display: flex; align-items: center; gap: 18px; }
  .head img { width: 58px; height: 58px; border-radius: 14px; }
  .head .t { flex: 1; }
  .head .eyebrow { font-size: 10px; font-weight: 800; letter-spacing: 2px; color: #E2A23A; }
  .head h1 { font-size: 24px; font-weight: 800; letter-spacing: -0.4px; margin-top: 2px; }
  .head .date { font-size: 10.5px; color: rgba(244,241,232,.75); text-align: right; }
  .wrap { padding: 26px 40px 30px; }
  .car { display: flex; align-items: center; gap: 14px; }
  .car h2 { font-size: 20px; font-weight: 800; letter-spacing: -0.3px; }
  .plate { display: inline-flex; border: 1.5px solid #0D1520; border-radius: 5px; overflow: hidden; font-weight: 800; font-size: 13px; }
  .plate i { background: #1F4FD1; color: #fff; font-style: normal; font-size: 8.5px; padding: 4px 4px; display: flex; align-items: flex-end; }
  .plate span { padding: 4px 9px; letter-spacing: 1px; line-height: 1; display: flex; align-items: center; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid #E2E8F0; border-radius: 10px; margin-top: 16px; }
  .grid div { padding: 10px 14px; border-right: 1px solid #E2E8F0; border-bottom: 1px solid #E2E8F0; }
  .grid div:nth-child(3n) { border-right: 0; }
  .grid div:nth-last-child(-n+3) { border-bottom: 0; }
  .grid small { display: block; font-size: 9.5px; color: #616C7B; font-weight: 700; letter-spacing: .6px; text-transform: uppercase; }
  .grid b { font-size: 13px; }
  h3 { font-size: 11px; font-weight: 800; letter-spacing: 1.4px; color: #616C7B; text-transform: uppercase; margin: 24px 0 8px; }
  table { width: 100%; border-collapse: collapse; }
  thead th { text-align: left; font-size: 9.5px; color: #616C7B; font-weight: 700; letter-spacing: .6px; text-transform: uppercase; padding: 0 8px 6px; border-bottom: 1.5px solid #0A2552; }
  tbody td { padding: 9px 8px; border-bottom: 1px solid #EDF2F7; vertical-align: top; }
  tbody tr { page-break-inside: avoid; }
  td.d { white-space: nowrap; width: 82px; color: #4A5568; }
  td.n, th.n { text-align: right; white-space: nowrap; }
  .note { color: #4A5568; font-size: 11px; margin-top: 2px; }
  .nx { display: flex; justify-content: space-between; padding: 8px 12px; background: #F7F4EC; border-radius: 8px; margin-bottom: 6px; }
  .nx span { color: #4A5568; }
  .foot { margin-top: 28px; padding-top: 12px; border-top: 1px solid #E2E8F0; color: #616C7B; font-size: 9.5px; display: flex; justify-content: space-between; gap: 20px; }
  .foot b { color: #0A2552; }
</style></head><body>
  <div class="head">
    ${opts.logo ? `<img src="${opts.logo}">` : ''}
    <div class="t"><div class="eyebrow">OTOHEAD</div><h1>Araç Bakım Geçmişi</h1></div>
    <div class="date">Oluşturulma tarihi<br><b>${esc(today())}</b></div>
  </div>
  <div class="wrap">
    <div class="car">
      <h2>${esc(title)}</h2>
      ${car.plate ? `<span class="plate"><i>TR</i><span>${esc(formatPlate(car.plate))}</span></span>` : ''}
    </div>
    <div class="grid">${info.map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join('')}</div>

    <h3>İşlem kayıtları</h3>
    <table>
      <thead><tr><th>Tarih</th><th>İşlem</th><th class="n">Kilometre</th><th class="n">Ücret</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>

    ${next ? `<h3>Planlanan işlemler</h3>${next}` : ''}

    <div class="foot">
      <span>Bu belge, araç sahibinin OtoHead uygulamasına girdiği kayıtlardan oluşturulmuştur; kayıtların doğruluğu araç sahibinin beyanına dayanır.</span>
      <span style="white-space:nowrap"><b>OtoHead</b> · otohead.com.tr</span>
    </div>
  </div>
</body></html>`;
}

// PDF'i üretir ve sistem paylaşım ekranını açar. Paylaşım mümkün değilse hata fırlatır.
export async function shareHistoryPdf(car: Car): Promise<void> {
  const [logo, latest] = await Promise.all([logoDataUri(), getLatestKm(car.id).catch(() => null)]);
  const html = buildHistoryHtml(car, { logo, latestKm: latest?.km ?? null });
  const { Print, Sharing } = loadNative();
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });

  // Dosya adı alıcının göreceği addır: yalnızca ASCII, boşluksuz.
  const ascii = (s: string) => s
    .replace(/[çÇ]/g, 'c').replace(/[ğĞ]/g, 'g').replace(/[ıİ]/g, 'i')
    .replace(/[öÖ]/g, 'o').replace(/[şŞ]/g, 's').replace(/[üÜ]/g, 'u')
    .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const name = `OtoHead-Bakim-Gecmisi-${ascii(car.plate || `${car.brand} ${car.model}`) || 'Arac'}.pdf`;
  const target = `${FileSystem.cacheDirectory}${name}`;
  await FileSystem.deleteAsync(target, { idempotent: true });
  await FileSystem.moveAsync({ from: uri, to: target });

  if (!(await Sharing.isAvailableAsync())) throw new Error('Paylaşım bu cihazda kullanılamıyor.');
  await Sharing.shareAsync(target, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Bakım geçmişini paylaş' });
}
