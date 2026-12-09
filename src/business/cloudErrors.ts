// Bulut hatalarını sınıflandırır (saf fonksiyon — yerel modül gerektirmez).
//
// KALICI hata: aynı istek tekrar denense de asla başarılı olmaz (kural reddi,
// geçersiz veri). GEÇİCİ hata: ağ yok, sunucu meşgul, oturum süresi dolmuş…
// Bilinmeyen kodlar GEÇİCİ sayılır (temkinli varsayılan: sıra korunur, veri atlanmaz).
const PERMANENT = new Set([
  'permission-denied',
  'invalid-argument',
  'storage/unauthorized',
  'storage/invalid-argument',
  'storage/invalid-format',
]);

export const cloudErrorCode = (e: unknown): string => (e as { code?: string })?.code ?? '';
export const isPermanentCloudError = (e: unknown): boolean => PERMANENT.has(cloudErrorCode(e));
