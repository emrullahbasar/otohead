import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { tokens } from '../../config/tokens';

const t = tokens;

// Tanıtım ekranlarının görselleri. Soyut çizim yerine uygulamanın kendi
// arayüzünden sadeleştirilmiş "canlı" örnekler — kullanıcı ileride göreceği
// kartları burada önceden tanır. Hepsi kodla çizildiği için her ekran
// boyutunda keskin kalır ve uygulama paketine görsel dosyası eklemez.

const ICON_FUEL        = require('../../../assets/icons/fuel.png');
const ICON_MAINTENANCE = require('../../../assets/icons/maintenance.png');
const ICON_CONSULTING  = require('../../../assets/icons/consulting.png');
// Uygulama simgesiyle birebir aynı resmi logo (mağazada ve ana ekranda görülen).
const LOGO             = require('../../../assets/icon.png');
const HEAD             = require('../../../assets/head-silhouette.png');

export function Panel({ children }: { children: React.ReactNode }) {
  return <View style={s.panel}>{children}</View>;
}

export function IconBadge({ source, size = 40 }: { source: any; size?: number }) {
  return (
    <View style={[s.iconBadge, { width: size, height: size, borderRadius: size / 2 }]}>
      <Image source={source} style={{ width: size * 0.5, height: size * 0.5, tintColor: t.color.brand.primary }} resizeMode="contain" />
    </View>
  );
}

// ── 1. Hoş geldiniz ──
export function WelcomeArt() {
  return (
    <Panel>
      <Image source={LOGO} style={s.welcomeLogo} resizeMode="cover" accessibilityLabel="OtoHead logosu" />
      <Text style={s.welcomeTag}>Araç Danışmanlık ve Takip</Text>
      <View style={s.welcomeRow}>
        {[ICON_FUEL, ICON_MAINTENANCE, ICON_CONSULTING].map((src, i) => (
          <IconBadge key={i} source={src} size={48} />
        ))}
      </View>
    </Panel>
  );
}

// ── 2. Yakıt Takip ──
export function FuelArt() {
  return (
    <Panel>
      <View style={s.card}>
        <Text style={s.overline}>ORTALAMA TÜKETİM</Text>
        <View style={s.bigRow}>
          <Text style={s.bigNumber}>6,7</Text>
          <Text style={s.bigUnit}>lt / 100 km</Text>
        </View>
        <View style={s.divider} />
        <View style={s.splitRow}>
          <View style={s.splitCell}>
            <Text style={s.cellValue}>3,15 ₺</Text>
            <Text style={s.cellLabel}>km başı maliyet</Text>
          </View>
          <View style={s.splitDivider} />
          <View style={s.splitCell}>
            <Text style={s.cellValue}>1.850 ₺</Text>
            <Text style={s.cellLabel}>son dolum</Text>
          </View>
        </View>
      </View>
      <View style={[s.card, s.cardRow, { marginTop: t.spacing.md }]}>
        <IconBadge source={ICON_FUEL} size={36} />
        <View style={{ flex: 1 }}>
          <Text style={s.rowTitle} numberOfLines={1}>Fiş okundu</Text>
          <Text style={s.rowSub} numberOfLines={1}>Bilgiler dolduruldu</Text>
        </View>
        <View style={[s.pill, s.pillSuccess]}><Text style={[s.pillText, { color: t.color.success.default }]}>Hazır</Text></View>
      </View>
    </Panel>
  );
}

// ── 3. Araç Yönetimi ──
const MAINT_ROWS: { title: string; sub: string; tone: 'warning' | 'info' | 'success'; badge: string }[] = [
  { title: 'Muayene',          sub: 'Sonraki: 02.12.2026', tone: 'warning', badge: '12 gün' },
  { title: 'Periyodik Bakım',  sub: 'Sonraki: 95.000 km',  tone: 'info',    badge: '2.400 km' },
  { title: 'Kasko',            sub: 'Sonraki: 18.04.2027', tone: 'success', badge: '5 ay' },
];

export function MaintenanceArt() {
  return (
    <Panel>
      <View style={s.card}>
        <View style={[s.cardRow, { marginBottom: t.spacing.sm }]}>
          <IconBadge source={ICON_MAINTENANCE} size={36} />
          <View style={{ flex: 1 }}>
            <Text style={s.rowTitle}>Aracım</Text>
            <Text style={s.rowSub}>Yaklaşan işlemler</Text>
          </View>
        </View>
        {MAINT_ROWS.map((r, i) => (
          <View key={r.title} style={[s.listRow, i > 0 && s.listRowBorder]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{r.title}</Text>
              <Text style={s.rowSub}>{r.sub}</Text>
            </View>
            <View style={[s.pill, { backgroundColor: t.color[r.tone].bg, borderColor: t.color[r.tone].border }]}>
              <Text style={[s.pillText, { color: t.color[r.tone].default }]}>{r.badge}</Text>
            </View>
          </View>
        ))}
      </View>
    </Panel>
  );
}

// ── 4. Danışmanlık ──
const CONSULT_ROWS = [
  { title: 'Araç Önerisi',   sub: 'Bütçenize uygun seçenekler' },
  { title: 'Alacağım Araç',  sub: 'İlan için uzman görüşü' },
  { title: 'Satacağım Araç', sub: 'Piyasa fiyat tahmini' },
];

export function ConsultingArt() {
  return (
    <Panel>
      <View style={s.card}>
        {CONSULT_ROWS.map((r, i) => (
          <View key={r.title} style={[s.listRow, i > 0 && s.listRowBorder]}>
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>{r.title}</Text>
              <Text style={s.rowSub}>{r.sub}</Text>
            </View>
            <Text style={s.chevron}>›</Text>
          </View>
        ))}
      </View>
      <View style={s.bubble}>
        <Text style={s.bubbleLabel}>UZMAN YANITI</Text>
        <Text style={s.bubbleText}>Bu bütçede öne çıkan üç seçeneği sizin için derledim…</Text>
      </View>
    </Panel>
  );
}

// ── 5. Bildirimler ──
export function Notif({ title, body, time }: { title: string; body: string; time: string }) {
  return (
    <View style={s.notif}>
      <View style={s.notifIcon}>
        <Image source={HEAD} style={{ width: 16, height: 16, tintColor: t.color.text.inverse }} resizeMode="contain" />
      </View>
      <View style={{ flex: 1 }}>
        <View style={s.notifHead}>
          <Text style={s.notifApp}>OtoHead</Text>
          <Text style={s.notifTime}>{time}</Text>
        </View>
        <Text style={s.notifTitle}>{title}</Text>
        <Text style={s.notifBody} numberOfLines={2}>{body}</Text>
      </View>
    </View>
  );
}

export function NotificationArt() {
  return (
    <Panel>
      <Notif time="şimdi" title="Muayene tarihiniz yaklaşıyor" body="Aracınızın muayenesine 7 gün kaldı." />
      <View style={{ height: t.spacing.md }} />
      <Notif time="2 sa önce" title="Uzman yanıtınız hazır" body="Araç değerlendirme talebiniz yanıtlandı." />
    </Panel>
  );
}

// İşletme tanıtımı (src/business/BusinessOnboarding.tsx) aynı görsel dili kullansın diye dışa açık.
export const s = StyleSheet.create({
  panel: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: t.color.brand.pale,
    borderRadius: 24,
    padding: t.spacing.lg,
  },
  card: {
    backgroundColor: t.color.bg.surface,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.color.border.default,
    padding: t.spacing.base,
    ...t.elevation.sm,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
  },
  iconBadge: {
    backgroundColor: t.color.brand.light,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Hoş geldiniz
  welcomeLogo: {
    alignSelf: 'center',
    width: 112,
    height: 112,
    borderRadius: 26,
    marginTop: t.spacing.sm,
    marginBottom: t.spacing.md,
  },
  welcomeName: {
    ...t.typography.h1,
    color: t.color.brand.primary,
    textAlign: 'center',
    marginTop: t.spacing.base,
  },
  welcomeTag: {
    ...t.typography.bodySm,
    color: t.color.text.muted,
    textAlign: 'center',
  },
  welcomeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: t.spacing.base,
    marginTop: t.spacing.lg,
    marginBottom: t.spacing.sm,
  },

  // Ortak metin
  overline: {
    ...t.typography.overline,
    color: t.color.text.muted,
  },
  bigRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 4,
  },
  bigNumber: {
    fontSize: 40,
    fontWeight: '700',
    color: t.color.brand.primary,
    letterSpacing: -1,
  },
  bigUnit: {
    ...t.typography.bodySm,
    color: t.color.text.secondary,
  },
  divider: {
    height: 1,
    backgroundColor: t.color.border.divider,
    marginVertical: t.spacing.md,
  },
  splitRow: {
    flexDirection: 'row',
  },
  splitCell: {
    flex: 1,
    alignItems: 'center',
  },
  splitDivider: {
    width: 1,
    backgroundColor: t.color.border.divider,
  },
  cellValue: {
    ...t.typography.h3,
    color: t.color.text.primary,
  },
  cellLabel: {
    ...t.typography.caption,
    color: t.color.text.muted,
  },
  rowTitle: {
    ...t.typography.h3,
    fontSize: 15,
    color: t.color.text.primary,
  },
  rowSub: {
    ...t.typography.caption,
    color: t.color.text.muted,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: t.spacing.md,
  },
  listRowBorder: {
    borderTopWidth: 1,
    borderTopColor: t.color.border.divider,
  },
  // Rozet hiçbir zaman bölünmez/kesilmez; yer darsa soldaki başlık daralır.
  pill: {
    flexShrink: 0,
    marginLeft: t.spacing.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: t.radius.full,
    borderWidth: 1,
  },
  pillSuccess: {
    backgroundColor: t.color.success.bg,
    borderColor: t.color.success.border,
  },
  // letterSpacing bilerek yok: Android, harf aralıklı kalın yazının genişliğini
  // eksik ölçüp rozet metnini "2.400 k…" diye kesiyordu.
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  chevron: {
    fontSize: 22,
    color: t.color.text.muted,
  },

  // Danışmanlık yanıt balonu
  bubble: {
    marginTop: t.spacing.md,
    marginLeft: t.spacing['2xl'],
    backgroundColor: t.color.brand.primary,
    borderRadius: t.radius.lg,
    borderBottomRightRadius: 4,
    padding: t.spacing.md,
  },
  bubbleLabel: {
    ...t.typography.overline,
    color: '#B9C8DD',
  },
  bubbleText: {
    ...t.typography.bodySm,
    color: t.color.text.inverse,
    marginTop: 2,
  },

  // Bildirim kartı (sistem bildirimi görünümü)
  notif: {
    flexDirection: 'row',
    gap: t.spacing.md,
    backgroundColor: t.color.bg.surface,
    borderRadius: t.radius.xl,
    padding: t.spacing.md,
    ...t.elevation.md,
  },
  notifIcon: {
    width: 36,
    height: 36,
    borderRadius: 9,
    backgroundColor: t.color.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  notifApp: {
    ...t.typography.caption,
    fontWeight: '600',
    color: t.color.text.secondary,
  },
  notifTime: {
    ...t.typography.caption,
    color: t.color.text.muted,
  },
  notifTitle: {
    ...t.typography.bodySm,
    fontWeight: '600',
    color: t.color.text.primary,
  },
  notifBody: {
    ...t.typography.caption,
    color: t.color.text.secondary,
  },
});
