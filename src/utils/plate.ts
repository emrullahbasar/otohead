// Türk plakası ve serbest metin arama yardımcıları.
// Bireysel araç listesi araması, (ileride) işletme modunda plaka ile geçmiş
// arama, servis raporunun telefondaki araçla eşleştirilmesi ve kamerayla plaka
// okuma aynı kuralları kullansın diye tek yerde tutulur.

// Türk plakası: il kodu (01–81) + 1–3 harf + 2–4 rakam. Toplam 7–8 karakter
// (34A1234, 34AB123, 34AB1234, 34ABC12, 34ABC123).
const PLATE_RE = /^(0[1-9]|[1-7]\d|8[01])([A-Z]{1,3})(\d{2,4})$/;

// Kullanıcının yazdığı / OCR'ın okuduğu metni karşılaştırılabilir hale getirir:
// büyük harf (Türkçe yerel), "İ"→"I", boşluk/tire/nokta gibi her şey atılır.
// "34 abc 123", "34-ABC-123" ve "34abc123" aynı sonucu verir.
export const normalizePlate = (raw: string): string =>
  raw
    .toLocaleUpperCase('tr-TR')
    .replace(/İ/g, 'I')
    .replace(/[^A-Z0-9]/g, '');

export const isValidPlate = (raw: string): boolean => {
  const p = normalizePlate(raw);
  return p.length >= 7 && p.length <= 8 && PLATE_RE.test(p);
};

// Görüntüleme biçimi: "34ABC123" → "34 ABC 123". Geçersizse normalize hali döner.
export const formatPlate = (raw: string): string => {
  const p = normalizePlate(raw);
  const m = PLATE_RE.exec(p);
  return m ? `${m[1]} ${m[2]} ${m[3]}` : p;
};

// ── Kameradan plaka okuma ────────────────────────────────────────────────
// OCR plakada sık karıştırır: rakam olması gereken yerde O/I/Z/S/B/G, harf
// olması gereken yerde 0/1/2/5/8/6 okur. Plakanın biçimi (il kodu rakam,
// ortası harf, sonu rakam) bilindiği için her bölüm kendi tipine düzeltilir.
const TO_DIGIT: Record<string, string> = { O: '0', D: '0', Q: '0', I: '1', L: '1', Z: '2', S: '5', B: '8', G: '6', T: '7' };
const TO_LETTER: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '8': 'B', '6': 'G', '7': 'T', '4': 'A' };

interface PlateCandidate { plate: string; fixes: number }

const fitPlate = (s: string): PlateCandidate | null => {
  // il(2) + harf(1–3) + rakam(2–4), toplam 7–8
  let best: PlateCandidate | null = null;
  for (let letters = 1; letters <= 3; letters++) {
    const digits = s.length - 2 - letters;
    if (digits < 2 || digits > 4) continue;
    let fixes = 0;
    const conv = (ch: string, map: Record<string, string>, ok: RegExp) => {
      if (ok.test(ch)) return ch;
      const m = map[ch];
      if (m) { fixes++; return m; }
      return null;
    };
    const parts: string[] = [];
    let valid = true;
    for (let i = 0; i < s.length && valid; i++) {
      const isLetter = i >= 2 && i < 2 + letters;
      const c = isLetter ? conv(s[i], TO_LETTER, /[A-Z]/) : conv(s[i], TO_DIGIT, /\d/);
      if (c === null) valid = false; else parts.push(c);
    }
    if (!valid) continue;
    const plate = parts.join('');
    // Çok fazla düzeltme gereken metin plaka değildir ("HELLO WORLD" → "10WOR10").
    if (fixes > 2 || !PLATE_RE.test(plate)) continue;
    if (!best || fixes < best.fixes) best = { plate, fixes };
  }
  return best;
};

// OCR satırlarından en olası plakayı bulur (yoksa null). Plakadaki "TR"
// şeridi, satır bölünmeleri ve karışan karakterler tolere edilir; en az
// düzeltme gerektiren aday seçilir.
export const extractPlate = (lines: string[]): string | null => {
  const sources = new Set<string>();
  const clean = lines.map(l => normalizePlate(l)).filter(Boolean);
  clean.forEach((l, i) => {
    sources.add(l);
    if (i + 1 < clean.length) sources.add(l + clean[i + 1]); // iki satıra bölünmüş plaka
  });
  let best: PlateCandidate | null = null;
  for (let src of sources) {
    if (src.startsWith('TR') && src.length > 8) src = src.slice(2);
    for (let len = 8; len >= 7; len--) {
      for (let i = 0; i + len <= src.length; i++) {
        const c = fitPlate(src.slice(i, i + len));
        if (c && (!best || c.fixes < best.fixes || (c.fixes === best.fixes && c.plate.length > best.plate.length))) best = c;
      }
    }
  }
  return best ? best.plate : null;
};

// Arama için: Türkçe küçük harf + aksan katlama (ş→s, ı→i, ğ→g …), böylece
// "sahin" yazan "Şahin"i, "egea" yazan "EGEA"yı bulur.
const FOLD: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
export const foldText = (s: string): string =>
  s
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşüâîû]/g, ch => FOLD[ch] ?? ch)
    .replace(/\s+/g, ' ')
    .trim();

// Sorgu, alanlardan herhangi birinde nasıl kaydedildiyse öyle bulunur:
//  • her kelime alanlar içinde geçmeli ("fiat 2019" → Fiat + 2019),
//  • boşluklar yok sayılarak da denenir ("34abc" → "34 ABC 123").
export const matchesQuery = (query: string, fields: (string | undefined | null)[]): boolean => {
  const q = foldText(query);
  if (!q) return true;
  const hay = foldText(fields.filter(Boolean).join(' '));
  const hayCompact = hay.replace(/[^a-z0-9]/g, '');
  const qCompact = q.replace(/[^a-z0-9]/g, '');
  if (qCompact && hayCompact.includes(qCompact)) return true;
  return q.split(' ').every(tok => {
    const tc = tok.replace(/[^a-z0-9]/g, '');
    return hay.includes(tok) || (tc !== '' && hayCompact.includes(tc));
  });
};
