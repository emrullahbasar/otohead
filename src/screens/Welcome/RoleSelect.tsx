// İlk açılış: açılış ekranındaki logo (aynı görsel, aynı boyut, aynı zemin)
// kesintisiz şekilde yukarı kayar, ardından iki rol kartı belirir. Yalnızca
// yeni kurulumda ve bir kez gösterilir; seçim ayarlardan değiştirilebilir.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { AppRole } from '../../services/appRole';
import { ChevronRightIcon } from '../../components/icons';

const BG = '#062651';          // app.config splash backgroundColor ile aynı
const LOGO = require('../../../assets/splash-icon.png');
// app.config > expo-splash-screen > imageWidth ile aynı: açılış ekranı
// kalktığında logo aynı yerde ve aynı boyutta durur, sonra hareket eder.
const SPLASH_W = 240;

// start: telefonun kendi açılış ekranı kalktığında true olur. Animasyon ancak
// o zaman başlar; yoksa açılış ekranının arkasında oynayıp görünmeden biter.
export default function RoleSelect({ onSelect, start }: { onSelect: (r: AppRole) => void; start: boolean }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const lift = useRef(new Animated.Value(0)).current;     // 0 → 1: logo yukarı
  const reveal = useRef(new Animated.Value(0)).current;   // 0 → 1: kartlar

  useEffect(() => {
    if (!start) return;
    // Büyük logo bir an ekranda kalır, sonra küçülerek yukarı kayar,
    // ardından seçim kartları belirir.
    Animated.sequence([
      Animated.delay(700),
      Animated.timing(lift, { toValue: 1, duration: 850, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.timing(reveal, { toValue: 1, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, [start, lift, reveal]);

  // Logo ekran ortasından üst bölgeye kayar ve biraz küçülür.
  const END_SCALE = 0.85;
  const targetY = -(height / 2) + insets.top + (SPLASH_W * END_SCALE) / 2 + 8;
  const translateY = lift.interpolate({ inputRange: [0, 1], outputRange: [0, targetY] });
  const scale = lift.interpolate({ inputRange: [0, 1], outputRange: [1, END_SCALE] });
  const cardsY = reveal.interpolate({ inputRange: [0, 1], outputRange: [24, 0] });

  return (
    <View style={st.root}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={st.center}>
          <Animated.Image
            source={LOGO}
            style={{ width: SPLASH_W, height: SPLASH_W, transform: [{ translateY }, { scale }] }}
            resizeMode="contain"
            accessibilityLabel="OtoHead"
          />
        </View>
      </View>

      <Animated.View style={[st.content, { paddingBottom: insets.bottom + 28, opacity: reveal, transform: [{ translateY: cardsY }] }]}>
        <Text style={st.title} accessibilityRole="header">OtoHead'i nasıl kullanacaksınız?</Text>
        <Text style={st.sub}>Size uygun ekranları hazırlayalım. Bu seçimi daha sonra ayarlardan değiştirebilirsiniz.</Text>

        <RoleCard
          title="Bireysel"
          body="Aracımın yakıt, bakım ve masraflarını takip etmek; araç alırken ve satarken uzman görüşü almak istiyorum."
          icon={<PersonalIcon />}
          onPress={() => onSelect('personal')}
        />
        <RoleCard
          title="İşletme"
          body="Servisim veya atölyem için araçları, yapılan işleri ve garantileri takip edip müşterilerime rapor göndermek istiyorum."
          icon={<BusinessIcon />}
          onPress={() => onSelect('business')}
        />
      </Animated.View>
    </View>
  );
}

function RoleCard({ title, body, icon, onPress }: { title: string; body: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      style={({ pressed }) => [st.card, pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 }]}
    >
      <View style={st.cardIcon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={st.cardTitle}>{title}</Text>
        <Text style={st.cardBody}>{body}</Text>
      </View>
      <ChevronRightIcon size={20} color="#7A8494" />
    </Pressable>
  );
}

function PersonalIcon() {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={BG} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M5 16l1.5-5a2 2 0 0 1 1.9-1.4h7.2a2 2 0 0 1 1.9 1.4L19 16" />
      <Rect x={3.5} y={15} width={17} height={4} rx={1.5} />
      <Circle cx={7.5} cy={19.5} r={1.2} />
      <Circle cx={16.5} cy={19.5} r={1.2} />
    </Svg>
  );
}

function BusinessIcon() {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke={BG} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3l-2.5 2.5-2.5-.5-.5-2.5z" />
    </Svg>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 20 },
  title: { fontSize: 25, lineHeight: 31, fontWeight: '800', letterSpacing: -0.5, color: '#F4F1E8', textAlign: 'center' },
  sub: { fontSize: 14, lineHeight: 21, color: 'rgba(255,255,255,0.75)', textAlign: 'center', marginTop: 8, marginBottom: 20 },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 14,
    backgroundColor: '#F4F1E8', borderRadius: 24, padding: 18, minHeight: 92, marginBottom: 12,
  },
  cardIcon: { width: 48, height: 48, borderRadius: 15, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 18, fontWeight: '800', color: '#0D1520', letterSpacing: -0.2 },
  cardBody: { fontSize: 13, lineHeight: 19, color: '#4A5568', marginTop: 2 },
  chevron: { fontSize: 24, color: '#616C7B' },
});
