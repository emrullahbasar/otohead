// İçerikle karışmayan banner reklam + altında "Reklamları kaldır" bağlantısı.
// Reklam kapalıyken, Pro kullanıcıda ya da reklam yüklenemezse hiç yer kaplamaz.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { adsModule, shouldShowAds, startAds, unitId } from '../services/ads';
import { onEntitlementsChange } from '../services/subscriptions';
import { openProPaywall } from '../services/limits';

export default function AdBanner() {
  const [show, setShow] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const check = () => {
      shouldShowAds()
        .then(ok => (ok ? startAds() : false))
        .then(ok => { if (alive) setShow(!!ok); })
        .catch(() => { if (alive) setShow(false); });
    };
    check();
    const off = onEntitlementsChange(check);   // Pro alınınca hemen kaybolsun
    return () => { alive = false; off(); };
  }, []);

  const m = adsModule();
  const id = unitId('banner');
  if (!show || failed || !m || !id) return null;
  const { BannerAd, BannerAdSize } = m;

  return (
    <View style={st.wrap} accessibilityLabel="Reklam">
      <Text style={st.label}>REKLAM</Text>
      <BannerAd unitId={id} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} onAdFailedToLoad={() => setFailed(true)} />
      <Pressable onPress={() => openProPaywall('ads')} hitSlop={8} style={st.remove} accessibilityRole="button">
        <Text style={st.removeText}>Reklamları kaldır</Text>
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { alignItems: 'center', marginTop: 20 },
  label: { fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2, color: '#8A93A3', marginBottom: 4 },
  remove: { minHeight: 36, justifyContent: 'center' },
  removeText: { fontSize: 13, fontWeight: '600', color: '#0B2550', textDecorationLine: 'underline' },
});
