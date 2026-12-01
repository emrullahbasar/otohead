import React, { useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, KeyboardAvoidingView, TextInput } from 'react-native';
import { BizVehicle } from '../types';
import { findVehicleByPlate, saveVehicle } from '../repo';
import { isValidPhone } from '../format';
import { scanPlate } from '../scanPlate';
import { formatPlate, isValidPlate, normalizePlate } from '../../utils/plate';
import { Field, PrimaryButton, TopBar, s, t } from '../ui';
import { CameraIcon } from '../Icons';

type Key = 'plate' | 'phone' | 'consent';
type Err = Partial<Record<Key, string>>;

interface Props {
  initial?: BizVehicle;
  initialPlate?: string;
  onBack: () => void;
  onSaved: (v: BizVehicle) => void;
  onOpenExisting: (id: string) => void;
}

// Araç kabulü: plaka (kamerayla okunabilir), marka/model, müşteri adı ve
// telefonu. Telefon "Müşteriye ilet" için gerekli.
export default function VehicleFormScreen({ initial, initialPlate, onBack, onSaved, onOpenExisting }: Props) {
  const [plate, setPlate] = useState(initial ? formatPlate(initial.plate) : initialPlate ? formatPlate(initialPlate) : '');
  const [brand, setBrand] = useState(initial?.brand ?? '');
  const [model, setModel] = useState(initial?.model ?? '');
  const [customerName, setCustomerName] = useState(initial?.customerName ?? '');
  const [customerPhone, setCustomerPhone] = useState(initial?.customerPhone ?? '');
  // KVKK: müşterinin verisi (telefon, plaka, fotoğraf) işletme tarafından
  // kaydedilip rapor için kullanılıyor — işletmenin müşteriyi bilgilendirdiğini
  // her yeni kayıtta teyit etmesi istenir.
  const [consent, setConsent] = useState(!!initial);
  const [err, setErr] = useState<Err>({});
  const [busy, setBusy] = useState(false);
  const [duplicate, setDuplicate] = useState<BizVehicle | null>(null);
  const modelRef = useRef<TextInput>(null);
  const nameRef = useRef<TextInput>(null);
  const phoneRef = useRef<TextInput>(null);

  const clear = (k: Key) => err[k] && setErr(e => ({ ...e, [k]: undefined }));

  const onPlateChange = (v: string) => {
    setPlate(v.toLocaleUpperCase('tr-TR'));
    clear('plate');
    setDuplicate(null);
  };

  const onScan = async () => {
    const p = await scanPlate();
    if (p) onPlateChange(formatPlate(p));
  };

  const submit = async () => {
    const e: Err = {};
    if (!isValidPlate(plate)) e.plate = 'Geçerli bir plaka yazın. Örnek: 34 ABC 123';
    if (!isValidPhone(customerPhone)) e.phone = 'Müşteriye rapor gönderebilmek için geçerli bir telefon numarası yazın.';
    if (!consent) e.consent = 'Devam etmek için müşteriyi bilgilendirdiğinizi onaylayın.';
    setErr(e);
    if (Object.keys(e).length) return;

    const existing = await findVehicleByPlate(plate);
    if (existing && existing.id !== initial?.id) {
      setDuplicate(existing);
      return;
    }
    setBusy(true);
    try {
      const v = await saveVehicle({
        id: initial?.id, plate: normalizePlate(plate), brand, model, customerName, customerPhone,
      });
      onSaved(v);
    } catch (ex) {
      setErr({ plate: ex instanceof Error ? ex.message : 'Kaydedilemedi.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior="padding">
      <TopBar title={initial ? 'Aracı Düzenle' : 'Yeni Araç Kabul'} onBack={onBack} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.label}>PLAKA</Text>
        <View style={[s.row, { gap: t.spacing.sm, alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Field
              placeholder="34 ABC 123"
              value={plate}
              onChangeText={onPlateChange}
              error={err.plate}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              style={{ fontSize: 18, fontWeight: '700', letterSpacing: 1 }}
              returnKeyType="next"
            />
          </View>
          <Pressable
            onPress={onScan}
            accessibilityRole="button"
            accessibilityLabel="Plakayı kamerayla oku"
            style={({ pressed }) => [{
              height: 50, paddingHorizontal: 14, borderRadius: t.radius.md, backgroundColor: t.color.brand.primary,
              alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6,
            }, pressed && { opacity: 0.8 }]}
          >
            <CameraIcon size={18} />
            <Text style={{ color: '#fff', fontWeight: '600' }}>Oku</Text>
          </Pressable>
        </View>

        {duplicate && (
          <View style={[s.card, { borderColor: t.color.warning.border, backgroundColor: t.color.warning.bg }]}>
            <Text style={s.body}>Bu plaka zaten kayıtlı{duplicate.customerName ? ` (${duplicate.customerName})` : ''}.</Text>
            <PrimaryButton title="Kayıtlı aracı aç" onPress={() => onOpenExisting(duplicate.id)} />
          </View>
        )}

        <View style={[s.row, { gap: t.spacing.sm }]}>
          <View style={{ flex: 1 }}>
            <Field label="Marka" optional placeholder="ör. Fiat" value={brand} onChangeText={setBrand} maxLength={30}
              returnKeyType="next" onSubmitEditing={() => modelRef.current?.focus()} blurOnSubmit={false} />
          </View>
          <View style={{ flex: 1 }}>
            <Field ref={modelRef} label="Model" optional placeholder="ör. Egea" value={model} onChangeText={setModel} maxLength={40}
              returnKeyType="next" onSubmitEditing={() => nameRef.current?.focus()} blurOnSubmit={false} />
          </View>
        </View>

        <Field ref={nameRef} label="Müşteri adı" optional placeholder="ör. Ahmet Yılmaz" value={customerName}
          onChangeText={setCustomerName} maxLength={50} returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()} blurOnSubmit={false} />
        <Field ref={phoneRef} label="Müşteri telefonu" placeholder="0532 123 45 67" value={customerPhone}
          onChangeText={v => { setCustomerPhone(v); clear('phone'); }} error={err.phone}
          keyboardType="phone-pad" maxLength={18}
          hint="Servis raporu bu numaraya WhatsApp veya SMS ile gönderilir." />

        <Pressable
          onPress={() => { setConsent(c => !c); clear('consent'); }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consent }}
          style={[s.row, { alignItems: 'flex-start', gap: 10, marginTop: 4 }]}
        >
          <View style={{
            width: 22, height: 22, borderRadius: 6, borderWidth: 2, marginTop: 1,
            borderColor: err.consent ? t.color.danger.default : consent ? t.color.brand.primary : t.color.border.strong,
            backgroundColor: consent ? t.color.brand.primary : 'transparent', alignItems: 'center', justifyContent: 'center',
          }}>
            {consent ? <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>✓</Text> : null}
          </View>
          <Text style={[s.muted, { flex: 1 }]}>
            Müşteriyi; adı, telefonu, plakası ve araç fotoğraflarının servis kaydı ve rapor gönderimi için kaydedileceği konusunda bilgilendirdim.
          </Text>
        </Pressable>
        {err.consent ? <Text style={s.error}>{err.consent}</Text> : null}

        <PrimaryButton title={initial ? 'Kaydet' : 'Kaydet ve İş Ekle'} onPress={submit} busy={busy} style={{ marginTop: t.spacing.lg }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
