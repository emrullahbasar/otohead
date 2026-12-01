import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, ScrollView, Pressable, Alert, Linking } from 'react-native';
import { BizJob, BizVehicle } from '../types';
import { deleteVehicle, getVehicle, listJobs } from '../repo';
import {
  displayDate, displayPhone, fmtNum, intlPhone, isWarrantyActive, phoneDigits, warrantyRemaining,
} from '../format';
import { PlateBadge } from '../../screens/ManintenanceScreen/components/PlateBadge';
import { Card, Pill, PrimaryButton, SecondaryButton, SectionTitle, TopBar, s, t } from '../ui';

interface Props {
  vehicleId: string;
  onBack: () => void;
  onNewJob: () => void;
  onOpenJob: (id: string) => void;
  onEdit: (v: BizVehicle) => void;
}

// "Bu araç daha önce gelmiş mi, ne yapılmıştı?" ekranı: müşteri, devam eden
// garantiler ve iş geçmişi.
export default function VehicleScreen({ vehicleId, onBack, onNewJob, onOpenJob, onEdit }: Props) {
  const [vehicle, setVehicle] = useState<BizVehicle | null>(null);
  const [jobs, setJobs] = useState<BizJob[]>([]);

  // Düzenleme / yeni iş ekranından dönüşte de güncel olsun.
  useFocusEffect(useCallback(() => {
    getVehicle(vehicleId).then(setVehicle);
    listJobs(vehicleId).then(setJobs);
  }, [vehicleId]));

  if (!vehicle) return <View style={s.screen}><TopBar title="Araç" onBack={onBack} /></View>;

  const active = jobs.filter(j => isWarrantyActive(j.warranty));
  const title = [vehicle.brand, vehicle.model].filter(Boolean).join(' ') || 'Araç';

  const confirmDelete = () => Alert.alert(
    'Aracı Sil',
    'Bu araç, tüm iş kayıtları ve fotoğraflarıyla birlikte silinecek. Bu işlem geri alınamaz.',
    [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: async () => { await deleteVehicle(vehicle.id); onBack(); } },
    ],
  );

  return (
    <View style={s.screen}>
      <TopBar title={title} onBack={onBack}
        right={<Pressable onPress={() => onEdit(vehicle)} hitSlop={10}><Text style={{ color: t.color.brand.primary, fontWeight: '600' }}>Düzenle</Text></Pressable>} />
      <ScrollView contentContainerStyle={s.content}>
        <Card>
          <PlateBadge plate={vehicle.plate} />
          {vehicle.customerName ? <Text style={[s.body, { fontWeight: '600', marginTop: 10 }]}>{vehicle.customerName}</Text> : null}
          <Text style={s.muted}>{displayPhone(vehicle.customerPhone)}</Text>
          <View style={[s.row, { gap: t.spacing.sm, marginTop: t.spacing.md }]}>
            <SmallAction label="Ara" onPress={() => Linking.openURL(`tel:0${phoneDigits(vehicle.customerPhone)}`)} />
            <SmallAction label="WhatsApp" onPress={() => Linking.openURL(`https://wa.me/${intlPhone(vehicle.customerPhone)}`)} />
          </View>
        </Card>

        {active.length > 0 && (
          <>
            <SectionTitle>Devam eden garantiler</SectionTitle>
            {active.map(j => (
              <Pressable key={j.id} onPress={() => onOpenJob(j.id)}>
                <Card style={{ borderColor: t.color.success.border, backgroundColor: t.color.success.bg }}>
                  <View style={[s.row, { justifyContent: 'space-between', gap: 8 }]}>
                    <Text style={[s.body, { fontWeight: '600', flex: 1 }]}>{j.warranty!.description}</Text>
                    <Pill text={warrantyRemaining(j.warranty!)} tone="success" />
                  </View>
                  <Text style={s.muted}>
                    {displayDate(j.date)} tarihli iş
                    {j.warranty!.endDate ? ` · bitiş ${displayDate(j.warranty!.endDate)}` : ''}
                    {j.warranty!.endKm ? ` · ${fmtNum(j.warranty!.endKm)} km'ye kadar` : ''}
                  </Text>
                </Card>
              </Pressable>
            ))}
          </>
        )}

        <SectionTitle>{`İş geçmişi (${jobs.length})`}</SectionTitle>
        {jobs.length === 0 && <Text style={s.empty}>Bu araç için henüz iş kaydı yok.</Text>}
        {jobs.map(j => (
          <Pressable key={j.id} onPress={() => onOpenJob(j.id)} style={({ pressed }) => [s.card, pressed && { opacity: 0.75 }]}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={[s.body, { fontWeight: '600' }]}>{displayDate(j.date)}{j.km ? `  ·  ${fmtNum(j.km)} km` : ''}</Text>
              {j.sentAt ? <Pill text="Gönderildi" tone="brand" /> : <Pill text="Gönderilmedi" tone="warning" />}
            </View>
            <Text style={s.muted} numberOfLines={2}>{j.operations.map(o => o.title).join(', ')}</Text>
          </Pressable>
        ))}

        <PrimaryButton title="+ Yeni İş Kaydı" onPress={onNewJob} />
        <SecondaryButton title="Aracı sil" tone="danger" onPress={confirmDelete} style={{ marginTop: t.spacing.md }} />
      </ScrollView>
    </View>
  );
}

function SmallAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [{
        flex: 1, height: 40, borderRadius: t.radius.md, borderWidth: 1, borderColor: t.color.border.default,
        alignItems: 'center', justifyContent: 'center',
      }, pressed && { opacity: 0.6 }]}
    >
      <Text style={{ fontWeight: '600', color: t.color.brand.primary }}>{label}</Text>
    </Pressable>
  );
}
