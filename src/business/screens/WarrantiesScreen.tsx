// "Garantiler" — işletmenin verdiği tüm garantiler: devam edenler (en yakın
// bitiş üstte) ve süresi dolanlar.
import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { listAllJobs, JobWithVehicle } from '../repo';
import { daysBetween, displayDate, fmtNum, isWarrantyActive, todayIso, warrantyRemaining } from '../format';
import { PlateBadge } from '../../screens/ManintenanceScreen/components/PlateBadge';
import { Pill, Segmented, s, t } from '../ui';
import { ChevronRight } from '../Icons';

export default function WarrantiesScreen({ header, onOpenJob }: { header: React.ReactNode; onOpenJob: (id: string) => void }) {
  const [all, setAll] = useState<JobWithVehicle[]>([]);
  const [tab, setTab] = useState<'active' | 'expired'>('active');

  useFocusEffect(useCallback(() => {
    listAllJobs().then(list => setAll(list.filter(j => j.job.warranty))).catch(() => {});
  }, []));

  const today = todayIso();
  const { active, expired } = useMemo(() => {
    const a = all.filter(j => isWarrantyActive(j.job.warranty, today))
      .sort((x, y) => (x.job.warranty!.endDate ?? '9999').localeCompare(y.job.warranty!.endDate ?? '9999'));
    const e = all.filter(j => !isWarrantyActive(j.job.warranty, today))
      .sort((x, y) => (y.job.warranty!.endDate ?? '').localeCompare(x.job.warranty!.endDate ?? ''));
    return { active: a, expired: e };
  }, [all, today]);

  const list = tab === 'active' ? active : expired;

  return (
    <View style={s.screen}>
      {header}
      <View style={{ paddingHorizontal: t.spacing.base, paddingTop: t.spacing.md }}>
        <Segmented value={tab} onChange={setTab}
          options={[{ value: 'active', label: `Devam eden (${active.length})` }, { value: 'expired', label: `Süresi dolan (${expired.length})` }]} />
      </View>
      <ScrollView contentContainerStyle={s.content}>
        {list.length === 0 && (
          <Text style={s.empty}>
            {tab === 'active'
              ? 'Devam eden garanti yok. İş kaydında "Garanti başlat" seçtiğiniz işler burada listelenir.'
              : 'Süresi dolan garanti yok.'}
          </Text>
        )}
        {list.map(({ job, vehicle }) => {
          const w = job.warranty!;
          const soon = !!w.endDate && daysBetween(today, w.endDate) <= 30;
          return (
            <Pressable key={job.id} onPress={() => onOpenJob(job.id)} accessibilityRole="button"
              style={({ pressed }) => [s.card, pressed && { opacity: 0.75 }]}>
              <View style={[s.row, { gap: t.spacing.sm }]}>
                <View style={{ flex: 1 }}>
                  <View style={[s.row, { gap: 8 }]}>
                    <PlateBadge plate={vehicle.plate} />
                    {vehicle.customerName ? <Text style={s.muted} numberOfLines={1}>{vehicle.customerName}</Text> : null}
                  </View>
                  <Text style={[s.body, { fontWeight: '600', marginTop: 6 }]} numberOfLines={1}>{w.description}</Text>
                  <Text style={s.muted} numberOfLines={1}>
                    {displayDate(job.date)}
                    {w.endDate ? ` → ${displayDate(w.endDate)}` : ''}
                    {w.endKm ? ` · ${fmtNum(w.endKm)} km'ye kadar` : ''}
                  </Text>
                </View>
                <Pill text={warrantyRemaining(w)} tone={tab === 'expired' ? 'muted' : soon ? 'warning' : 'success'} />
                <ChevronRight />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
