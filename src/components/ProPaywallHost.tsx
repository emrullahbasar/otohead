// Bireysel tarafın Pro ekranı: sınır dolduğunda ya da "Reklamları kaldır"
// gibi bir yerden açılır. Neden açıldığını kısa bir notla söyler.
import React, { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import Paywall from './Paywall';
import { ProReason, registerProPaywall, FREE_CAR_LIMIT, FREE_FUEL_PER_MONTH } from '../services/limits';

const REASON_TEXT: Record<ProReason, string | null> = {
  car: `Ücretsiz sürümde ${FREE_CAR_LIMIT} araç ekleyebilirsiniz. Daha fazla araç için OtoHead Pro'ya geçin.`,
  fuel: `Ücretsiz sürümde ayda ${FREE_FUEL_PER_MONTH} yakıt kaydı ekleyebilirsiniz. Sınırsız kayıt için OtoHead Pro'ya geçin.`,
  ads: null,
  menu: null,
};

export default function ProPaywallHost() {
  const [reason, setReason] = useState<ProReason | null>(null);

  useEffect(() => {
    registerProPaywall(r => {
      const text = REASON_TEXT[r];
      // Sınır doluysa önce nedeni söyle, sonra ekranı aç (kullanıcı neden
      // engellendiğini anlasın).
      if (text) Alert.alert('Sınıra ulaştınız', text, [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Pro\'yu incele', onPress: () => setReason(r) },
      ]);
      else setReason(r);
    });
    return () => registerProPaywall(null);
  }, []);

  return <Paywall visible={reason !== null} entitlement="pro" onClose={() => setReason(null)} />;
}
