import React, { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, Text, ScrollView, Pressable, TextInput, KeyboardAvoidingView } from 'react-native';
import { VehicleSummary } from '../types';
import { listVehicles } from '../repo';
import { displayDate } from '../format';
import { scanPlate } from '../scanPlate';
import { formatPlate, isValidPlate, matchesQuery, normalizePlate } from '../../utils/plate';
import { PlateBadge } from '../../screens/ManintenanceScreen/components/PlateBadge';
import { Card, Pill, PrimaryButton, SectionTitle, s, t } from '../ui';
import { CameraIcon } from '../Icons';

interface Props {
  header: React.ReactNode;
  onOpenVehicle: (id: string) => void;
  onNewVehicle: (plate?: string) => void;
}

// "Araçlar" sekmesi: plaka / müşteri / telefonla arama, kamerayla plaka okuma,
// kayıtlı değilse "bu plakayla yeni kayıt aç".
export default function VehiclesScreen({ header, onOpenVehicle, onNewVehicle }: Props) {
  const [vehicles, setVehicles] = useState<VehicleSummary[]>([]);
  const [query, setQuery] = useState('');
  const [loaded, setLoaded] = useState(false);

  // Sekmeye her dönüşte tazelenir (yeni kabul / silme sonrası).
  useFocusEffect(useCallback(() => {
    listVehicles().then(setVehicles).finally(() => setLoaded(true));
  }, []));

  // Plaka (boşluklu/boşluksuz), marka, model, müşteri adı ya da telefonla arar.
  const results = useMemo(() => {
    if (!query.trim()) return vehicles;
    const qDigits = query.replace(/\D/g, '');
    return vehicles.filter(v =>
      matchesQuery(query, [v.plate, formatPlate(v.plate), v.brand, v.model, v.customerName])
      || (qDigits.length >= 4 && v.customerPhone.replace(/\D/g, '').includes(qDigits)),
    );
  }, [vehicles, query]);

  const queryIsPlate = isValidPlate(query);
  const exactPlateMatch = queryIsPlate && vehicles.some(v => v.plate === normalizePlate(query));

  // Kameradan okunan plaka: kayıtlıysa doğrudan aracı aç, değilse arama
  // kutusuna yaz (usta kontrol edip "yeni kayıt aç"a basar).
  const onScan = async () => {
    const plate = await scanPlate();
    if (!plate) return;
    const hit = vehicles.find(v => v.plate === plate);
    if (hit) onOpenVehicle(hit.id);
    else setQuery(formatPlate(plate));
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior="padding">
      {header}
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={[s.row, { gap: t.spacing.sm, marginBottom: t.spacing.md }]}>
          <View style={[s.input, s.row, { flex: 1, paddingVertical: 0, minHeight: 48 }]}>
            <Text style={{ fontSize: 18, color: t.color.text.muted, marginRight: 8 }}>⌕</Text>
            <TextInput
              style={{ flex: 1, fontSize: 15, color: t.color.text.primary, paddingVertical: 10 }}
              placeholder="Plaka, müşteri adı veya telefon"
              placeholderTextColor={t.color.text.muted}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              accessibilityLabel="Araç ara"
            />
            {query ? (
              <Pressable onPress={() => setQuery('')} hitSlop={10} accessibilityLabel="Aramayı temizle">
                <Text style={{ color: t.color.text.muted, fontSize: 15 }}>✕</Text>
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={onScan}
            accessibilityRole="button"
            accessibilityLabel="Plakayı kamerayla oku"
            style={({ pressed }) => [{
              width: 48, height: 48, borderRadius: t.radius.md, backgroundColor: t.color.brand.primary,
              alignItems: 'center', justifyContent: 'center',
            }, pressed && { opacity: 0.8 }]}
          >
            <CameraIcon size={22} />
          </Pressable>
        </View>

        {queryIsPlate && !exactPlateMatch && (
          <Card style={{ borderColor: t.color.brand.light, backgroundColor: t.color.brand.pale }}>
            <Text style={s.body}>
              <Text style={{ fontWeight: '700' }}>{formatPlate(query)}</Text> daha önce gelmemiş.
            </Text>
            <PrimaryButton title="Bu plakayla yeni kayıt aç" onPress={() => onNewVehicle(normalizePlate(query))} />
          </Card>
        )}

        <SectionTitle>{query.trim() ? `Sonuçlar (${results.length})` : 'Son gelen araçlar'}</SectionTitle>

        {loaded && vehicles.length === 0 && (
          <Text style={s.empty}>Henüz araç kaydı yok. İlk aracınızı ekleyin; plakayı kamerayla da okutabilirsiniz.</Text>
        )}
        {loaded && vehicles.length > 0 && results.length === 0 && !queryIsPlate && (
          <Text style={s.empty}>“{query.trim()}” ile eşleşen araç bulunamadı.</Text>
        )}

        {results.map(v => (
          <Pressable
            key={v.id}
            onPress={() => onOpenVehicle(v.id)}
            accessibilityRole="button"
            style={({ pressed }) => [s.card, pressed && { opacity: 0.75 }]}
          >
            <View style={[s.row, { justifyContent: 'space-between', gap: t.spacing.sm }]}>
              <PlateBadge plate={v.plate} />
              {v.activeWarranties > 0 ? <Pill text={`${v.activeWarranties} garanti`} tone="success" /> : null}
            </View>
            <Text style={[s.body, { fontWeight: '600', marginTop: 6 }]} numberOfLines={1}>
              {[v.brand, v.model].filter(Boolean).join(' ') || 'Araç'}
              {v.customerName ? <Text style={s.muted}>  ·  {v.customerName}</Text> : null}
            </Text>
            <Text style={s.muted}>
              {v.jobCount > 0 ? `${v.jobCount} iş · son: ${displayDate(v.lastJobDate)}` : 'Henüz iş kaydı yok'}
            </Text>
          </Pressable>
        ))}

        <PrimaryButton title="+ Yeni Araç Kabul" onPress={() => onNewVehicle(queryIsPlate ? normalizePlate(query) : undefined)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

