import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';
import { tokens } from '../../config/tokens';
import { requestPermission } from '../../notifications';
import {
  WelcomeArt, FuelArt, MaintenanceArt, ConsultingArt, NotificationArt,
} from './OnboardingArt';

const t = tokens;

// Tanıtım akışı — sektörde yaygın kabul gören ilkelere göre kuruldu
// (Apple HIG "Onboarding": kısa, atlanabilir, uygulamanın kendi içeriğine
// odaklı; izin gerekiyorsa nedenini açıklayarak akışın içinde iste):
//   • Her ekranda TEK mesaj + uygulamanın gerçek arayüzünden küçük bir örnek
//     (soyut çizim yerine "bunu göreceksiniz" hissi).
//   • Her an "Atla"; ilerleme noktalarıyla kaç ekran kaldığı belli.
//   • Bildirim izni sistem penceresinden ÖNCE kendi cümlelerimizle anlatılır
//     ve "Şimdi Değil" seçeneği hep vardır (izin ön-açıklaması / priming).
//   • Kayıt/hesap ekranı yok — uygulama hesap istemiyor, ilk değer hemen.

export interface Slide {
  key: string;
  title: string;
  body: string;
  Art: React.ComponentType;
}

const SLIDES: Slide[] = [
  {
    key: 'welcome',
    title: "OtoHead'e hoş geldiniz",
    body: 'Doğru aracı seçin, sahip olduğunuz aracı kolayca yönetin. Hesap açmanız gerekmez; araç verileriniz yalnızca telefonunuzda saklanır.',
    Art: WelcomeArt,
  },
  {
    key: 'fuel',
    title: 'Yakıt masrafınızı netleştirin',
    body: 'Her dolumu kaydedin; ortalama tüketiminizi ve kilometre başı maliyetinizi görün. Fişin fotoğrafını çekin, bilgiler otomatik dolsun.',
    Art: FuelArt,
  },
  {
    key: 'maintenance',
    title: 'Hiçbir tarihi kaçırmayın',
    body: 'Bakım, muayene, sigorta ve kasko kayıtlarınızı tek yerde tutun. Sonraki tarih ve kilometre otomatik hesaplanır.',
    Art: MaintenanceArt,
  },
  {
    key: 'consulting',
    title: 'Uzman görüşüyle karar verin',
    body: 'Bütçenize uygun araç önerisi alın, beğendiğiniz ilanı değerlendirtin ya da satacağınız aracın piyasa değerini öğrenin.',
    Art: ConsultingArt,
  },
  {
    key: 'notifications',
    title: 'Zamanı gelince haber verelim',
    body: 'Bakım veya muayene tarihi yaklaştığında ve uzman yanıtınız hazır olduğunda size bildirim gönderelim.',
    Art: NotificationArt,
  },
];

interface Props {
  // Akış bittiğinde (tamamlandı, atlandı veya izin adımı geçildi) çağrılır.
  onDone: () => void;
  // Başka bir tanıtım (ör. İşletme modu) aynı ekranı kendi slaytlarıyla kullanır.
  slides?: Slide[];
  // 'notifications': son ekranda bildirim izni ön-açıklaması (varsayılan).
  // 'start': son ekranda yalnızca "Başlayalım".
  finalStep?: 'notifications' | 'start';
}

export default function Onboarding({ onDone, slides = SLIDES, finalStep = 'notifications' }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<Slide>>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [index, setIndex] = useState(0);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [busy, setBusy] = useState(false);

  const isLast = index === slides.length - 1;

  // Tanıtım "Nasıl Kullanılır?" ile tekrar açıldığında izin zaten verilmiş
  // olabilir — o durumda son ekranda izin istemek yerine "Başlayalım" yazar.
  useEffect(() => {
    Notifications.getPermissionsAsync()
      .then(p => setPermissionGranted(p.status === 'granted'))
      .catch(() => {});
  }, []);

  const goTo = useCallback((i: number) => {
    listRef.current?.scrollToOffset({ offset: i * width, animated: true });
    setIndex(i);
  }, [width]);

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(i);
  };

  const handleNext = () => {
    if (!isLast) goTo(index + 1);
  };

  const handleAllow = async () => {
    if (busy) return;
    setBusy(true);
    try { await requestPermission(); } catch {}
    setBusy(false);
    onDone();
  };

  return (
    <View style={[s.root, { paddingTop: insets.top, paddingBottom: insets.bottom + t.spacing.base }]}>
      {/* Üst çubuk: son ekran hariç her zaman "Atla". Yer tutucu, son ekranda
          da yüksekliği koruyup içeriğin zıplamasını önler. */}
      <View style={s.topBar}>
        {!isLast ? (
          <Pressable
            onPress={onDone}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Tanıtımı atla"
            style={({ pressed }) => [s.skip, pressed && { opacity: 0.5 }]}
          >
            <Text style={s.skipText}>Atla</Text>
          </Pressable>
        ) : <View style={s.skip} />}
      </View>

      <Animated.FlatList
        ref={listRef as any}
        data={slides}
        keyExtractor={item => item.key}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumEnd}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { x: scrollX } } }],
          { useNativeDriver: false },
        )}
        scrollEventThrottle={16}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => {
          // Görsel, kaydırırken hafifçe solup yerine oturur — sayfa geçişine
          // derinlik katar ama dikkat dağıtmaz.
          const range = [(i - 1) * width, i * width, (i + 1) * width];
          const opacity = scrollX.interpolate({ inputRange: range, outputRange: [0.3, 1, 0.3], extrapolate: 'clamp' });
          const translateY = scrollX.interpolate({ inputRange: range, outputRange: [16, 0, 16], extrapolate: 'clamp' });
          const { Art } = item;
          return (
            <View style={[s.slide, { width }]}>
              <Animated.View style={[s.artWrap, { opacity, transform: [{ translateY }] }]}>
                <Art />
              </Animated.View>
              <View style={s.textWrap}>
                <Text style={s.title} accessibilityRole="header">{item.title}</Text>
                <Text style={s.body}>{item.body}</Text>
              </View>
            </View>
          );
        }}
      />

      {/* İlerleme noktaları — etkin olan uzayarak belirginleşir. */}
      <View style={s.dots} accessibilityLabel={`Adım ${index + 1} / ${slides.length}`}>
        {slides.map((sl, i) => {
          const range = [(i - 1) * width, i * width, (i + 1) * width];
          const dotWidth = scrollX.interpolate({ inputRange: range, outputRange: [8, 24, 8], extrapolate: 'clamp' });
          const dotOpacity = scrollX.interpolate({ inputRange: range, outputRange: [0.25, 1, 0.25], extrapolate: 'clamp' });
          return <Animated.View key={sl.key} style={[s.dot, { width: dotWidth, opacity: dotOpacity }]} />;
        })}
      </View>

      <View style={s.actions}>
        {!isLast && (
          <Pressable
            onPress={handleNext}
            accessibilityRole="button"
            style={({ pressed }) => [s.primaryBtn, pressed && s.primaryBtnPressed]}
          >
            <Text style={s.primaryText}>Devam</Text>
          </Pressable>
        )}

        {isLast && (permissionGranted || finalStep === 'start') && (
          <Pressable
            onPress={onDone}
            accessibilityRole="button"
            style={({ pressed }) => [s.primaryBtn, pressed && s.primaryBtnPressed]}
          >
            <Text style={s.primaryText}>Başlayalım</Text>
          </Pressable>
        )}

        {isLast && !permissionGranted && finalStep === 'notifications' && (
          <>
            <Pressable
              onPress={handleAllow}
              disabled={busy}
              accessibilityRole="button"
              style={({ pressed }) => [s.primaryBtn, (pressed || busy) && s.primaryBtnPressed]}
            >
              <Text style={s.primaryText}>Bildirimlere İzin Ver</Text>
            </Pressable>
            <Pressable
              onPress={onDone}
              hitSlop={8}
              accessibilityRole="button"
              style={({ pressed }) => [s.secondaryBtn, pressed && { opacity: 0.5 }]}
            >
              <Text style={s.secondaryText}>Şimdi Değil</Text>
            </Pressable>
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: t.color.bg.base,
  },
  topBar: {
    height: 48,
    paddingHorizontal: t.spacing.base,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  skip: {
    minWidth: 48,
    height: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  skipText: {
    ...t.typography.button,
    color: t.color.text.muted,
  },
  slide: {
    flex: 1,
    paddingHorizontal: t.spacing.xl,
  },
  artWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textWrap: {
    paddingBottom: t.spacing.lg,
    minHeight: 150,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: '#0D1520',
    textAlign: 'center',
  },
  body: {
    ...t.typography.bodyLg,
    color: t.color.text.secondary,
    textAlign: 'center',
    marginTop: t.spacing.md,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    height: 24,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    backgroundColor: t.color.brand.primary,
  },
  actions: {
    paddingHorizontal: t.spacing.xl,
    paddingTop: t.spacing.base,
    // Son ekrandaki iki düğmeye (54 + 4 + 46) yetecek sabit yükseklik — böylece
    // ekranlar arasında ilerleme noktaları ve metin yerinden oynamaz.
    height: t.spacing.base + 54 + 4 + 46,
  },
  primaryBtn: {
    height: 54,
    borderRadius: 27,
    backgroundColor: '#0B2550',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnPressed: {
    opacity: 0.85,
  },
  primaryText: {
    ...t.typography.button,
    fontSize: 16,
    color: t.color.text.inverse,
  },
  secondaryBtn: {
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: t.spacing.xs,
  },
  secondaryText: {
    ...t.typography.button,
    color: t.color.text.secondary,
  },
});
