// "Bugün" — ustanın uygulamayı açınca ilk gördüğü pano: günün özeti ve tek
// dokunuşla araç kabul (lacivert kapsül), bitmek üzere olan garantiler,
// sayılar, gönderilmeyi bekleyen raporlar ve bugünkü işler. Gösterilen her
// değer yerel kayıtlardan sayılır; tahmin yoktur.
import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, Pressable, Image, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BusinessProfile } from '../types';
import { listAllJobs, JobWithVehicle, getStats } from '../repo';
import { daysBetween, displayDate, todayIso, warrantyRemaining, isWarrantyActive } from '../format';
import { PlateBadge } from '../../screens/ManintenanceScreen/components/PlateBadge';
import { t } from '../ui';
import { ScanIcon, ChevronRightIcon } from '../../components/icons';

const NAVY = '#0B2550';
const CREAM = '#F4F1E8';
const INK = '#0D1520';
const MUTED = '#5E6878';
const DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const WARRANTY_SOON_DAYS = 30;
const UNSENT_LOOKBACK_DAYS = 14;

interface Props {
  profile: BusinessProfile;
  onIntake: () => void;
  onOpenJob: (id: string) => void;
  locked?: boolean;          // abonelik yok: salt okunur
  onSubscribe?: () => void;
  unverifiedEmail?: string;  // doğrulanmamış e-posta (varsa hatırlatma)
  onResendVerification?: () => void;
  onCheckVerified?: () => void;
}

export default function TodayScreen({ profile, onIntake, onOpenJob, locked, onSubscribe, unverifiedEmail, onResendVerification, onCheckVerified }: Props) {
  const insets = useSafeAreaInsets();
  const [jobs, setJobs] = useState<JobWithVehicle[]>([]);
  const [stats, setStats] = useState({ vehicles: 0, jobsThisMonth: 0, activeWarranties: 0 });
  const [showExpiring, setShowExpiring] = useState(true);

  useFocusEffect(useCallback(() => {
    listAllJobs().then(setJobs).catch(() => {});
    getStats().then(setStats).catch(() => {});
  }, []));

  const today = todayIso();
  const now = new Date();

  const unsent = jobs.filter(j => !j.job.sentAt && daysBetween(j.job.date, today) <= UNSENT_LOOKBACK_DAYS);
  const todays = jobs.filter(j => j.job.date === today);
  const todaysSent = todays.filter(j => j.job.sentAt).length;
  const expiring = jobs
    .filter(j => j.job.warranty?.endDate && isWarrantyActive(j.job.warranty)
      && daysBetween(today, j.job.warranty.endDate) <= WARRANTY_SOON_DAYS)
    .sort((a, b) => a.job.warranty!.endDate!.localeCompare(b.job.warranty!.endDate!));

  // Kapsül başlığı: bugün yapılan iş sayısı + bekleyen rapor durumu.
  const headline = todays.length === 0
    ? 'Bugün henüz iş kaydı yok'
    : `Bugün ${todays.length} iş kaydı`;
  const subline = unsent.length > 0
    ? `${unsent.length} rapor müşteriye gönderilmeyi bekliyor`
    : todays.length > 0 ? 'Tüm raporlar gönderildi' : 'Gelen aracı kabul ederek başlayın';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.color.bg.base }}
      contentContainerStyle={{ paddingTop: insets.top + 14, paddingHorizontal: 18, paddingBottom: 20 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Başlık */}
      <View style={st.header}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={st.eyebrow} numberOfLines={1}>
            {profile.name} · {now.getDate()} {MONTHS[now.getMonth()]} {DAYS[now.getDay()]}
          </Text>
          <Text style={st.title} accessibilityRole="header">Bugün</Text>
        </View>
        <Image
          source={profile.logoUri ? { uri: profile.logoUri } : require('../../../assets/icon.png')}
          style={st.logo}
        />
      </View>

      {unverifiedEmail ? (
        <View style={st.verify}>
          <Text style={st.verifyTitle}>E-postanızı doğrulayın</Text>
          <Text style={st.verifyText}>{unverifiedEmail} adresine bir doğrulama bağlantısı gönderdik. Şifrenizi unutursanız sıfırlama bağlantısı bu adrese gelir.</Text>
          <View style={{ flexDirection: 'row', gap: 18, marginTop: 8 }}>
            <Pressable onPress={onResendVerification} hitSlop={8} style={{ minHeight: 36, justifyContent: 'center' }}><Text style={st.verifyLink}>Tekrar gönder</Text></Pressable>
            <Pressable onPress={onCheckVerified} hitSlop={8} style={{ minHeight: 36, justifyContent: 'center' }}><Text style={st.verifyLink}>Doğruladım</Text></Pressable>
          </View>
        </View>
      ) : null}

      {locked && (
        <Pressable onPress={onSubscribe} style={({ pressed }) => [st.lock, pressed && { opacity: 0.85 }]} accessibilityRole="button">
          <View style={{ flex: 1 }}>
            <Text style={st.lockTitle}>Aboneliğiniz etkin değil</Text>
            <Text style={st.lockText}>Kayıtlarınızı ve raporlarınızı görebilirsiniz. Yeni araç kabulü ve iş kaydı için abone olun.</Text>
          </View>
          <Text style={st.lockBtn}>Abone ol</Text>
        </Pressable>
      )}

      {/* Canlı kapsül */}
      <View style={st.hero}>
        <View style={st.heroTop}>
          <View style={[st.dot, { backgroundColor: unsent.length > 0 ? '#F0A23B' : '#3DD68C' }]} />
          <Text style={st.heroEyebrow}>ATÖLYE BUGÜN</Text>
          {todays.length > 0 && <Text style={st.heroRight}>{todaysSent}/{todays.length} rapor gönderildi</Text>}
        </View>
        <Text style={st.heroBig}>{headline}</Text>
        <Text style={st.heroSub}>{subline}</Text>
        <Pressable
          onPress={onIntake}
          accessibilityRole="button"
          accessibilityLabel="Yeni araç kabul, plakayı okut"
          style={({ pressed }) => [st.heroBtn, pressed && { opacity: 0.85 }]}
        >
          <ScanIcon color={NAVY} size={22} />
          <Text style={st.heroBtnText}>Yeni araç kabul</Text>
        </Pressable>
      </View>
      {expiring.length > 0 && (
        <Pressable style={({ pressed }) => [st.peek, pressed && { opacity: 0.8 }]} onPress={() => setShowExpiring(v => !v)}>
          <Text style={st.peekText}>Garantisi {WARRANTY_SOON_DAYS} gün içinde bitecek</Text>
          <Text style={st.peekStrong}>{expiring.length} araç</Text>
        </Pressable>
      )}

      {/* Sayılar */}
      <View style={st.stats}>
        <Stat value={stats.vehicles} label="kayıtlı araç" />
        <View style={st.statDiv} />
        <Stat value={stats.jobsThisMonth} label="bu ay iş" />
        <View style={st.statDiv} />
        <Stat value={stats.activeWarranties} label="aktif garanti" />
      </View>

      {/* Biten garantiler (şeride dokununca ya da liste kısa ise açık) */}
      {expiring.length > 0 && showExpiring && (
        <Section title={`Garantisi ${WARRANTY_SOON_DAYS} gün içinde bitecekler`}>
          {expiring.map((j, i) => (
            <JobRow key={j.job.id} item={j} first={i === 0} onPress={() => onOpenJob(j.job.id)}
              subtitle={`${j.job.warranty!.description} · bitiş ${displayDate(j.job.warranty!.endDate)}`}
              tag={{ text: warrantyRemaining(j.job.warranty!), tone: 'warn' }} />
          ))}
        </Section>
      )}

      {unsent.length > 0 && (
        <Section title="Bekleyen raporlar" count={unsent.length}>
          {unsent.slice(0, 5).map((j, i) => (
            <JobRow key={j.job.id} item={j} first={i === 0} onPress={() => onOpenJob(j.job.id)} tag={{ text: 'Gönderilmedi', tone: 'warn' }} />
          ))}
        </Section>
      )}

      {todays.length > 0 && (
        <Section title="Bugünkü işler" count={todays.length}>
          {todays.map((j, i) => (
            <JobRow key={j.job.id} item={j} first={i === 0} onPress={() => onOpenJob(j.job.id)}
              tag={j.job.sentAt ? { text: 'Gönderildi', tone: 'ok' } : undefined} />
          ))}
        </Section>
      )}

      {!unsent.length && !todays.length && !expiring.length && (
        <View style={st.empty}>
          <Text style={st.emptyTitle}>Bekleyen bir iş yok</Text>
          <Text style={st.emptyText}>
            Gelen aracı kabul edin; gönderilmemiş raporlar ve bitmek üzere olan garantiler burada görünür.
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: React.ReactNode }) {
  return (
    <>
      <View style={st.sectionRow}>
        <Text style={st.sectionTitle}>{title}</Text>
        {count !== undefined && <View style={st.badge}><Text style={st.badgeText}>{count}</Text></View>}
      </View>
      <View style={st.list}>{children}</View>
    </>
  );
}

function JobRow({ item, onPress, tag, subtitle, first }: {
  item: JobWithVehicle; onPress: () => void; subtitle?: string; first?: boolean;
  tag?: { text: string; tone: 'warn' | 'ok' };
}) {
  const { job, vehicle } = item;
  const car = [vehicle.brand, vehicle.model].filter(Boolean).join(' ');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [st.row, !first && st.rowBorder, pressed && { backgroundColor: '#F3F5F9' }]}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <PlateBadge plate={vehicle.plate} />
          <Text style={st.rowName} numberOfLines={1}>{vehicle.customerName || car}</Text>
        </View>
        <Text style={st.rowSub} numberOfLines={1}>
          {subtitle ?? `${job.operations.map(o => o.title).join(', ')} · ${displayDate(job.date)}`}
        </Text>
      </View>
      {tag && (
        <View style={[st.tag, tag.tone === 'warn' ? st.tagWarn : st.tagOk]}>
          <Text style={[st.tagText, { color: tag.tone === 'warn' ? '#8A5A12' : '#12673A' }]}>{tag.text}</Text>
        </View>
      )}
      <ChevronRightIcon />
    </Pressable>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={st.statValue}>{value.toLocaleString('tr-TR')}</Text>
      <Text style={st.statLabel}>{label}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  verify: { backgroundColor: '#EEF3FB', borderRadius: 18, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#D4E0F2' },
  verifyTitle: { fontSize: 15, fontWeight: '800', color: '#0B2550' },
  verifyText: { fontSize: 13, lineHeight: 18, color: '#3B4658', marginTop: 2 },
  verifyLink: { fontSize: 14, fontWeight: '800', color: '#0B2550', textDecorationLine: 'underline' },
  lock: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FBF1DF', borderRadius: 18, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: '#EED7AE' },
  lockTitle: { fontSize: 15, fontWeight: '800', color: '#6B4A12' },
  lockText: { fontSize: 13, lineHeight: 18, color: '#6B4A12', marginTop: 2 },
  lockBtn: { fontSize: 14.5, fontWeight: '800', color: '#0B2550' },
  eyebrow: { fontSize: 14, color: MUTED, fontWeight: '500', marginBottom: 2 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '800', color: INK, letterSpacing: -0.8 },
  logo: { width: 46, height: 46, borderRadius: 12 },

  hero: {
    backgroundColor: NAVY, borderRadius: 28, padding: 18, zIndex: 2,
    shadowColor: '#0A1E40', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.25, shadowRadius: 22, elevation: 10,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  heroEyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4, color: 'rgba(244,241,232,0.85)' },
  heroRight: { marginLeft: 'auto', fontSize: 13, color: 'rgba(244,241,232,0.7)' },
  heroBig: { fontSize: 25, lineHeight: 30, fontWeight: '800', color: CREAM, letterSpacing: -0.5 },
  heroSub: { fontSize: 14.5, color: 'rgba(244,241,232,0.78)', marginTop: 4 },
  heroBtn: {
    marginTop: 16, minHeight: 52, borderRadius: 26, backgroundColor: CREAM,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  heroBtnText: { fontSize: 16.5, fontWeight: '700', color: NAVY },
  peek: {
    marginHorizontal: 14, marginTop: -16, paddingTop: 24, paddingBottom: 12, paddingHorizontal: 16, zIndex: 1,
    backgroundColor: '#F7ECD8', borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  peekText: { fontSize: 14, color: '#6B4A12', flex: 1, paddingRight: 8 },
  peekStrong: { fontSize: 14, fontWeight: '800', color: '#8A5A12' },

  stats: {
    flexDirection: 'row', marginTop: 22, paddingVertical: 14,
    borderTopWidth: 1, borderBottomWidth: 1, borderColor: '#E3E7EE',
  },
  statDiv: { width: 1, backgroundColor: '#E3E7EE', marginHorizontal: 14 },
  statValue: { fontSize: 28, fontWeight: '800', color: INK, letterSpacing: -0.6 },
  statLabel: { fontSize: 13.5, color: MUTED, marginTop: 1 },

  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 26, marginBottom: 10 },
  sectionTitle: { fontSize: 21, fontWeight: '800', color: INK, letterSpacing: -0.5 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, backgroundColor: '#B4741A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  list: { backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: 1, borderColor: '#E6EAF0', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 14, minHeight: 68 },
  rowBorder: { borderTopWidth: 1, borderTopColor: '#EDF0F4' },
  rowName: { fontSize: 15.5, fontWeight: '700', color: INK, flexShrink: 1 },
  rowSub: { fontSize: 13.5, color: MUTED, marginTop: 6 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  tagWarn: { backgroundColor: '#FBF1DF' },
  tagOk: { backgroundColor: '#E5F4EA' },
  tagText: { fontSize: 12, fontWeight: '700' },

  empty: { marginTop: 24, backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: 1, borderColor: '#E6EAF0', padding: 22, alignItems: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: INK },
  emptyText: { fontSize: 14, color: MUTED, textAlign: 'center', marginTop: 4, lineHeight: 20 },
});
