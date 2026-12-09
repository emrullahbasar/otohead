import React, { useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, Image, KeyboardAvoidingView, TextInput,
} from 'react-native';
import { BusinessProfile, DEFAULT_THANK_YOU } from '../types';
import { saveProfile } from '../repo';
import { displayPhone, isValidPhone } from '../format';
import { pickPhoto } from '../scanPlate';
import { Card, Field, PrimaryButton, SecondaryButton, TopBar, s, t } from '../ui';

type Err = Partial<Record<'name' | 'phone' | 'address', string>>;

interface Props {
  initial?: BusinessProfile | null;
  onSaved: (p: BusinessProfile) => void;
  onBack?: () => void;
  header?: React.ReactNode;
}

// İlk kurulum + sonradan "İşletme Bilgileri" düzenleme. Bu bilgiler müşteriye
// giden servis raporunun başında görünür.
export default function SetupScreen({ initial, onSaved, onBack, header }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [phone, setPhone] = useState(initial?.phone ?? '');
  const [address, setAddress] = useState(initial?.address ?? '');
  const [logoUri, setLogoUri] = useState(initial?.logoUri);
  const [thankYou, setThankYou] = useState(initial?.thankYou ?? DEFAULT_THANK_YOU);
  const [err, setErr] = useState<Err>({});
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const phoneRef = useRef<TextInput>(null);
  const addressRef = useRef<TextInput>(null);

  const clear = (k: keyof Err) => err[k] && setErr(e => ({ ...e, [k]: undefined }));

  const submit = async () => {
    const e: Err = {};
    if (name.trim().length < 2) e.name = 'İşletme adını yazın.';
    if (!isValidPhone(phone)) e.phone = 'Geçerli bir telefon numarası yazın. Örnek: 0532 123 45 67';
    if (address.trim().length < 5) e.address = 'Müşterinin sizi bulabilmesi için adresi yazın.';
    setErr(e);
    if (Object.keys(e).length) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    setBusy(true);
    try {
      // Bu ekranın düzenlemediği alanlar (ör. kontrol listesi) korunur.
      const p: BusinessProfile = {
        ...(initial ?? {}),
        name: name.trim(), phone: displayPhone(phone), address: address.trim(),
        logoUri, thankYou: thankYou.trim() || DEFAULT_THANK_YOU,
      };
      await saveProfile(p);
      onSaved(p);
    } finally {
      setBusy(false);
    }
  };

  const chooseLogo = async () => {
    const uri = await pickPhoto(false);
    if (uri) setLogoUri(uri);
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior="padding">
      {header ?? <TopBar title={initial ? 'İşletme Bilgileri' : 'İşletme Kaydı'} onBack={onBack} />}
      <ScrollView ref={scrollRef} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {!initial && (
          <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 1.4, color: t.color.text.muted, marginBottom: t.spacing.sm }}>
            ADIM 2 / 2 · İŞLETME BİLGİLERİ
          </Text>
        )}
        {!initial && (
          <Card style={{ backgroundColor: t.color.brand.pale, borderColor: t.color.brand.light }}>
            <Text style={[s.body, { fontWeight: '700', color: t.color.brand.primary }]}>OtoHead İşletme'ye hoş geldiniz</Text>
            <Text style={[s.muted, { marginTop: 4 }]}>
              Tamir ettiğiniz araçları, yaptığınız işleri ve verdiğiniz garantileri kaydedin; müşterinize tek dokunuşla fotoğraflı servis raporu gönderin.
              Aşağıdaki bilgiler müşteriye giden raporda görünür.
            </Text>
          </Card>
        )}

        <Field
          label="İşletme adı"
          placeholder="ör. Usta Mehmet Oto Servis"
          value={name}
          onChangeText={v => { setName(v); clear('name'); }}
          error={err.name}
          maxLength={60}
          returnKeyType="next"
          onSubmitEditing={() => phoneRef.current?.focus()}
          blurOnSubmit={false}
        />
        <Field
          ref={phoneRef}
          label="Telefon"
          placeholder="0532 123 45 67"
          value={phone}
          onChangeText={v => { setPhone(v); clear('phone'); }}
          error={err.phone}
          keyboardType="phone-pad"
          maxLength={18}
          hint="Müşteri raporu açınca bu numarayı arayabilir ya da WhatsApp'tan yazabilir."
          returnKeyType="next"
          onSubmitEditing={() => addressRef.current?.focus()}
          blurOnSubmit={false}
        />
        <Field
          ref={addressRef}
          label="Adres"
          placeholder="ör. Ostim Sanayi Sitesi 1234. Sk. No:5, Yenimahalle / Ankara"
          value={address}
          onChangeText={v => { setAddress(v); clear('address'); }}
          error={err.address}
          multiline
          maxLength={160}
        />

        <Text style={s.label}>
          LOGO<Text style={s.optional}>  (isteğe bağlı)</Text>
        </Text>
        <Pressable
          onPress={chooseLogo}
          accessibilityRole="button"
          accessibilityLabel={logoUri ? 'Logoyu değiştir' : 'Logo ekle'}
          style={({ pressed }) => [
            s.card, s.row, { gap: t.spacing.md, borderStyle: logoUri ? 'solid' : 'dashed' },
            pressed && { opacity: 0.7 },
          ]}
        >
          {logoUri ? (
            <Image source={{ uri: logoUri }} style={{ width: 52, height: 52, borderRadius: 10 }} />
          ) : (
            <View style={{ width: 52, height: 52, borderRadius: 10, backgroundColor: t.color.bg.muted, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 22, color: t.color.text.muted }}>+</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[s.body, { fontWeight: '600' }]}>{logoUri ? 'Logoyu değiştir' : 'Logo ekle'}</Text>
            <Text style={s.muted}>Logo yoksa raporun başında işletme adınız yazar.</Text>
          </View>
        </Pressable>
        {logoUri ? <SecondaryButton title="Logoyu kaldır" tone="danger" onPress={() => setLogoUri(undefined)} /> : null}

        <Field
          label="Rapor sonundaki teşekkür mesajı"
          value={thankYou}
          onChangeText={setThankYou}
          multiline
          maxLength={200}
          style={{ minHeight: 64 }}
        />

        <PrimaryButton title={initial ? 'Kaydet' : 'Kaydet ve Başla'} onPress={submit} busy={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
