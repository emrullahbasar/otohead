import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import { navigationRef } from '../navigation/navigationRef';

// Uzman cevabı bildirimine dokunulunca uygulamayı doğrudan Danışmanlık
// sekmesinde (ilgili alt sekmeyle) açar. Uygulama kapalıyken bildirimle
// açılma (soğuk başlangıç) da bu bileşen üzerinden yakalanır.
export default function NotificationRouter() {
  const response = Notifications.useLastNotificationResponse();
  const handledId = useRef<string | null>(null);

  useEffect(() => {
    if (!response) return;
    if (response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;

    const id = response.notification.request.identifier;
    if (handledId.current === id) return;
    handledId.current = id;

    // İşlenen yanıt temizlenir — aksi halde (özellikle iOS'ta) son dokunulan
    // bildirim saklı kalıp uygulama sonraki açılışlarda da kendiliğinden
    // Danışmanlık sekmesine yönlenebiliyordu.
    Notifications.clearLastNotificationResponse();

    const type = response.notification.request.content.data?.type;
    if (type !== 'suggestion' && type !== 'evaluation' && type !== 'sell') return;

    navigationRef.navigate('Araç Öneri', {
      tab: type === 'evaluation' ? 'evaluate' : type === 'sell' ? 'sell' : 'find',
      ts: Date.now(),
    });
  }, [response]);

  return null;
}
