// İşletme modu tanıtımı — bireysel tanıtımla aynı ilkeler (Apple HIG
// "Onboarding": kısa, atlanabilir, her ekranda tek mesaj, uygulamanın gerçek
// arayüzünden örnek). Usta, ilk açılışta 6 ekranda işin tamamını görür:
// kabul → iş kaydı → garanti → rapor → müşterinin geri dönüşü.
import React from 'react';
import { Text, View } from 'react-native';
import Onboarding, { Slide } from '../screens/Onboarding/Onboarding';
import { Panel, Notif, s as a } from '../screens/Onboarding/OnboardingArt';
import { PlateBadge } from '../screens/ManintenanceScreen/components/PlateBadge';
import { t } from './ui';

function Row({ title, sub, right, first }: { title: string; sub?: string; right?: React.ReactNode; first?: boolean }) {
  return (
    <View style={[a.listRow, !first && a.listRowBorder]}>
      <View style={{ flex: 1 }}>
        <Text style={a.rowTitle} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={a.rowSub} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {right}
    </View>
  );
}

function Badge({ text, tone }: { text: string; tone: 'success' | 'warning' | 'info' }) {
  return (
    <View style={[a.pill, { backgroundColor: t.color[tone].bg, borderColor: t.color[tone].border }]}>
      <Text style={[a.pillText, { color: t.color[tone].default }]}>{text}</Text>
    </View>
  );
}

// 1 — Atölyenin dijital defteri
function WorkshopArt() {
  const stat = (v: string, l: string) => (
    <View style={{ flex: 1, alignItems: 'center', backgroundColor: t.color.bg.muted, borderRadius: t.radius.md, paddingVertical: 10 }}>
      <Text style={{ fontSize: 22, fontWeight: '700', color: t.color.brand.primary }}>{v}</Text>
      <Text style={a.rowSub}>{l}</Text>
    </View>
  );
  return (
    <Panel>
      <View style={a.card}>
        <Text style={a.rowTitle}>Usta Mehmet Oto Servis</Text>
        <Text style={a.rowSub}>Ostim Sanayi Sitesi, Ankara</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: t.spacing.md }}>
          {stat('128', 'Araç')}
          {stat('46', 'Bu ay iş')}
          {stat('31', 'Garanti')}
        </View>
      </View>
      <View style={[a.card, { marginTop: t.spacing.md, paddingVertical: 4 }]}>
        <Row first title="Fiat Egea · Ahmet Y." sub="Bugün · Fren bakımı" right={<Badge text="Gönderildi" tone="info" />} />
        <Row title="Renault Clio · Ayşe K." sub="Dün · Triger seti" right={<Badge text="Garantili" tone="success" />} />
      </View>
    </Panel>
  );
}

// 2 — Plakayla kabul
function IntakeArt() {
  const corner = (pos: object) => (
    <View style={[{ position: 'absolute', width: 18, height: 18, borderColor: t.color.brand.primary }, pos]} />
  );
  return (
    <Panel>
      <View style={[a.card, { alignItems: 'center', paddingVertical: t.spacing.lg }]}>
        <View style={{ paddingHorizontal: 22, paddingVertical: 16 }}>
          {corner({ top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 6 })}
          {corner({ top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 6 })}
          {corner({ bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 6 })}
          {corner({ bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 6 })}
          <View style={{ transform: [{ scale: 1.5 }] }}>
            <PlateBadge plate="06ABC123" />
          </View>
        </View>
        <Text style={[a.rowSub, { marginTop: t.spacing.sm }]}>Plaka okundu</Text>
      </View>
      <View style={[a.card, { marginTop: t.spacing.md, paddingVertical: 4 }]}>
        <Row first title="Daha önce geldi" sub="3 iş · son: 12.08.2026" right={<Badge text="1 garanti" tone="success" />} />
      </View>
    </Panel>
  );
}

// 3 — İş kaydı
function JobArt() {
  const check = <Text style={{ color: t.color.success.default, fontWeight: '700', marginRight: 8 }}>✓</Text>;
  const op = (title: string, part: string) => (
    <View style={{ flexDirection: 'row', marginBottom: 8 }}>
      {check}
      <View style={{ flex: 1 }}>
        <Text style={[a.rowTitle, { fontSize: 14 }]}>{title}</Text>
        <Text style={a.rowSub}>Parça: {part}</Text>
      </View>
    </View>
  );
  return (
    <Panel>
      <View style={a.card}>
        <Text style={a.overline}>YAPILAN İŞLEMLER</Text>
        <View style={{ marginTop: t.spacing.sm }}>
          {op('Ön fren balatası değişimi', 'Bosch ön balata')}
          {op('Yağ ve filtre bakımı', 'Castrol 5W-30')}
        </View>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
          {['Önce', 'Sonra', 'Parça'].map(l => (
            <View key={l} style={{ flex: 1, height: 52, borderRadius: 8, backgroundColor: t.color.bg.muted, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={a.rowSub}>{l}</Text>
            </View>
          ))}
        </View>
        <View style={a.divider} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={a.rowTitle}>Toplam</Text>
          <Text style={a.rowTitle}>4.250 ₺</Text>
        </View>
      </View>
    </Panel>
  );
}

// 4 — Garanti
function WarrantyArt() {
  const line = (k: string, v: string, bold?: boolean) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 }}>
      <Text style={[a.rowSub, { fontSize: 13 }, bold && { color: t.color.text.primary, fontWeight: '700' }]}>{k}</Text>
      <Text style={[{ fontSize: 13, color: t.color.text.primary }, bold && { fontWeight: '700' }]}>{v}</Text>
    </View>
  );
  return (
    <Panel>
      <View style={[a.card, { borderColor: t.color.success.border, backgroundColor: t.color.success.bg, borderWidth: 1.5 }]}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: t.color.success.default }}>Garanti Belgesi</Text>
        <Text style={[a.rowTitle, { marginVertical: 6 }]}>Ön fren balatası ve işçilik</Text>
        {line('Süre', '1 yıl / 20.000 km')}
        {line('Başlangıç', '20.11.2026')}
        {line('Bitiş tarihi', '20.11.2027', true)}
        {line('Kilometre sınırı', '105.000 km', true)}
      </View>
    </Panel>
  );
}

// 5 — Rapor müşteriye
function ReportArt() {
  return (
    <Panel>
      <View style={{ alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: '#DCF8C6', borderRadius: t.radius.lg, borderBottomRightRadius: 4, padding: t.spacing.md }}>
        <Text style={{ fontSize: 13, color: '#111827', lineHeight: 19 }}>
          Merhaba Ahmet Bey, 06 ABC 123 plakalı aracınızın servis raporu hazır.
        </Text>
        <View style={{ marginTop: 8, backgroundColor: '#fff', borderRadius: 8, overflow: 'hidden' }}>
          <View style={{ backgroundColor: t.color.brand.primary, padding: 10 }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Usta Mehmet Oto Servis</Text>
            <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11 }}>Servis Raporu · Garanti Belgesi</Text>
          </View>
          <Text style={{ fontSize: 11, color: t.color.text.muted, padding: 8 }}>otohead.com.tr/r/…</Text>
        </View>
      </View>
      <Text style={[a.rowSub, { textAlign: 'right', marginTop: 4 }]}>Kendi WhatsApp'ınızdan · 14:32 ✓✓</Text>
    </Panel>
  );
}

// 6 — Müşteri geri döner
function ReturnArt() {
  return (
    <Panel>
      <Notif time="11 ay sonra" title="Bakım zamanınız yaklaştı" body="Usta Mehmet Oto Servis · Randevu için dokunun." />
      <View style={[a.card, { marginTop: t.spacing.md, paddingVertical: 4 }]}>
        <Row first title="Bu ay" sub="Rapor eklendi" right={<Text style={[a.rowTitle, { color: t.color.brand.primary }]}>14</Text>} />
        <Row title="Hatırlatmadan dönen" sub="Sizi arayan müşteri" right={<Text style={[a.rowTitle, { color: t.color.success.default }]}>6</Text>} />
      </View>
    </Panel>
  );
}

export const BUSINESS_SLIDES: Slide[] = [
  {
    key: 'biz-welcome',
    title: 'Atölyenizin dijital defteri',
    body: 'Tamir ettiğiniz araçları, yaptığınız işleri ve verdiğiniz garantileri tek yerde tutun. Bilgisayar gerekmez; her şey bu telefondan.',
    Art: WorkshopArt,
  },
  {
    key: 'biz-intake',
    title: 'Aracı saniyeler içinde kabul edin',
    body: 'Plakayı kamerayla okutun. Araç daha önce geldiyse yapılan işler ve devam eden garantiler anında karşınızda.',
    Art: IntakeArt,
  },
  {
    key: 'biz-job',
    title: 'Yaptığınız işi kayda geçirin',
    body: 'İşlemleri, kullanılan parçaları, önce/sonra fotoğraflarını ve ücreti girin. Parçalar bir sonraki seferde otomatik önerilir.',
    Art: JobArt,
  },
  {
    key: 'biz-warranty',
    title: 'Garantinizi belgeleyin',
    body: 'Süreyi ve kilometreyi seçin, bitiş tarihi otomatik hesaplanır. Araç tekrar geldiğinde garantinin durumu tek bakışta görünür.',
    Art: WarrantyArt,
  },
  {
    key: 'biz-report',
    title: 'Raporu müşterinize iletin',
    body: 'Tek dokunuşla kendi WhatsApp\'ınızdan, işletmenizin adıyla fotoğraflı servis raporu gönderin.',
    Art: ReportArt,
  },
  {
    key: 'biz-return',
    title: 'Müşteriniz size geri dönsün',
    body: 'Müşteri raporu OtoHead\'e ekler; bakım zamanı gelince uygulama ona sizi hatırlatır. Kaç müşterinin döndüğünü siz de görürsünüz.',
    Art: ReturnArt,
  },
];

export default function BusinessOnboarding({ onDone }: { onDone: () => void }) {
  return <Onboarding slides={BUSINESS_SLIDES} finalStep="start" onDone={onDone} />;
}
