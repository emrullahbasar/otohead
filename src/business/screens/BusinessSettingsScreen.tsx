// "İşletme" sekmesi: işletme bilgileri, tanıtım, mod değiştirme. İleride
// abonelik, öneri kodu ve hesap ayarları da burada olacak.
import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, Image, Alert } from 'react-native';
import { BusinessProfile } from '../types';
import { displayPhone } from '../format';
import { Card, SectionTitle, s, t } from '../ui';
import { paymentsOn } from '../../config/monetization';
import { ChevronRight } from '../Icons';
import DeleteAccountModal from './DeleteAccountModal';

interface Props {
  header: React.ReactNode;
  profile: BusinessProfile;
  onEditProfile: () => void;
  onEditChecklist: () => void;
  subscribed: boolean | null;
  emailVerified: boolean;
  onResendVerification: () => void;
  onSubscription: () => void;
  onGuide: () => void;
  onSwitchToPersonal: () => void;
  email: string;
  onLogout: () => void;
  onDeleteAccount: (password: string) => Promise<string | null>;
}

export default function BusinessSettingsScreen({ header, profile, onEditProfile, onEditChecklist, subscribed, emailVerified, onResendVerification, onSubscription, onGuide, onSwitchToPersonal, email, onLogout, onDeleteAccount }: Props) {
  const [deleting, setDeleting] = useState(false);
  const confirmSwitch = () => Alert.alert(
    'Bireysel Moda Geç',
    'OtoHead, kendi aracınızı takip edeceğiniz bireysel modda açılacak. İşletme kayıtlarınız silinmez; istediğiniz zaman ayarlardan geri dönebilirsiniz.',
    [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Bireysel Moda Geç', onPress: onSwitchToPersonal }],
  );

  return (
    <View style={s.screen}>
      {header}
      <ScrollView contentContainerStyle={s.content}>
        <Card>
          <View style={[s.row, { gap: t.spacing.md }]}>
            {profile.logoUri ? (
              <Image source={{ uri: profile.logoUri }} style={{ width: 56, height: 56, borderRadius: 12 }} />
            ) : (
              <View style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: t.color.brand.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontSize: 22, fontWeight: '700' }}>{profile.name.trim().charAt(0).toLocaleUpperCase('tr-TR')}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={[s.body, { fontWeight: '700' }]} numberOfLines={1}>{profile.name}</Text>
              <Text style={s.muted} numberOfLines={1}>{displayPhone(profile.phone)}</Text>
              <Text style={s.muted} numberOfLines={2}>{profile.address}</Text>
            </View>
          </View>
        </Card>

        <SectionTitle>İşletme</SectionTitle>
        <View style={[s.card, { paddingVertical: 0 }]}>
          <Row title="İşletme bilgileri" sub="Ad, telefon, adres, logo, rapor mesajı" onPress={onEditProfile} first />
          <Row title="Kontrol listesi" sub="İş kaydında işaretlediğiniz maddeleri düzenleyin" onPress={onEditChecklist} />
          <Row title="Nasıl Kullanılır?" sub="İşletme tanıtımını yeniden izleyin" onPress={onGuide} />
        </View>

        {paymentsOn() && <SectionTitle>Abonelik</SectionTitle>}
        {paymentsOn() && <View style={[s.card, { paddingVertical: 0 }]}>
          <Row
            title={subscribed ? 'OtoHead İşletme etkin' : 'Abonelik etkin değil'}
            sub={subscribed ? 'Planı değiştirmek veya iptal etmek için mağaza hesabınızı açın' : '14 gün ücretsiz deneyin; sonra aylık ya da yıllık'}
            onPress={onSubscription}
            first
          />
        </View>}

        <SectionTitle>Hesap</SectionTitle>
        <View style={[s.card, { paddingVertical: 0 }]}>
          <View style={{ paddingVertical: t.spacing.md }}>
            <Text style={s.muted}>Giriş yapılan hesap</Text>
            <Text style={[s.body, { fontWeight: '600' }]} numberOfLines={1}>{email}</Text>
            <Text style={[s.muted, { color: emailVerified ? t.color.success.default : t.color.warning.default, marginTop: 2 }]}>
              {emailVerified ? 'E-posta doğrulandı' : 'E-posta doğrulanmadı'}
            </Text>
          </View>
          {!emailVerified && (
            <Row title="Doğrulama e-postasını tekrar gönder" sub="Şifrenizi unutursanız sıfırlama bağlantısı bu adrese gelir" onPress={onResendVerification} />
          )}
          <Row title="Çıkış yap" sub="Kayıtlarınız hesabınızda kalır; tekrar girince geri gelir" onPress={() => Alert.alert(
            'Çıkış Yap', 'Bu telefondaki işletme kayıtları kaldırılacak; hesabınıza tekrar girdiğinizde geri yüklenecek.',
            [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Çıkış Yap', style: 'destructive', onPress: onLogout }],
          )} />
          <Row title="Hesabı sil" sub="Hesabınız ve tüm işletme kayıtlarınız kalıcı olarak silinir" danger onPress={() => setDeleting(true)} />
        </View>

        <SectionTitle>Kullanım modu</SectionTitle>
        <View style={[s.card, { paddingVertical: 0 }]}>
          <Row title="Bireysel moda geç" sub="Kendi aracınızın yakıt ve bakımını takip edin" onPress={confirmSwitch} first />
        </View>
      </ScrollView>
      <DeleteAccountModal visible={deleting} email={email} onClose={() => setDeleting(false)} onDelete={onDeleteAccount} />
    </View>
  );
}

function Row({ title, sub, onPress, first, danger }: { title: string; sub?: string; onPress: () => void; first?: boolean; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: t.spacing.md, gap: t.spacing.sm },
        !first && { borderTopWidth: 1, borderTopColor: t.color.border.divider }, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[s.body, { fontWeight: '600' }, danger && { color: t.color.danger.default }]}>{title}</Text>
        {sub ? <Text style={s.muted}>{sub}</Text> : null}
      </View>
      <ChevronRight />
    </Pressable>
  );
}
