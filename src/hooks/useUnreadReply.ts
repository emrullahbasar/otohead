import { useState, useEffect, useCallback } from 'react';
import { getConfig, setConfig } from '../services/database';

// Uzman yanıtı Kayıtlarım'da gösteriliyor — kullanıcı "yeni bir yanıt var mı"
// bilgisini Kayıtlarım düğmesindeki kırmızı noktadan anlasın diye bu hook, en
// son görülen yanıtın imzasını yerelde saklar. Sunucudaki HAZIR/GÖRÜLDÜ durumu
// ("yeni istek gönderilebilir mi") ile bu tamamen ayrı bir kavramdır.
//
// İmza yalnızca requestId değil, yanıt metninin uzunluğunu da içerir: takip
// mesajına gelen yeni uzman yanıtı aynı satıra (aynı requestId) eklendiği için
// yalnızca requestId'ye bakmak, ilk yanıttan sonraki yanıtlarda noktayı hiç
// yakmıyordu.
export const replySignature = (requestId: string | null | undefined, answer: string | null | undefined): string | null =>
  requestId ? `${requestId}:${String(answer ?? '').length}` : null;

export const useUnreadReply = (
  storageKey: string,
  signature: string | null,
  hasAnswer: boolean,
) => {
  const [unread, setUnread] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!hasAnswer || !signature) { setUnread(false); return; }
    getConfig(storageKey)
      .then(lastSeen => { if (!cancelled) setUnread(lastSeen !== signature); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [storageKey, signature, hasAnswer]);

  // seenSignature verilirse (ör. Kayıtlarım'da açılan kaydın güncel yanıtı) o
  // saklanır; sekme durumu henüz tazelenmemişse bile doğru yanıt görülmüş sayılır.
  const markSeen = useCallback((seenSignature?: string | null) => {
    const value = seenSignature ?? signature;
    if (!value) return;
    setConfig(storageKey, value).catch(() => {});
    if (value === signature) setUnread(false);
  }, [storageKey, signature]);

  return { unread, markSeen };
};
