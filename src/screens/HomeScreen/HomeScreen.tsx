import React, { useState } from "react";
import { View, Text, ScrollView, Pressable, Modal, Alert } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { BUSINESS_ENABLED } from "../../business/flags";
import { useAppRole } from "../../services/appRole";
import { useNavigation } from "@react-navigation/native";
import { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHomeDashboard, UpcomingItem } from "../../hooks/useHomeDashboard";
import { MainTabParamList } from "../../navigation/types";
import { styles, NAVY, CREAM } from "./styles";
import PrivacyModal from "./PrivacyModal";
import CarWheel from "./CarWheel";
import Onboarding from "../Onboarding/Onboarding";
import AdBanner from "../../components/AdBanner";
import { openProPaywall } from "../../services/limits";
import { useEntitlement } from "../../hooks/useEntitlement";
import { onMonetizationChange, paymentsOn, setDevPayments } from "../../config/monetization";
import {
  ArrowDownIcon, ArrowUpIcon, ChevronRightIcon,
  FuelIcon, PlusIcon, RecordTypeIcon, CalendarIcon,
} from "../../components/icons";

type NavigationProp = BottomTabNavigationProp<MainTabParamList>;

const MONTHS = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

const nf = (n: number, d = 0) => n.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
const longDate = (s?: string) => {
  if (!s) return "";
  const [d, m, y] = s.split(".").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

// Kalan süre/mesafe ifadesi (geçmişse "geçti").
function remaining(item: UpcomingItem): { value: string; unit: string; phrase: string; overdue: boolean } {
  if (item.lead === "km" && item.kmLeft !== undefined) {
    const k = item.kmLeft;
    if (k < 0) return { value: nf(Math.abs(k)), unit: "km", phrase: `Hedef km ${nf(Math.abs(k))} km geçildi`, overdue: true };
    return { value: nf(k), unit: "km", phrase: `${nf(k)} km kaldı`, overdue: false };
  }
  const d = item.daysLeft ?? 0;
  if (d < 0) return { value: String(Math.abs(d)), unit: "gün", phrase: `${Math.abs(d)} gün gecikti`, overdue: true };
  if (d === 0) return { value: "0", unit: "gün", phrase: "Bugün", overdue: false };
  return { value: String(d), unit: "gün", phrase: `${d} gün kaldı`, overdue: false };
}

function Ring({ progress, overdue }: { progress: number | null; overdue: boolean }) {
  const size = 92, sw = 8, r = (size - sw) / 2, c = 2 * Math.PI * r;
  const p = overdue ? 1 : progress ?? 0;
  return (
    <Svg width={size} height={size} style={{ position: "absolute" }}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(244,241,232,0.16)" strokeWidth={sw} fill="none" />
      {progress !== null || overdue ? (
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={overdue ? "#F0A23B" : CREAM} strokeWidth={sw} fill="none" strokeLinecap="round"
          strokeDasharray={`${c * p} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      ) : null}
    </Svg>
  );
}

function Sparkline({ data }: { data: number[] }) {
  const pts = data.slice(-8);
  if (pts.length < 2) return null;
  const w = 130, h = 40, pad = 4;
  // En az ±0,75 lt/100 km'lik pencere: küçük farklar abartılı görünmesin.
  const lo = Math.min(...pts), hi = Math.max(...pts);
  const half = Math.max((hi - lo) / 2 + 0.3, 0.75), min = (lo + hi) / 2 - half, span = half * 2;
  const xy = pts.map((v, i) => [pad + (i * (w - pad * 2)) / (pts.length - 1), pad + (1 - (v - min) / span) * (h - pad * 2)]);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const [lx, ly] = xy[xy.length - 1];
  return (
    <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ marginTop: 10 }}>
      <Path d={`${d} L${lx} ${h} L${pad} ${h} Z`} fill="rgba(11,37,80,0.07)" />
      <Path d={d} stroke={NAVY} strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={lx} cy={ly} r={3.6} fill={NAVY} />
    </Svg>
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { switchRole } = useAppRole();
  const navigation = useNavigation<NavigationProp>();
  const dash = useHomeDashboard();
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const isPro = useEntitlement("pro");
  const [payOn, setPayOn] = useState(paymentsOn());
  React.useEffect(() => onMonetizationChange(() => setPayOn(paymentsOn())), []);

  const { car, analysis, series, upcoming } = dash;
  const hero = upcoming[0];
  const rest = upcoming.slice(1);
  const goCar = () => car && navigation.navigate("Araç Yönetimi", { carId: car.id, ts: Date.now() });
  const goFuel = () => car && navigation.navigate("Yakıt", { carId: car.id, ts: Date.now() });

  const delta = series.length >= 2 ? series[series.length - 1] - series[series.length - 2] : null;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 14 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Başlık: logo ortada, araç tekerleği ── */}
      {!dash.loading && <CarWheel cars={dash.cars} selectedId={car?.id ?? null} onSelect={dash.selectCar} />}
      {dash.loading && <View style={{ height: 46, marginBottom: 18 }} />}

      {/* Yüklenirken boş ekran yerine kapsülün yer tutucusu */}
      {dash.loading && (
        <>
          <View style={[styles.hero, { height: 228, opacity: 0.16, shadowOpacity: 0, elevation: 0 }]} />
          <View style={{ flexDirection: "row", gap: 12, marginTop: 40 }}>
            <View style={[styles.tile, { flex: 1, height: 150, opacity: 0.6 }]} />
            <View style={[styles.tile, { flex: 1, height: 150, opacity: 0.6 }]} />
          </View>
        </>
      )}

      {/* ── Canlı kapsül ── */}
      {!dash.loading && (
        <>
          <View style={styles.hero}>
            {!car ? (
              <>
                <View style={styles.heroTop}>
                  <Text style={styles.heroEyebrow}>BAŞLARKEN</Text>
                </View>
                <Text style={styles.heroBig}>İlk aracınızı ekleyin</Text>
                <Text style={styles.heroSub}>Bakım, muayene, sigorta ve yakıt takibi aracınızı eklediğiniz anda başlar.</Text>
                <Pressable style={({ pressed }) => [styles.heroBtn, pressed && styles.pressed]} onPress={() => navigation.navigate("Araç Yönetimi")}>
                  <PlusIcon color={NAVY} />
                  <Text style={styles.heroBtnText}>Araç ekle</Text>
                </Pressable>
              </>
            ) : hero ? (
              (() => {
                const rm = remaining(hero);
                const urgent = rm.overdue || hero.urgency <= 1;
                const parts: string[] = [];
                if (hero.lead === "date") {
                  if (hero.nextDate) parts.push(longDate(hero.nextDate));
                  if (hero.kmLeft !== undefined && hero.kmLeft > 0) parts.push(`ya da ${nf(hero.kmLeft)} km sonra`);
                } else {
                  if (hero.nextKm) parts.push(`${nf(hero.nextKm)} km'de`);
                  if (hero.nextDate) parts.push(`en geç ${longDate(hero.nextDate)}`);
                }
                return (
                  <>
                    <View style={styles.heroTop}>
                      <Text style={styles.heroEyebrow}>{urgent ? "EN ÖNCELİKLİ" : "SIRADAKİ İŞLEM"}</Text>
                    </View>
                    <View style={styles.heroBody}>
                      <View style={{ width: 92, height: 92, alignItems: "center", justifyContent: "center" }}>
                        <Ring progress={hero.progress} overdue={rm.overdue} />
                        {/* Sabit genişlik: 7 haneli km gibi uzun sayılar halkadan taşmadan küçülür. */}
                        <Text style={styles.ringNum} adjustsFontSizeToFit minimumFontScale={0.45} numberOfLines={1} allowFontScaling={false}>{rm.value}</Text>
                        <Text style={styles.ringUnit} allowFontScaling={false}>{rm.unit}</Text>
                      </View>
                      <View style={styles.heroTexts}>
                        <Text style={styles.heroType} numberOfLines={1}>{hero.type}</Text>
                        <Text style={styles.heroBig} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{rm.phrase}</Text>
                        {parts.length > 0 && <Text style={styles.heroSub}>{parts.join(" · ")}</Text>}
                      </View>
                    </View>
                    <Pressable style={({ pressed }) => [styles.heroBtn, pressed && styles.pressed]} onPress={goCar}>
                      <CalendarIcon color={NAVY} />
                      <Text style={styles.heroBtnText}>Kayıtları gör</Text>
                    </Pressable>
                  </>
                );
              })()
            ) : (
              <>
                <View style={styles.heroTop}>
                  <Text style={styles.heroEyebrow}>TAKVİM BOŞ</Text>
                </View>
                <Text style={styles.heroBig}>Yaklaşan bir işlem yok</Text>
                <Text style={styles.heroSub}>Bakım, muayene, sigorta ya da kasko kaydı ekleyin; zamanı gelince hatırlatalım.</Text>
                <Pressable style={({ pressed }) => [styles.heroBtn, pressed && styles.pressed]} onPress={goCar}>
                  <PlusIcon color={NAVY} />
                  <Text style={styles.heroBtnText}>İşlem ekle</Text>
                </Pressable>
              </>
            )}
          </View>
          {rest[0] && (
            <Pressable style={({ pressed }) => [styles.peek, pressed && styles.pressed]} onPress={goCar}>
              <Text style={styles.peekText} numberOfLines={1}>Sırada: {rest[0].type}</Text>
              <Text style={styles.peekStrong}>{(() => { const r = remaining(rest[0]); return r.overdue ? r.phrase : `${r.value} ${r.unit}`; })()}</Text>
            </Pressable>
          )}
        </>
      )}

      {/* ── Bir bakışta ── */}
      {!dash.loading && car && (
        <>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Bir bakışta</Text>
            <Pressable onPress={goFuel} hitSlop={8}><Text style={styles.sectionLink}>Yakıt Takip</Text></Pressable>
          </View>

          {analysis ? (
            <>
              <View style={styles.glance}>
                <Pressable style={({ pressed }) => [styles.tile, styles.tileTall, pressed && styles.pressed]} onPress={goFuel}>
                  <View style={styles.tileLabelRow}>
                    <FuelIcon size={17} color="#5E6878" />
                    <Text style={styles.tileLabel}>Ortalama tüketim</Text>
                  </View>
                  <Text style={styles.tileValue} allowFontScaling={false}>
                    {nf(analysis.consumptionPer100Km, 2)}<Text style={styles.tileUnit}> lt/100 km</Text>
                  </Text>
                  {delta !== null && (
                    <View style={styles.delta}>
                      {delta < 0 ? <ArrowDownIcon /> : delta > 0 ? <ArrowUpIcon /> : null}
                      <Text style={[styles.deltaText, { color: delta < 0 ? "#12873D" : delta > 0 ? "#B26205" : "#5E6878" }]}>
                        {delta === 0 ? "Önceki ölçümle aynı" : `${nf(Math.abs(delta), 2)} önceki ölçüme göre`}
                      </Text>
                    </View>
                  )}
                  <Sparkline data={series} />
                </Pressable>
                <View style={styles.glanceCol}>
                  <Pressable style={({ pressed }) => [styles.tile, pressed && styles.pressed]} onPress={goFuel}>
                    <Text style={styles.tileLabel}>Km başı maliyet</Text>
                    <Text style={styles.tileValueSm} allowFontScaling={false}>{nf(analysis.costPerKm, 2)}<Text style={styles.tileUnit}> ₺</Text></Text>
                  </Pressable>
                  <Pressable style={({ pressed }) => [styles.tile, pressed && styles.pressed]} onPress={goFuel}>
                    <Text style={styles.tileLabel}>Son ölçüm aralığı</Text>
                    <Text style={styles.tileValueSm} allowFontScaling={false}>{nf(analysis.totalDistance)}<Text style={styles.tileUnit}> km</Text></Text>
                  </Pressable>
                </View>
              </View>
              <Text style={styles.tileNote}>Son iki tam dolum arasından hesaplanır.</Text>
            </>
          ) : (
            <Pressable style={({ pressed }) => [styles.emptyTile, pressed && styles.pressed]} onPress={goFuel}>
              <View style={styles.emptyIcon}><FuelIcon size={22} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.emptyTitle}>{dash.fuelCount === 0 ? "İlk dolumunuzu ekleyin" : "Tüketim hesaplanıyor"}</Text>
                <Text style={styles.emptyText}>
                  {dash.fuelCount === 0
                    ? "Fişi okutun; tüketimi ve km başı maliyeti OtoHead hesaplasın."
                    : "Ortalama tüketim için iki tam (depo dolu) dolum kaydı gerekiyor."}
                </Text>
              </View>
              <ChevronRightIcon />
            </Pressable>
          )}

          {dash.monthFills > 0 && (
            <Pressable style={({ pressed }) => [styles.monthRow, pressed && styles.pressed]} onPress={goFuel}>
              <Text style={styles.monthLabel}>Bu ay yakıt · {dash.monthFills} dolum</Text>
              <Text style={styles.monthValue}>{nf(dash.monthSpend, dash.monthSpend % 1 ? 2 : 0)} ₺</Text>
            </Pressable>
          )}
        </>
      )}

      {!dash.loading && <AdBanner />}

      {/* ── Sonra sırada ── */}
      {!dash.loading && car && rest.length > 1 && (
        <>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>Sonra sırada</Text>
            <Pressable onPress={goCar} hitSlop={8}><Text style={styles.sectionLink}>Tümü</Text></Pressable>
          </View>
          <View style={styles.list}>
            {rest.slice(1, 5).map((item, i) => {
              const r = remaining(item);
              return (
                <Pressable
                  key={item.recordId}
                  style={({ pressed }) => [styles.row, i > 0 && styles.rowBorder, pressed && { backgroundColor: "#F3F5F9" }]}
                  onPress={goCar}
                >
                  <View style={styles.rowIcon}><RecordTypeIcon type={item.type} size={21} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle} numberOfLines={1}>{item.type}</Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {item.lead === "km" && item.nextKm ? `${nf(item.nextKm)} km'de` : longDate(item.nextDate)}
                    </Text>
                  </View>
                  <View style={styles.rowRight}>
                    <Text style={[styles.rowValue, r.overdue && { color: "#C2410C" }]}>{r.overdue ? "Geçti" : `${r.value} ${r.unit}`}</Text>
                    {r.overdue && <Text style={styles.rowValueSub}>{r.value} {r.unit}</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      {/* ── Alt bilgi ── */}
      <View style={styles.footer}>
        <View style={styles.footerLinks}>
          <Pressable onPress={() => setShowGuide(true)} hitSlop={12} style={{ paddingVertical: 12, paddingHorizontal: 8 }}>
            <Text style={[styles.footerText, { textDecorationLine: "underline" }]}>Nasıl Kullanılır?</Text>
          </Pressable>
          <Pressable onPress={() => setShowPrivacy(true)} hitSlop={12} style={{ paddingVertical: 12, paddingHorizontal: 8 }}>
            <Text style={[styles.footerText, { textDecorationLine: "underline" }]}>Gizlilik ve Veriler</Text>
          </Pressable>
        </View>
        {/* Servis/atölye sahibi için İşletme moduna geçiş. İşletme modu yayına çıkana kadar gizli. */}
        {BUSINESS_ENABLED && (
          <Pressable
            onPress={() => Alert.alert(
              "İşletme Moduna Geç",
              "OtoHead, servis veya atölyeniz için araç, iş ve garanti takibi yapacağınız işletme modunda açılacak. Bireysel kayıtlarınız silinmez; istediğiniz zaman geri dönebilirsiniz.",
              [{ text: "Vazgeç", style: "cancel" }, { text: "İşletme Moduna Geç", onPress: () => switchRole("business") }],
            )}
            hitSlop={12}
            style={{ paddingVertical: 8, alignSelf: "center" }}
          >
            <Text style={[styles.footerText, { textDecorationLine: "underline" }]}>Servisiniz mi var? İşletme moduna geçin</Text>
          </Pressable>
        )}
        {payOn && !isPro && (
          <Pressable onPress={() => openProPaywall('menu')} hitSlop={12} style={{ paddingVertical: 8, alignSelf: "center" }}>
            <Text style={[styles.footerText, { textDecorationLine: "underline", color: NAVY, fontWeight: "700" }]}>OtoHead Pro · Reklamsız ve sınırsız</Text>
          </Pressable>
        )}
        {__DEV__ && (
          <Pressable onPress={() => setDevPayments(!payOn)} hitSlop={12} style={{ paddingVertical: 8, alignSelf: "center" }}>
            <Text style={[styles.footerText, { textDecorationLine: "underline" }]}>[Geliştirici] Ücretli özellikler: {payOn ? "AÇIK" : "KAPALI"}</Text>
          </Pressable>
        )}
        <Text style={styles.footerText} numberOfLines={1} adjustsFontSizeToFit>OtoHead • Araç Danışmanlık ve Takip Uygulaması</Text>
      </View>

      <PrivacyModal visible={showPrivacy} onClose={() => setShowPrivacy(false)} />
      <Modal visible={showGuide} animationType="slide" statusBarTranslucent onRequestClose={() => setShowGuide(false)}>
        <Onboarding onDone={() => setShowGuide(false)} />
      </Modal>
    </ScrollView>
  );
}
