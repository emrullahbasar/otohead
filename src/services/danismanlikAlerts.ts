import { getConfig } from './database';

export interface DanismanlikAlert {
  target:    'suggestion' | 'evaluation' | 'sell';
  // requestId + yanıt uzunluğu — takip mesajına gelen yeni yanıt aynı
  // requestId'de kaldığı için yalnızca requestId'ye bakmak rozeti yakmıyordu.
  signature: string;
}

interface CachedResult {
  status:          string;
  requestId:       string | null;
  recommendation?: string | null;
  answer?:         string | null;
  price?:          string | number | null;
}

// "Araç Öneri" sekme rozeti için — canlı bir sunucu sorgusu YAPMAZ, yalnızca
// useSuggestionStatus.ts/useSimpleRequest.ts/useSellEstimate.ts'in zaten
// tuttuğu yerel önbelleği (en son durum sorgusu sonucu) okur. Bu yüzden rozet,
// kullanıcı Danışmanlık sekmesini en son ne zaman açıp durumu sorguladıysa o
// ana kadar güncel olabilir — push bildirimi geldiğinde zaten doğru sekmeye
// yönlendiriyor, bu rozet sadece bildirime dokunmadan uygulamayı açan
// kullanıcı için ek bir ipucu.
async function readCached(cacheKey: string, dismissedKey: string): Promise<CachedResult | null> {
  const raw = await getConfig(cacheKey);
  // 'BELIRSIZ' = gönderim sonucu belirsiz işareti (bkz. useSuggestionStatus.ts#UNCERTAIN)
  if (!raw || raw === 'YOK' || raw === 'BELIRSIZ') return null;
  try {
    const parsed = JSON.parse(raw) as CachedResult;
    if (parsed.status !== 'HAZIR' && parsed.status !== 'GÖRÜLDÜ') return null;
    if (!parsed.requestId) return null;
    // "Yeni Öneri İste" ile reddedilmiş eski cevap bir daha rozet tetiklemesin.
    const dismissed = await getConfig(dismissedKey);
    if (dismissed === parsed.requestId) return null;
    return parsed;
  } catch {
    return null;
  }
}

const signatureOf = (r: CachedResult): string =>
  `${r.requestId}:${String(r.recommendation ?? r.answer ?? r.price ?? '').length}`;

export async function findDanismanlikAlerts(): Promise<DanismanlikAlert[]> {
  const out: DanismanlikAlert[] = [];
  const suggestion = await readCached('lastSuggestion', 'dismissedSuggestion');
  if (suggestion) out.push({ target: 'suggestion', signature: signatureOf(suggestion) });
  const evaluation = await readCached('lastEvaluation', 'dismissedEvaluation');
  if (evaluation) out.push({ target: 'evaluation', signature: signatureOf(evaluation) });
  const sell = await readCached('lastSellEstimate', 'dismissedSellEstimate');
  if (sell) out.push({ target: 'sell', signature: signatureOf(sell) });
  return out;
}
