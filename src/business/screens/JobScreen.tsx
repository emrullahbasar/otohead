import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, ScrollView, Alert, Linking, Platform, Pressable, Image, Modal } from 'react-native';
import { BizJob, BizVehicle, BusinessProfile } from '../types';
import { deleteJob, getJob, getVehicle, markJobSent } from '../repo';
import {
  customerMessage, intlPhone, phoneDigits, displayDate, displayPhone, fmtNum, fmtTL,
  warrantyRemaining, warrantySummary, isWarrantyActive,
} from '../format';
import { formatPlate } from '../../utils/plate';
import { PlateBadge } from '../../screens/ManintenanceScreen/components/PlateBadge';
import ReportView from '../ReportView';
import PhotoViewer from '../PhotoViewer';
import { Card, Pill, PrimaryButton, SecondaryButton, SectionTitle, TopBar, s, t } from '../ui';

interface Props {
  jobId: string;
  profile: BusinessProfile;
  onBack: () => void;
  onEdit: (job: BizJob, vehicle: BizVehicle) => void;
  onDeleted: () => void;
}

// İş Kaydı — ustanın ekranı: gönderim durumu, "Müşteriye İlet" ve işin özeti.
// Müşterinin göreceği rapor bu ekrana karışmaz; ayrı, tam ekran bir
// önizlemede açılır. Gönderim işletmenin KENDİ WhatsApp'ından (hazır mesaj +
// rapor linki) yapılır; WhatsApp yoksa SMS. Uygulama mesajı kendisi göndermez.
export default function JobScreen({ jobId, profile, onBack, onEdit, onDeleted }: Props) {
  const [job, setJob] = useState<BizJob | null>(null);
  const [vehicle, setVehicle] = useState<BizVehicle | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [viewer, setViewer] = useState<number | null>(null);

  useFocusEffect(useCallback(() => {
    getJob(jobId).then(j => {
      setJob(j);
      if (j) getVehicle(j.vehicleId).then(setVehicle);
    });
  }, [jobId]));

  if (!job || !vehicle) return <View style={s.screen}><TopBar title="İş Kaydı" onBack={onBack} /></View>;

  const message = customerMessage(profile, vehicle, job);

  const afterSend = async () => setJob(await markJobSent(job));

  const sendWhatsApp = async () => {
    const url = `https://wa.me/${intlPhone(vehicle.customerPhone)}?text=${encodeURIComponent(message)}`;
    try {
      await Linking.openURL(url);
      await afterSend();
    } catch {
      Alert.alert('WhatsApp açılamadı', 'Raporu SMS ile göndermeyi deneyin.');
    }
  };

  const sendSms = async () => {
    const sep = Platform.OS === 'ios' ? '&' : '?';
    try {
      await Linking.openURL(`sms:0${phoneDigits(vehicle.customerPhone)}${sep}body=${encodeURIComponent(message)}`);
      await afterSend();
    } catch {
      Alert.alert('SMS açılamadı', 'Mesaj uygulaması açılamadı.');
    }
  };

  const confirmDelete = () => Alert.alert(
    'İş Kaydını Sil',
    'Bu iş kaydı ve fotoğrafları silinecek. Müşteriye gönderilmiş rapor linki de çalışmaz hale gelir.',
    [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: async () => { await deleteJob(job); onDeleted(); } },
    ],
  );

  const sentText = job.sentAt
    ? `Rapor gönderildi · ${new Date(job.sentAt).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
    : 'Rapor henüz müşteriye gönderilmedi';

  const split = (job.costMode ?? 'split') === 'split';
  const total = split ? (job.laborCost ?? 0) + (job.partsCost ?? 0) : (job.totalCost ?? 0);

  return (
    <View style={s.screen}>
      <TopBar title="İş Kaydı" subtitle={`${formatPlate(vehicle.plate)} · ${displayDate(job.date)}`} onBack={onBack} />
      <ScrollView contentContainerStyle={s.content}>
        {/* ── Gönderim ── */}
        <Card style={{ backgroundColor: job.sentAt ? t.color.success.bg : t.color.warning.bg, borderColor: job.sentAt ? t.color.success.border : t.color.warning.border }}>
          <Text style={[s.body, { fontWeight: '600', color: job.sentAt ? t.color.success.default : t.color.warning.default }]}>{sentText}</Text>
          <Text style={[s.muted, { marginTop: 2 }]}>
            {displayPhone(vehicle.customerPhone)}{vehicle.customerName ? ` · ${vehicle.customerName}` : ''}
          </Text>
        </Card>
        <PrimaryButton title={job.sentAt ? 'Tekrar Gönder (WhatsApp)' : 'Müşteriye İlet (WhatsApp)'} onPress={sendWhatsApp} />
        <SecondaryButton title="SMS ile gönder" tone="brand" onPress={sendSms} />
        <Pressable
          onPress={() => setShowPreview(true)}
          accessibilityRole="button"
          style={({ pressed }) => [{
            height: 48, borderRadius: t.radius.lg, borderWidth: 1, borderColor: t.color.brand.primary,
            alignItems: 'center', justifyContent: 'center', marginBottom: t.spacing.sm,
          }, pressed && { opacity: 0.7 }]}
        >
          <Text style={[t.typography.button, { color: t.color.brand.primary }]}>Müşterinin göreceği raporu gör</Text>
        </Pressable>

        {/* ── İşin özeti (ustanın görünümü) ── */}
        <SectionTitle>Araç ve müşteri</SectionTitle>
        <Card>
          <View style={[s.row, { gap: 10, marginBottom: 4 }]}>
            <PlateBadge plate={vehicle.plate} />
            <Text style={s.body}>{[vehicle.brand, vehicle.model].filter(Boolean).join(' ')}</Text>
          </View>
          <InfoLine k="Müşteri" v={vehicle.customerName || '—'} />
          <InfoLine k="Telefon" v={displayPhone(vehicle.customerPhone)} />
          <InfoLine k="Tarih" v={displayDate(job.date)} />
          {job.km ? <InfoLine k="Kilometre" v={`${fmtNum(job.km)} km`} /> : null}
        </Card>

        <SectionTitle>Yapılan işlemler</SectionTitle>
        <Card>
          {job.operations.map((o, i) => (
            <View key={i} style={[{ paddingVertical: 6 }, i > 0 && { borderTopWidth: 1, borderTopColor: t.color.border.divider }]}>
              <Text style={[s.body, { fontWeight: '600' }]}>{o.title}</Text>
              {o.part ? <Text style={s.muted}>Parça: {o.part}</Text> : null}
            </View>
          ))}
        </Card>

        {job.photos.length > 0 && (
          <>
            <SectionTitle>{`Fotoğraflar (${job.photos.length})`}</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: t.spacing.md }}>
              {job.photos.map((p, i) => (
                <Pressable key={p} onPress={() => setViewer(i)} accessibilityRole="imagebutton" accessibilityLabel={`Fotoğraf ${i + 1}, büyütmek için dokunun`}>
                  <Image source={{ uri: p }} style={{ width: 96, height: 96, borderRadius: t.radius.md, backgroundColor: t.color.bg.muted }} />
                </Pressable>
              ))}
            </View>
          </>
        )}

        {total > 0 && (
          <>
            <SectionTitle>Ücret</SectionTitle>
            <Card>
              {split && job.laborCost ? <InfoLine k="İşçilik" v={fmtTL(job.laborCost)} /> : null}
              {split && job.partsCost ? <InfoLine k="Parça" v={fmtTL(job.partsCost)} /> : null}
              <InfoLine k="Toplam" v={fmtTL(total)} bold />
            </Card>
          </>
        )}

        {job.note ? (
          <>
            <SectionTitle>Usta notu</SectionTitle>
            <Card><Text style={s.body}>{job.note}</Text></Card>
          </>
        ) : null}

        {job.inspection && job.inspection.length > 0 ? (
          <>
            <SectionTitle>Kontrol listesi</SectionTitle>
            <Card>
              {(['urgent', 'watch'] as const).map(st => job.inspection!.filter(i => i.status === st).map(i => (
                <View key={i.label} style={{ flexDirection: 'row', gap: 8, marginBottom: 8, alignItems: 'flex-start' }}>
                  <Pill text={st === 'urgent' ? 'Acil' : 'Takip'} tone={st === 'urgent' ? 'danger' : 'warning'} />
                  <View style={{ flex: 1 }}>
                    <Text style={[s.body, { fontWeight: '600' }]}>{i.label}</Text>
                    {i.note ? <Text style={s.muted}>{i.note}</Text> : null}
                    {st === 'watch' ? <Text style={[s.muted, { color: '#8A5A12' }]}>Sonraki bakımda bakılacak</Text> : null}
                  </View>
                </View>
              )))}
              {job.inspection.some(i => i.status === 'ok') ? (
                <Text style={[s.muted, { marginTop: 4 }]}>
                  İyi (raporda görünmez): {job.inspection.filter(i => i.status === 'ok').map(i => i.label).join(', ')}
                </Text>
              ) : null}
            </Card>
          </>
        ) : null}

        {job.warranty ? (
          <>
            <SectionTitle>Garanti</SectionTitle>
            <Card style={{ borderColor: t.color.success.border, backgroundColor: t.color.success.bg }}>
              <View style={[s.row, { justifyContent: 'space-between', gap: 8, marginBottom: 4 }]}>
                <Text style={[s.body, { fontWeight: '600', flex: 1 }]}>{job.warranty.description}</Text>
                <Pill text={warrantyRemaining(job.warranty)} tone={isWarrantyActive(job.warranty) ? 'success' : 'muted'} />
              </View>
              <InfoLine k="Süre" v={warrantySummary(job.warranty)} />
              {job.warranty.endDate ? <InfoLine k="Bitiş tarihi" v={displayDate(job.warranty.endDate)} /> : null}
              {job.warranty.endKm ? <InfoLine k="Kilometre sınırı" v={`${fmtNum(job.warranty.endKm)} km`} /> : null}
            </Card>
          </>
        ) : null}

        {job.nextService && (job.nextService.date || job.nextService.km) ? (
          <>
            <SectionTitle>Sonraki bakım</SectionTitle>
            <Card>
              {job.nextService.date ? <InfoLine k="Tarih" v={displayDate(job.nextService.date)} /> : null}
              {job.nextService.km ? <InfoLine k="Kilometre" v={`${fmtNum(job.nextService.km)} km`} /> : null}
            </Card>
          </>
        ) : null}

        <SecondaryButton title="İşi düzenle" tone="brand" onPress={() => onEdit(job, vehicle)} style={{ marginTop: t.spacing.sm }} />
        <SecondaryButton title="İş kaydını sil" tone="danger" onPress={confirmDelete} />
      </ScrollView>

      <PhotoViewer photos={job.photos} index={viewer} onClose={() => setViewer(null)} />

      {/* Müşterinin göreceği rapor — ustanın ekranından ayrı, tam ekran önizleme. */}
      <Modal visible={showPreview} animationType="slide" statusBarTranslucent onRequestClose={() => setShowPreview(false)}>
        <View style={s.screen}>
          <TopBar title="Rapor Önizleme" subtitle="Müşterinizin göreceği rapor" onBack={() => setShowPreview(false)} />
          <ScrollView contentContainerStyle={s.content}>
            <View style={{ backgroundColor: t.color.info.bg, borderColor: t.color.info.border, borderWidth: 1, borderRadius: t.radius.md, padding: t.spacing.md, marginBottom: t.spacing.md }}>
              <Text style={[s.muted, { color: t.color.info.default }]}>
                Müşteriniz WhatsApp'taki linke dokunduğunda bu raporu görür.
              </Text>
            </View>
            <ReportView biz={profile} vehicle={vehicle} job={job} preview />
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function InfoLine({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, gap: 12 }}>
      <Text style={s.muted}>{k}</Text>
      <Text style={[s.body, { flexShrink: 1, textAlign: 'right' }, bold && { fontWeight: '700' }]}>{v}</Text>
    </View>
  );
}
