// İşletme hesabını kalıcı olarak silme (App Store 5.1.1(v), KVKK silme hakkı).
// Firebase hesabı silmek için yakın tarihli giriş ister; bu yüzden şifre sorulur.
import React, { useState } from 'react';
import { Modal, View, Text, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Field, PrimaryButton, SecondaryButton, s, t } from '../ui';
import { paymentsOn } from '../../config/monetization';

interface Props {
  visible: boolean;
  email: string;
  onClose: () => void;
  onDelete: (password: string) => Promise<string | null>; // hata metni ya da null
}

export default function DeleteAccountModal({ visible, email, onClose, onDelete }: Props) {
  const insets = useSafeAreaInsets();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const close = () => {
    if (busy) return;
    setPassword(''); setError('');
    onClose();
  };

  const submit = async () => {
    if (!password) { setError('Şifrenizi yazın.'); return; }
    setBusy(true); setError('');
    const err = await onDelete(password);
    setBusy(false);
    if (err) setError(err);
    else setPassword('');
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close} statusBarTranslucent>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.color.bg.base }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ padding: t.spacing.base, paddingTop: insets.top + t.spacing.lg, paddingBottom: insets.bottom + 160 }}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={{ fontSize: 28, fontWeight: '800', color: t.color.text.primary, letterSpacing: -0.6 }}>Hesabı sil</Text>
          <Text style={[s.muted, { marginTop: 4 }]} numberOfLines={1}>{email}</Text>

          <View style={{ marginTop: t.spacing.lg, padding: t.spacing.base, borderRadius: 16, backgroundColor: t.color.danger.bg, borderWidth: 1, borderColor: t.color.danger.border }}>
            <Text style={{ fontWeight: '800', color: t.color.danger.default, fontSize: 15 }}>Bu işlem geri alınamaz</Text>
            <Text style={[s.body, { marginTop: 6, lineHeight: 21 }]}>
              Hesabınızla birlikte şunlar kalıcı olarak silinir:
            </Text>
            {[
              'İşletme bilgileriniz ve logonuz',
              'Kayıtlı tüm araçlar ve müşteri bilgileri',
              'Tüm iş kayıtları, fotoğraflar ve garantiler',
              'Müşterilere gönderdiğiniz rapor bağlantıları (artık açılmaz)',
            ].map(x => (
              <Text key={x} style={[s.body, { marginTop: 4, lineHeight: 21 }]}>{'•  '}{x}</Text>
            ))}
          </View>

          {paymentsOn() && (
            <Text style={[s.muted, { marginTop: t.spacing.md, lineHeight: 19 }]}>
              Hesabı silmek aboneliğinizi iptal etmez. Aboneliğinizi App Store veya Google Play abonelik ayarlarından iptal edin.
            </Text>
          )}

          <View style={{ marginTop: t.spacing.lg }}>
            <Field
              label="Onay için şifreniz"
              value={password}
              onChangeText={v => { setPassword(v); if (error) setError(''); }}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="password"
              autoComplete="current-password"
              placeholder="Şifreniz"
              error={error || undefined}
              returnKeyType="done"
              onSubmitEditing={submit}
            />
          </View>

          <PrimaryButton
            title="Hesabımı kalıcı olarak sil"
            onPress={submit}
            busy={busy}
            style={{ backgroundColor: t.color.danger.default }}
          />
          <SecondaryButton title="Vazgeç" onPress={close} style={{ marginTop: t.spacing.sm }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}
