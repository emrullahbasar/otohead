// Abonelik ekranı (işletme ve bireysel Pro). Apple/Google'ın istediği
// bilgilendirmeler burada: deneme süresi ve sonrasında alınacak ücret,
// otomatik yenileme, nasıl iptal edileceği, geri yükleme, şartlar ve gizlilik.
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  BUSINESS_TRIAL_DAYS, EntitlementId, FALLBACK_PRICES, PlanOption, TERMS_URL,
  getPlans, isAvailable, openManageSubscriptions, purchase, restore, setDevEntitlement,
} from '../services/subscriptions';
import { PRIVACY_POLICY_URL } from '../config/legal';
import { CheckIcon } from './icons';

const NAVY = '#0B2550';
const CREAM = '#F4F1E8';
const INK = '#0D1520';
const MUTED = '#5E6878';

const COPY: Record<EntitlementId, { eyebrow: string; title: string; sub: string; benefits: string[]; extra?: { title: string; text: string } }> = {
  business: {
    eyebrow: 'OTOHEAD İŞLETME',
    title: 'Müşterinizle bağınızı güçlendirin',
    sub: 'Aracın kabulünden müşteriye giden rapora kadar her adım telefonunuzda.',
    benefits: [
      'Plakayı okutarak araç kabul',
      'OtoHead ile kolayca servis raporu',
      'Kendi düzenleyeceğiniz kontrol listesi',
      'Tek dokunuşla müşteriye gönderim',
      'Geçmiş tüm işlemlerin kayıtları',
    ],
  },
  pro: {
    eyebrow: 'OTOHEAD PRO',
    title: 'Reklamsız ve sınırsız',
    sub: 'Tüm araçlarınızı ve yakıt kayıtlarınızı hiçbir sınır olmadan takip edin.',
    benefits: ['Reklam yok', 'Sınırsız araç', 'Sınırsız yakıt kaydı'],
    // Danışmanlık herkese açık; Pro'ya özelmiş gibi madde listesine konmaz.
    extra: {
      title: 'Ayrıca: Uzman araç danışmanlığı',
      text: 'Almayı düşündüğünüz ilan için uzman görüşü, satacağınız aracınız için piyasa fiyat tahmini ve bütçenize uygun araç önerisi. Yanıtlar Kayıtlarım bölümünde saklanır.',
    },
  },
};

interface Props {
  visible: boolean;
  entitlement: EntitlementId;
  onClose: () => void;
  onUnlocked?: () => void;
  closeLabel?: string;      // ör. "Şimdilik değil"
}

export default function Paywall({ visible, entitlement, onClose, onUnlocked, closeLabel = 'Şimdilik değil' }: Props) {
  const insets = useSafeAreaInsets();
  const copy = COPY[entitlement];
  const [plans, setPlans] = useState<PlanOption[] | null>(null);
  const [selected, setSelected] = useState<'monthly' | 'annual'>('annual');
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);
  const available = isAvailable();

  useEffect(() => {
    if (!visible) return;
    setPlans(null);
    getPlans(entitlement).then(setPlans).catch(() => setPlans([]));
  }, [visible, entitlement]);

  const monthly = plans?.find(p => p.period === 'monthly');
  const annual = plans?.find(p => p.period === 'annual');
  const fb = FALLBACK_PRICES[entitlement];
  const plan = selected === 'annual' ? annual : monthly;
  const trialDays = plan?.trialDays ?? (entitlement === 'business' ? BUSINESS_TRIAL_DAYS : null);

  // Yıllık indirim mağaza fiyatlarından hesaplanır; 10 aylık fiyata eşitse
  // "2 ay bedava", değilse yüzde tasarruf.
  const annualBadge = useMemo(() => {
    // Mağaza fiyatı gelmediyse (bağlantı yok) yedek fiyatlardan hesaplanır.
    const FB_NUM = { pro: [99, 699], business: [599, 5990] } as const;
    const m = monthly?.price ?? FB_NUM[entitlement][0];
    const a = annual?.price ?? FB_NUM[entitlement][1];
    const months = a / m;
    if (Math.abs(months - 10) < 0.15) return '2 ay bedava';
    const pct = Math.round((1 - a / (m * 12)) * 100);
    return pct > 0 ? `%${pct} tasarruf` : null;
  }, [monthly, annual, entitlement]);

  const priceOf = (p: 'monthly' | 'annual') =>
    (p === 'monthly' ? monthly?.priceText : annual?.priceText) ?? fb[p];
  const unit = selected === 'annual' ? 'yıl' : 'ay';

  const buy = async () => {
    if (!plan) {
      Alert.alert('Şu an kullanılamıyor', 'Abonelik seçenekleri yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.');
      return;
    }
    setBusy('buy');
    const r = await purchase(plan, entitlement);
    setBusy(null);
    if (r === 'ok') { onUnlocked?.(); onClose(); }
    else if (r === 'error') Alert.alert('Satın alma tamamlanamadı', 'Ödeme alınmadı. Lütfen tekrar deneyin.');
  };

  const doRestore = async () => {
    setBusy('restore');
    const ok = await restore(entitlement);
    setBusy(null);
    if (ok) { Alert.alert('Geri yüklendi', 'Aboneliğiniz etkinleştirildi.'); onUnlocked?.(); onClose(); }
    else Alert.alert('Abonelik bulunamadı', 'Bu mağaza hesabında etkin bir abonelik bulunamadı.');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[st.root, { paddingTop: insets.top + 8 }]}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }} showsVerticalScrollIndicator={false}>
          <Pressable onPress={onClose} hitSlop={12} style={st.close} accessibilityRole="button" accessibilityLabel="Kapat">
            <Text style={st.closeText}>{closeLabel}</Text>
          </Pressable>

          <View style={st.hero}>
            <Text style={st.eyebrow}>{copy.eyebrow}</Text>
            <Text style={st.title}>{copy.title}</Text>
            <Text style={st.sub}>{copy.sub}</Text>
            <View style={{ marginTop: 16, gap: 10 }}>
              {copy.benefits.map(b => (
                <View key={b} style={st.benefit}>
                  <View style={st.check}><CheckIcon size={13} color={NAVY} /></View>
                  <Text style={st.benefitText}>{b}</Text>
                </View>
              ))}
            </View>
            {copy.extra && (
              <View style={st.extra}>
                <Text style={st.extraTitle}>{copy.extra.title}</Text>
                <Text style={st.extraText}>{copy.extra.text}</Text>
              </View>
            )}
          </View>

          <View style={{ gap: 10, marginTop: 18 }}>
            {(['annual', 'monthly'] as const).map(p => {
              const on = selected === p;
              return (
                <Pressable key={p} onPress={() => setSelected(p)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                  style={[st.plan, on && st.planOn]}>
                  <View style={[st.radio, on && st.radioOn]}>{on && <View style={st.radioDot} />}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={st.planTitle}>{p === 'annual' ? 'Yıllık' : 'Aylık'}</Text>
                    <Text style={st.planSub}>{p === 'annual' ? 'Yılda bir ödeme' : 'Her ay ödeme'}</Text>
                  </View>
                  {p === 'annual' && annualBadge ? <View style={st.badge}><Text style={st.badgeText}>{annualBadge}</Text></View> : null}
                  <Text style={st.planPrice}>{priceOf(p)}</Text>
                </Pressable>
              );
            })}
          </View>

          {plans === null && available ? <ActivityIndicator style={{ marginTop: 12 }} color={NAVY} /> : null}

          <Pressable onPress={buy} disabled={!!busy || !available}
            style={({ pressed }) => [st.cta, (!available || pressed) && { opacity: available ? 0.85 : 0.5 }]} accessibilityRole="button">
            {busy === 'buy' ? <ActivityIndicator color={CREAM} /> : (
              <Text style={st.ctaText}>{trialDays ? `${trialDays} gün ücretsiz deneyin` : 'Abone olun'}</Text>
            )}
          </Pressable>

          {/* Zorunlu bilgilendirme (Apple 3.1.2 / Google Play abonelik politikası) */}
          <Text style={st.legal}>
            {trialDays
              ? `${trialDays} gün ücretsiz, sonra ${priceOf(selected)} / ${unit}. Deneme bitmeden iptal ederseniz hiç ücret alınmaz. `
              : `${priceOf(selected)} / ${unit}. `}
            Abonelik, iptal edilmedikçe her dönemin sonunda otomatik olarak yenilenir ve ücret mağaza hesabınızdan alınır. Dönem bitmeden en az 24 saat önce, mağaza hesabınızın abonelik ayarlarından istediğiniz zaman iptal edebilirsiniz; iptal ettiğinizde dönem sonuna kadar kullanmaya devam edersiniz.
          </Text>

          {!available && (
            <Text style={[st.legal, { color: '#B26205' }]}>Satın alma bu sürümde henüz etkin değil.</Text>
          )}

          <View style={st.links}>
            <Link label={busy === 'restore' ? 'Geri yükleniyor…' : 'Satın alımları geri yükle'} onPress={doRestore} />
            <Link label="Aboneliği yönet" onPress={openManageSubscriptions} />
          </View>
          <View style={st.links}>
            <Link label="Kullanım Koşulları" onPress={() => Linking.openURL(TERMS_URL)} />
            <Link label="Gizlilik Politikası" onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} />
          </View>

          {__DEV__ && (
            <View style={st.links}>
              <Link label="[Geliştirici] Aboneliği aç" onPress={() => { setDevEntitlement(entitlement, true); onUnlocked?.(); onClose(); }} />
              <Link label="[Geliştirici] Kapat" onPress={() => setDevEntitlement(entitlement, false)} />
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

function Link({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={{ minHeight: 40, justifyContent: 'center' }} accessibilityRole="link">
      <Text style={st.link}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F5F6F8' },
  close: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  closeText: { fontSize: 15, fontWeight: '600', color: MUTED },
  hero: { backgroundColor: NAVY, borderRadius: 28, padding: 22, marginTop: 4 },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.6, color: 'rgba(244,241,232,0.8)' },
  title: { fontSize: 28, lineHeight: 33, fontWeight: '800', color: CREAM, letterSpacing: -0.6, marginTop: 8 },
  sub: { fontSize: 15, lineHeight: 21, color: 'rgba(244,241,232,0.8)', marginTop: 6 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  extra: { marginTop: 16, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(244,241,232,0.28)' },
  extraTitle: { fontSize: 14, fontWeight: '800', color: CREAM },
  extraText: { fontSize: 13.5, lineHeight: 19, color: 'rgba(244,241,232,0.78)', marginTop: 4 },
  check: { width: 22, height: 22, borderRadius: 11, backgroundColor: CREAM, alignItems: 'center', justifyContent: 'center' },
  benefitText: { flex: 1, fontSize: 15, color: CREAM, fontWeight: '600' },
  plan: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 20,
    borderWidth: 1.5, borderColor: '#E1E6EE', paddingHorizontal: 16, minHeight: 72,
  },
  planOn: { borderColor: NAVY },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#A3ADBB', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: NAVY },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: NAVY },
  planTitle: { fontSize: 16.5, fontWeight: '800', color: INK },
  planSub: { fontSize: 13, color: MUTED, marginTop: 1 },
  badge: { backgroundColor: '#E5F4EA', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 12, fontWeight: '800', color: '#12673A' },
  planPrice: { fontSize: 17, fontWeight: '800', color: INK },
  cta: { marginTop: 18, minHeight: 56, borderRadius: 28, backgroundColor: NAVY, alignItems: 'center', justifyContent: 'center' },
  ctaText: { fontSize: 17, fontWeight: '800', color: CREAM },
  legal: { fontSize: 12.5, lineHeight: 18, color: MUTED, marginTop: 14, textAlign: 'center' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 6, flexWrap: 'wrap' },
  link: { fontSize: 13.5, fontWeight: '600', color: NAVY, textDecorationLine: 'underline' },
});
