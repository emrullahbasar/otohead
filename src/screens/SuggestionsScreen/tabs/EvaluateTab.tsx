import React, { useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, Pressable, ActivityIndicator, Alert,
} from 'react-native';
import { styles } from '../styles';
import { tokens } from '../../../config/tokens';
import { SimpleRequestForm } from '../components/SimpleRequestForm';
import { PremiumGate } from '../components/PremiumGate';
import { useSimpleRequest } from '../../../hooks/useSimpleRequest';
import { useConsultingEntitlement } from '../../../hooks/useConsultingEntitlement';
import { useScrollToField } from '../../../hooks/useScrollToField';
import { CheckCircleIcon, ChatIcon, HourglassIcon } from '../../../components/icons';

const t = tokens;

// Gerçek IAP/satın alma altyapısı kurulana kadar premium kilidi geçici olarak
// kapalı (test edebilmek için) — kilit ekranı ve hak kontrolü kodu duruyor,
// hazır olunca bu bayrak true yapılacak.
const PREMIUM_GATE_ENABLED = false;

interface Props {
  evaluation: ReturnType<typeof useSimpleRequest>;
  onBack: () => void;
  onOpenRecords: (requestId?: string | null) => void;
}

export default function EvaluateTab({ evaluation, onBack, onOpenRecords }: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const entitled = useConsultingEntitlement();
  const hasAnswer = evaluation.result?.status === 'HAZIR' || evaluation.result?.status === 'GÖRÜLDÜ';

  const { onFormLayout, anchor, scrollToField } = useScrollToField(scrollRef);

  // Doğrulama hatasında ekran hatalı alana kayar (eskiden hep en üste, isim
  // alanına kayıyordu — isteğe bağlı isim zorunluymuş gibi görünüyordu).
  // Genel hatalar (bağlantı vb.) gönder düğmesinin hemen üstünde, kullanıcının
  // zaten baktığı yerde çıktığı için kaydırma gerekmez.
  useEffect(() => {
    if (evaluation.errorField) scrollToField(evaluation.errorField);
  }, [evaluation.errorSeq]);

  // Hak bilgisi yüklenene kadar (ilk açılış, çok kısa) boş ekran yerine bir
  // spinner göster — "önce kilitli, sonra açık" gibi bir yanıp sönme olmasın.
  if (PREMIUM_GATE_ENABLED && entitled === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={t.color.brand.primary} />
      </View>
    );
  }

  if (PREMIUM_GATE_ENABLED && !entitled) {
    return <PremiumGate />;
  }

  let content: React.ReactNode;

  if (hasAnswer) {
    content = (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: t.spacing['2xl'] }}>
        <View style={{ marginBottom: t.spacing.base }}><CheckCircleIcon size={48} /></View>
        <Text style={[styles.header, { textAlign: 'center', marginBottom: t.spacing.sm }]}>
          Yanıtınız Hazır!
        </Text>
        <Text style={[styles.headerSub, { textAlign: 'center', lineHeight: 22, marginBottom: t.spacing.xl }]}>
          Uzman yanıtını görüntüleyebilir, dilerseniz uzmana mesaj yazabilirsiniz.
        </Text>
        <Pressable style={styles.button} onPress={() => onOpenRecords(evaluation.result?.requestId)}>
          <Text style={styles.buttonText}>Yanıtı Görüntüle</Text>
        </Pressable>
        <Pressable style={{ marginTop: t.spacing.lg, padding: t.spacing.sm }} onPress={evaluation.reset}>
          <Text style={{ ...t.typography.bodySm, color: t.color.brand.primary, textAlign: 'center', fontWeight: '600' }}>
            Yeni İstek Gönder
          </Text>
        </Pressable>
        <Pressable style={{ marginTop: t.spacing.md, padding: t.spacing.sm }} onPress={onBack}>
          <Text style={{ ...t.typography.bodySm, color: t.color.text.muted, textAlign: 'center' }}>
            ‹ Değerlendirme Türünü Değiştir
          </Text>
        </Pressable>
      </View>
    );
  } else if (evaluation.result?.status === 'BEKLİYOR' && evaluation.result.answer) {
    // Uzman zaten yanıtlamış, kullanıcı Kayıtlarım'dan takip mesajı göndermiş:
    // istek yeni değil, iptal edilemez — yalnızca yanıtı/mesajlaşmayı gösterir.
    content = (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: t.spacing['2xl'] }}>
        <View style={{ marginBottom: t.spacing.base }}><ChatIcon size={48} color={t.color.brand.primary} /></View>
        <Text style={[styles.header, { textAlign: 'center', marginBottom: t.spacing.sm }]}>
          Mesajınız Uzmana İletildi
        </Text>
        <Text style={[styles.headerSub, { textAlign: 'center', lineHeight: 22, marginBottom: t.spacing.xl }]}>
          Uzmanımız mesajınızı yanıtlayınca bildirim alacaksınız.
        </Text>
        <Pressable style={styles.button} onPress={() => onOpenRecords(evaluation.result?.requestId)}>
          <Text style={styles.buttonText}>Mesajları Görüntüle</Text>
        </Pressable>
        <Pressable style={{ marginTop: t.spacing.md, padding: t.spacing.sm }} onPress={onBack}>
          <Text style={{ ...t.typography.bodySm, color: t.color.text.muted, textAlign: 'center' }}>
            ‹ Değerlendirme Türünü Değiştir
          </Text>
        </Pressable>
      </View>
    );
  } else if (evaluation.result?.status === 'BEKLİYOR') {
    content = (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: t.spacing['2xl'] }}>
        <View style={{ marginBottom: t.spacing.base }}><HourglassIcon size={48} /></View>
        <Text style={[styles.header, { textAlign: 'center', marginBottom: t.spacing.sm }]}>
          İnceleniyor
        </Text>
        <Text style={[styles.headerSub, { textAlign: 'center', lineHeight: 22, marginBottom: t.spacing.xl }]}>
          Uzman ekibimiz aracı inceliyor.
        </Text>
        <Pressable
          style={[styles.button, evaluation.checkingStatus && styles.buttonDisabled]}
          onPress={evaluation.checkStatus}
          disabled={evaluation.checkingStatus}
        >
          {evaluation.checkingStatus
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.buttonText}>Durumu Kontrol Et</Text>
          }
        </Pressable>
        {evaluation.statusError !== '' && (
          <Text style={[styles.errorText, { textAlign: 'center', marginTop: t.spacing.md }]}>
            {evaluation.statusError}
          </Text>
        )}
        <Pressable
          style={{ marginTop: t.spacing.lg, padding: t.spacing.sm }}
          disabled={evaluation.cancelling}
          onPress={() => Alert.alert(
            'İsteği İptal Et',
            'Bekleyen değerlendirme isteğinizi geri çekmek istediğinize emin misiniz? Uzman ekibimiz bu isteği artık incelemeyecek.',
            [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'İsteği İptal Et', style: 'destructive', onPress: evaluation.cancelPending },
            ],
          )}
        >
          <Text style={{ ...t.typography.bodySm, color: t.color.danger.default, textAlign: 'center' }}>
            {evaluation.cancelling ? 'İptal ediliyor...' : 'İsteği İptal Et'}
          </Text>
        </Pressable>
      </View>
    );
  } else if (evaluation.submitted) {
    content = (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: t.spacing['2xl'] }}>
        <View style={{ marginBottom: t.spacing.base }}><CheckCircleIcon size={48} /></View>
        <Text style={[styles.header, { textAlign: 'center', marginBottom: t.spacing.sm }]}>
          İsteğiniz Alındı!
        </Text>
        <Text style={[styles.headerSub, { textAlign: 'center', lineHeight: 22 }]}>
          Uzman ekibimiz en kısa sürede yanıt verecektir. İsteğinizi ve yanıtı Kayıtlarım
          bölümünden takip edebilirsiniz.
        </Text>
        <Pressable
          style={[styles.button, { marginTop: t.spacing.xl }, evaluation.checkingStatus && styles.buttonDisabled]}
          onPress={evaluation.checkStatus}
          disabled={evaluation.checkingStatus}
        >
          {evaluation.checkingStatus
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.buttonText}>Durumu Kontrol Et</Text>
          }
        </Pressable>
      </View>
    );
  } else {
    content = (
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingBottom: t.spacing['3xl'] }}
        keyboardShouldPersistTaps="handled"
        // iOS numeric/decimal klavyede Bitti tuşu yok; kullanıcı klavyeyi kaydırarak kapatabilsin.
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', padding: t.spacing.base, paddingBottom: 0 }}>
          <Pressable onPress={onBack} hitSlop={8}>
            <Text style={{ ...t.typography.bodySm, color: t.color.brand.primary, fontWeight: '600' }}>‹ Geri</Text>
          </Pressable>
        </View>
        <Text style={[styles.headerSub, { padding: t.spacing.base, paddingBottom: 0 }]}>
          Beğendiğiniz araç veya araçlar hakkında uzman görüşü alın.
        </Text>
        <SimpleRequestForm
          name={evaluation.name}
          setName={evaluation.setName}
          ilanNo={evaluation.ilanNo}
          setIlanNo={evaluation.setIlanNo}
          message={evaluation.message}
          setMessage={evaluation.setMessage}
          loading={evaluation.loading}
          error={evaluation.error}
          errorField={evaluation.errorField}
          onFormLayout={onFormLayout}
          anchor={anchor}
          onSubmit={evaluation.handleSubmit}
          placeholder="Bu aracı almayı düşünüyorum, fiyatı ve durumu hakkında uzman görüşü alabilir miyim?"
          buttonText="Değerlendirme İste"
          ilanNoLabel="İlan Numarası"
          messageLabel="Değerlendirme İsteğiniz"
          onMessageFocus={() => {
            setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350);
          }}
        />
      </ScrollView>
    );
  }

  return <View style={{ flex: 1 }}>{content}</View>;
}
