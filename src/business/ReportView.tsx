// Müşterinin göreceği servis raporu. Uygulamada önizleme olarak gösterilir;
// rapor web sayfası (otohead.com.tr/r/…) aynı bölümleri aynı sırayla gösterecek.
// Bölümler (kullanıcının seçtiği maddeler): işletme bilgisi, logo/ad, Ara +
// WhatsApp, işlemler + parçalar, fotoğraflar, ücret dökümü, usta notu, garanti
// (yalnızca başlatıldıysa), sonraki bakım kartı, "Aracıma Ekle", teşekkür.
import React, { useState } from 'react';
import { View, Text, Image, Pressable, Linking, StyleSheet } from 'react-native';
import { BizJob, BizVehicle, BusinessProfile, DEFAULT_THANK_YOU } from './types';
import {
  displayDateLong, displayDate, displayPhone, fmtNum, fmtTL, intlPhone, phoneDigits, warrantySummary,
} from './format';
import { CHECK_DISCLAIMER, WATCH_NOTE, reportIssues } from './checklist';
import { PlateBadge } from '../screens/ManintenanceScreen/components/PlateBadge';
import { t } from './ui';
import PhotoViewer from './PhotoViewer';

interface Props {
  biz: BusinessProfile;
  vehicle: BizVehicle;
  job: BizJob;
  // Uygulama içi önizleme (şimdilik yalnızca bilgi amaçlı; ileride web
  // sayfasıyla davranış farkı gerekirse kullanılır).
  preview?: boolean;
}

const PHOTO_GAP = 6;

export default function ReportView({ biz, vehicle, job, preview }: Props) {
  const [photoW, setPhotoW] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  // Eski kayıtlarda costMode yok → işçilik/parça olarak bölünmüş sayılır.
  const split = (job.costMode ?? 'split') === 'split';
  const total = split ? (job.laborCost ?? 0) + (job.partsCost ?? 0) : (job.totalCost ?? 0);
  // Ara: telefonun arama ekranı numara yazılı açılır (arama tuşuna kişi basar).
  // WhatsApp: işletmenin numarasıyla sohbet açılır. Önizlemede de çalışır.
  const act = (url: string) => () => { Linking.openURL(url).catch(() => {}); };

  return (
    <View style={r.paper}>
      {/* 1–2: İşletme başlığı */}
      <View style={r.header}>
        {biz.logoUri ? (
          <Image source={{ uri: biz.logoUri }} style={r.logo} resizeMode="contain" />
        ) : null}
        <Text style={r.bizName}>{biz.name}</Text>
        <Text style={r.bizInfo}>{biz.address}</Text>
        <Text style={r.bizInfo}>{displayPhone(biz.phone)}</Text>
        {/* 17: Ara / WhatsApp */}
        <View style={r.contactRow}>
          <ContactBtn label="Ara" onPress={act(`tel:0${phoneDigits(biz.phone)}`)} />
          <ContactBtn label="WhatsApp" onPress={act(`https://wa.me/${intlPhone(biz.phone)}`)} />
        </View>
      </View>

      <View style={r.body}>
        <Text style={r.docTitle}>Servis Raporu</Text>
        <View style={r.metaRow}>
          <PlateBadge plate={vehicle.plate} />
          <Text style={r.meta}>
            {[vehicle.brand, vehicle.model].filter(Boolean).join(' ')}
          </Text>
        </View>
        <Text style={r.meta}>
          {displayDateLong(job.date)}{job.km ? `  ·  ${fmtNum(job.km)} km` : ''}
        </Text>

        {/* 6–7: İşlemler ve parçalar */}
        <Text style={r.h}>Yapılan işlemler</Text>
        {job.operations.map((o, i) => (
          <View key={i} style={r.opRow}>
            <Text style={r.check}>✓</Text>
            <View style={{ flex: 1 }}>
              <Text style={r.opTitle}>{o.title}</Text>
              {o.part ? <Text style={r.opPart}>Parça: {o.part}</Text> : null}
            </View>
          </View>
        ))}

        {/* 9: Fotoğraflar */}
        {job.photos.length > 0 && (
          <>
            <Text style={r.h}>Fotoğraflar</Text>
            {/* Yüzdelik genişlik + aspectRatio Android'de görüntüyü çizdirmiyordu;
                kapsayıcı ölçülüp her fotoğrafa piksel genişlik verilir (2 sütun). */}
            <View style={r.photos} onLayout={e => setPhotoW(Math.floor((e.nativeEvent.layout.width - PHOTO_GAP) / 2))}>
              {photoW > 0 && job.photos.map((p, i) => (
                <Pressable
                  key={p}
                  onPress={() => setViewer(i)}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={`Fotoğraf ${i + 1}, büyütmek için dokunun`}
                  style={({ pressed }) => pressed && { opacity: 0.8 }}
                >
                  <Image
                    source={{ uri: p }}
                    style={[r.photo, { width: photoW, height: Math.round(photoW * 0.75) }]}
                    resizeMode="cover"
                  />
                </Pressable>
              ))}
            </View>
          </>
        )}

        {/* 11: Ücret dökümü (girildiyse) */}
        {total > 0 && (
          <>
            <Text style={r.h}>Ücret</Text>
            <View style={r.box}>
              {split && job.laborCost ? <Line k="İşçilik" v={fmtTL(job.laborCost)} /> : null}
              {split && job.partsCost ? <Line k="Parça" v={fmtTL(job.partsCost)} /> : null}
              {split ? <View style={r.divider} /> : null}
              <Line k="Toplam" v={fmtTL(total)} bold />
            </View>
          </>
        )}

        {/* 12: Usta notu */}
        {job.note ? (
          <>
            <Text style={r.h}>Usta notu</Text>
            <View style={[r.box, { backgroundColor: t.color.warning.bg, borderColor: t.color.warning.border }]}>
              <Text style={r.note}>{job.note}</Text>
            </View>
          </>
        ) : null}

        {/* 12b: Kontrol sonuçları — yalnızca acil / takip maddeler */}
        {reportIssues(job.inspection).length > 0 ? (
          <>
            <Text style={r.h}>Kontrol sonuçları</Text>
            <View style={r.box}>
              {reportIssues(job.inspection).map((i, idx) => (
                <View key={i.label} style={[r.checkRow, idx > 0 && r.checkRowBorder]}>
                  <View style={[r.checkTag, i.status === 'urgent' ? r.checkUrgent : r.checkWatch]}>
                    <Text style={[r.checkTagText, { color: i.status === 'urgent' ? '#A3310A' : '#8A5A12' }]}>
                      {i.status === 'urgent' ? 'Acil' : 'Takip'}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={r.checkLabel}>{i.label}</Text>
                    {i.note ? <Text style={r.checkNote}>{i.note}</Text> : null}
                    {i.status === 'watch' ? <Text style={r.checkDue}>{WATCH_NOTE}</Text> : null}
                  </View>
                </View>
              ))}
              <Text style={r.checkDisclaimer}>{CHECK_DISCLAIMER}</Text>
            </View>
          </>
        ) : null}

        {/* 13: Garanti — yalnızca işletme başlattıysa */}
        {job.warranty ? (
          <View style={[r.box, r.warranty]}>
            <Text style={r.warrantyTitle}>Garanti Belgesi</Text>
            <Text style={r.warrantyDesc}>{job.warranty.description}</Text>
            <Line k="Süre" v={warrantySummary(job.warranty)} />
            <Line k="Başlangıç" v={displayDate(job.date)} />
            {job.warranty.endDate ? <Line k="Bitiş tarihi" v={displayDate(job.warranty.endDate)} bold /> : null}
            {job.warranty.endKm ? <Line k="Kilometre sınırı" v={`${fmtNum(job.warranty.endKm)} km`} bold /> : null}
          </View>
        ) : null}

        {/* 16: Sanal bakım kartı */}
        {job.nextService && (job.nextService.date || job.nextService.km) ? (
          <View style={[r.box, r.nextCard]}>
            <Text style={r.nextTitle}>Sonraki bakım</Text>
            <Text style={r.nextValue}>
              {[job.nextService.date && displayDateLong(job.nextService.date), job.nextService.km && `${fmtNum(job.nextService.km)} km`]
                .filter(Boolean).join('  veya  ')}
            </Text>
            <Text style={r.nextHint}>Hangisi önce gelirse.</Text>
          </View>
        ) : null}

        {/* 18: OtoHead'e ekle */}
        <View style={r.cta}>
          <Text style={r.ctaTitle}>Bu kaydı kaybetmeyin</Text>
          <Text style={r.ctaText}>
            Servis kaydınızı{job.warranty ? ' ve garantinizi' : ''} OtoHead'e ekleyin; bakım zamanı gelince size hatırlatalım.
          </Text>
          <View style={r.ctaBtn}>
            <Text style={r.ctaBtnText}>Aracıma Ekle</Text>
          </View>
        </View>

        {/* 22: Teşekkür */}
        <Text style={r.thanks}>{biz.thankYou || DEFAULT_THANK_YOU}</Text>
        <Text style={r.footer}>{biz.name}</Text>
      </View>

      <PhotoViewer photos={job.photos} index={viewer} onClose={() => setViewer(null)} />
    </View>
  );
}

function ContactBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [r.contactBtn, pressed && { opacity: 0.7 }]}>
      <Text style={r.contactText}>{label}</Text>
    </Pressable>
  );
}

function Line({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={r.line}>
      <Text style={[r.lineK, bold && { fontWeight: '700', color: t.color.text.primary }]}>{k}</Text>
      <Text style={[r.lineV, bold && { fontWeight: '700' }]}>{v}</Text>
    </View>
  );
}

const r = StyleSheet.create({
  // overflow:'hidden' kullanılmaz: Android'de yuvarlatılmış + kırpılan kapsayıcı içindeki
  // fotoğraflar çizilmiyordu. Köşeler başlığın kendi üst yarıçapıyla verilir.
  paper: { backgroundColor: '#fff', borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.color.border.default },
  header: { backgroundColor: t.color.brand.primary, padding: t.spacing.lg, alignItems: 'center', borderTopLeftRadius: t.radius.lg - 1, borderTopRightRadius: t.radius.lg - 1 },
  logo: { width: 72, height: 72, borderRadius: 14, backgroundColor: '#fff', marginBottom: t.spacing.sm },
  bizName: { fontSize: 20, fontWeight: '700', color: '#fff', textAlign: 'center' },
  bizInfo: { fontSize: 13, color: 'rgba(255,255,255,0.85)', textAlign: 'center', marginTop: 2 },
  contactRow: { flexDirection: 'row', gap: t.spacing.sm, marginTop: t.spacing.md, alignSelf: 'stretch' },
  contactBtn: { flex: 1, height: 40, borderRadius: t.radius.md, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  contactText: { color: '#fff', fontWeight: '700' },
  body: { padding: t.spacing.lg },
  docTitle: { ...t.typography.h1, color: t.color.text.primary, marginBottom: t.spacing.sm },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  meta: { ...t.typography.bodySm, color: t.color.text.secondary, marginTop: 4 },
  h: { ...t.typography.overline, color: t.color.text.muted, marginTop: t.spacing.lg, marginBottom: t.spacing.sm },
  opRow: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  check: { color: t.color.success.default, fontWeight: '700', fontSize: 15, marginTop: 1 },
  opTitle: { ...t.typography.body, color: t.color.text.primary, fontWeight: '600' },
  opPart: { ...t.typography.bodySm, color: t.color.text.secondary },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: PHOTO_GAP },
  photo: { borderRadius: t.radius.md, backgroundColor: t.color.bg.muted },
  box: { borderWidth: 1, borderColor: t.color.border.default, borderRadius: t.radius.md, padding: t.spacing.md },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  lineK: { ...t.typography.bodySm, color: t.color.text.secondary },
  lineV: { ...t.typography.bodySm, color: t.color.text.primary },
  divider: { height: 1, backgroundColor: t.color.border.divider, marginVertical: 4 },
  note: { ...t.typography.bodySm, color: t.color.text.primary },
  checkRow: { flexDirection: 'row', gap: 10, paddingVertical: 10, alignItems: 'flex-start' },
  checkRowBorder: { borderTopWidth: 1, borderTopColor: t.color.border.divider },
  checkTag: { borderRadius: 7, paddingHorizontal: 7, paddingVertical: 3, minWidth: 46, alignItems: 'center' },
  checkUrgent: { backgroundColor: '#FDE8E6' },
  checkWatch: { backgroundColor: '#FBF1DF' },
  checkTagText: { fontSize: 12, fontWeight: '800' },
  checkLabel: { fontSize: 15, fontWeight: '700', color: t.color.text.primary },
  checkNote: { fontSize: 13.5, color: t.color.text.secondary, marginTop: 2 },
  checkDue: { fontSize: 13, color: '#8A5A12', marginTop: 3, fontWeight: '600' },
  checkDisclaimer: { fontSize: 12, color: t.color.text.muted, fontStyle: 'italic', marginTop: 8 },
  warranty: { marginTop: t.spacing.lg, borderColor: t.color.success.border, backgroundColor: t.color.success.bg, borderWidth: 1.5 },
  warrantyTitle: { fontSize: 16, fontWeight: '700', color: t.color.success.default },
  warrantyDesc: { ...t.typography.body, fontWeight: '600', color: t.color.text.primary, marginVertical: 6 },
  nextCard: { marginTop: t.spacing.md, backgroundColor: t.color.brand.pale, borderColor: t.color.brand.light, alignItems: 'center' },
  nextTitle: { ...t.typography.overline, color: t.color.brand.primary },
  nextValue: { fontSize: 17, fontWeight: '700', color: t.color.brand.primary, marginTop: 4, textAlign: 'center' },
  nextHint: { ...t.typography.caption, color: t.color.text.muted, marginTop: 2 },
  cta: { marginTop: t.spacing.lg, padding: t.spacing.base, borderRadius: t.radius.lg, backgroundColor: t.color.bg.muted, alignItems: 'center' },
  ctaTitle: { fontSize: 16, fontWeight: '700', color: t.color.text.primary },
  ctaText: { ...t.typography.bodySm, color: t.color.text.secondary, textAlign: 'center', marginTop: 4 },
  ctaBtn: { marginTop: t.spacing.md, backgroundColor: t.color.brand.primary, borderRadius: t.radius.md, paddingHorizontal: 24, height: 44, justifyContent: 'center' },
  ctaBtnText: { color: '#fff', fontWeight: '700' },
  // Teşekkür mesajı raporun kapanışı — belirgin olsun diye kalın ve koyu.
  thanks: { fontSize: 17, lineHeight: 25, fontWeight: '700', fontStyle: 'italic', color: t.color.brand.primary, textAlign: 'center', marginTop: t.spacing.lg },
  footer: { ...t.typography.bodySm, fontWeight: '600', color: t.color.text.secondary, textAlign: 'center', marginTop: 6 },
});
