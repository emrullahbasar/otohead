import React, { useEffect, useMemo, useRef } from "react";
import { Animated, View, Image, Pressable, StyleSheet } from "react-native";
import { Car } from "../../types";

// Ana sayfa başlığı: logo ortada sabit; solda (kenara yaslı) marka-model,
// sağda (kenara yaslı) kullanıcının araca verdiği ad. Birden fazla araç varsa sıradaki
// araç hemen altında biraz küçük ve soluk görünür; takvimdeki gün/ay tekerleği
// gibi yukarı kaydırılarak ya da alttaki araca dokunularak araç değiştirilir. Sıra döngüseldir: seçili araç hep
// üstte, sıradaki hep altında.

const ROW = 40;          // satır aralığı (kaydırma adımı)
const LOGO = 44;
const PEEK = 30;         // alttaki aracın görünen kısmı
const SMALL = 0.8;       // alttaki aracın ölçeği
const INK = "#0D1520";
const BRAND_MODEL = "#3A4555";

interface Props {
  cars: Car[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export default function CarWheel({ cars, selectedId, onSelect }: Props) {
  // Seçim değişince liste yeni sırayla, en başta ve yeni bir kaydırma değeriyle
  // TEK SEFERDE çizilir (ScrollView anahtarla yeniden kurulur). Eskiden önce yeni
  // sıra eski kaydırma konumunda çiziliyor, bir kare sonra başa alınıyordu;
  // arada yanlış araç görünüp ekran "git gel" yapıyordu.
  const scrollY = useMemo(() => new Animated.Value(0), [selectedId]);
  const ref = useRef<any>(null);
  const sel = Math.max(0, cars.findIndex(c => c.id === selectedId));
  const ordered = [...cars.slice(sel), ...cars.slice(0, sel)];
  const multi = cars.length > 1;
  const lastSent = useRef<string | null>(null);
  const dragTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { lastSent.current = null; }, [selectedId]);

  const tapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (dragTimer.current) clearTimeout(dragTimer.current);
    if (tapTimer.current) clearTimeout(tapTimer.current);
  }, []);

  // Alttaki araca dokununca: tekerlek o satıra kayar, kayma bitince seçilir
  // (parmakla kaydırmayla aynı görünüm).
  const goTo = (i: number) => {
    if (i === 0) return;
    if (tapTimer.current) clearTimeout(tapTimer.current);
    ref.current?.scrollTo({ y: i * ROW, animated: true });
    tapTimer.current = setTimeout(() => settleAt(i * ROW), 320);
  };

  const settleAt = (y: number) => {
    const i = Math.min(ordered.length - 1, Math.max(0, Math.round(y / ROW)));
    // Parmak satır arasında bırakıldıysa (ivmesiz) en yakın satıra oturt.
    if (Math.abs(y - i * ROW) > 1) ref.current?.scrollTo({ y: i * ROW, animated: true });
    const id = ordered[i]?.id;
    if (id && id !== selectedId && id !== lastSent.current) {
      lastSent.current = id;
      onSelect(id);
    }
  };

  const logo = (
    <View pointerEvents="none" style={s.logoWrap}>
      <Image source={require("../../../assets/icon.png")} style={s.logo} accessibilityIgnoresInvertColors />
    </View>
  );

  if (cars.length === 0) {
    return <View style={[s.wrap, { height: LOGO }]}>{logo}</View>;
  }

  const top = (LOGO - ROW) / 2; // ilk satır logonun dikey ortasına hizalı

  return (
    <View style={[s.wrap, { height: multi ? LOGO + PEEK - top : LOGO }]}>
      <Animated.ScrollView
        key={selectedId ?? "none"}
        ref={ref}
        style={{ marginTop: top }}
        scrollEnabled={multi}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        contentContainerStyle={{ paddingBottom: multi ? PEEK : 0 }}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        onScrollEndDrag={e => {
          // İvmesiz bırakışta momentum olayı gelmez; kısa bekleyip kendimiz oturturuz.
          const y = e.nativeEvent.contentOffset.y;
          if (dragTimer.current) clearTimeout(dragTimer.current);
          dragTimer.current = setTimeout(() => settleAt(y), 180);
        }}
        onMomentumScrollBegin={() => { if (dragTimer.current) clearTimeout(dragTimer.current); }}
        onMomentumScrollEnd={e => settleAt(e.nativeEvent.contentOffset.y)}
        accessibilityLabel={multi ? "Araç seçici, değiştirmek için yukarı kaydırın" : undefined}
      >
        {ordered.map((c, i) => {
          const nick = c.nickname?.trim() || "";
          const bm = [c.brand, c.model].filter(Boolean).join(" ");
          const range = [(i - 1) * ROW, i * ROW, (i + 1) * ROW];
          const scale = scrollY.interpolate({ inputRange: range, outputRange: [SMALL, 1, SMALL], extrapolate: "clamp" });
          const opacity = scrollY.interpolate({ inputRange: range, outputRange: [0.45, 1, 0], extrapolate: "clamp" });
          return (
            <Pressable
              key={c.id}
              style={s.row}
              onPress={i === 0 ? undefined : () => goTo(i)}
              disabled={i === 0}
              accessibilityRole={i === 0 ? "text" : "button"}
              accessibilityLabel={i === 0 ? [bm, nick].filter(Boolean).join(", ") : `${nick || bm} aracına geç`}
            >
              <Animated.Text
                style={[s.left, !nick && s.leftStrong, { opacity, transform: [{ scale }] }]}
                numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}
              >
                {bm}
              </Animated.Text>
              <View style={s.gap} />
              <Animated.Text
                style={[s.right, { opacity, transform: [{ scale }] }]}
                numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}
              >
                {nick}
              </Animated.Text>
            </Pressable>
          );
        })}
      </Animated.ScrollView>
      {logo}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: 18, overflow: "hidden" },
  row: { height: ROW, flexDirection: "row", alignItems: "center" },
  // Solda marka-model, sağda araca verilen ad; ikisi de kenara yaslı ve
  // küçülürken kendi kenarına doğru küçülür.
  left: { flex: 1, fontSize: 18, fontWeight: "700", color: BRAND_MODEL, textAlign: "left", transformOrigin: "left center" },
  leftStrong: { fontSize: 20, fontWeight: "800", color: INK },
  right: { flex: 1, fontSize: 22, fontWeight: "800", color: INK, letterSpacing: -0.4, textAlign: "right", transformOrigin: "right center" },
  gap: { width: LOGO + 24 },
  logoWrap: { position: "absolute", top: 0, left: 0, right: 0, height: LOGO, alignItems: "center", justifyContent: "center" },
  logo: { width: LOGO, height: LOGO, borderRadius: 12 },
});
