import React, { useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, Pressable, ActivityIndicator, Alert,
} from 'react-native';
import { styles } from '../styles';
import { tokens } from '../../../config/tokens';
import { SuggestionForm } from '../components/SuggestionForm';
import { useSuggestion } from '../../../hooks/useSuggestion';
import { useScrollToField } from '../../../hooks/useScrollToField';
import { CheckCircleIcon, ChatIcon, HourglassIcon } from '../../../components/icons';

const t = tokens;

interface Props {
  suggestion: ReturnType<typeof useSuggestion>;
  onOpenRecords: (requestId?: string | null) => void;
}

export default function FindTab({ suggestion, onOpenRecords }: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const hasAnswer = suggestion.suggestion?.status === 'HAZIR' || suggestion.suggestion?.status === 'GÖRÜLDÜ';

  // Doğrulama/gönderim hatası sayfanın üstünde gösterilir; kullanıcı aşağıdaki
  // düğmeye basmış olabilir, hatayı görsün diye yukarı kaydır.
  const { onFormLayout, anchor, scrollToField } = useScrollToField(scrollRef);

  // Doğrulama hatasında ilk eksik alana kaydır (bkz. EvaluateTab); genel
  // hatalar gönder düğmesinin hemen üstünde görünür.
  useEffect(() => {
    if (suggestion.errorField) scrollToField(suggestion.errorField);
  }, [suggestion.errorSeq]);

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
        <Pressable style={styles.button} onPress={() => onOpenRecords(suggestion.suggestion?.requestId)}>
          <Text style={styles.buttonText}>Yanıtı Görüntüle</Text>
        </Pressable>
        <Pressable style={{ marginTop: t.spacing.lg, padding: t.spacing.sm }} onPress={suggestion.resetSubmitted}>
          <Text style={{ ...t.typography.bodySm, color: t.color.brand.primary, textAlign: 'center', fontWeight: '600' }}>
            Yeni Öneri İste
          </Text>
        </Pressable>
      </View>
    );
  } else if (suggestion.suggestion?.status === 'BEKLİYOR' && suggestion.suggestion.recommendation) {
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
        <Pressable style={styles.button} onPress={() => onOpenRecords(suggestion.suggestion?.requestId)}>
          <Text style={styles.buttonText}>Mesajları Görüntüle</Text>
        </Pressable>
      </View>
    );
  } else if (suggestion.suggestion?.status === 'BEKLİYOR') {
    content = (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: t.spacing['2xl'] }}>
        <View style={{ marginBottom: t.spacing.base }}><HourglassIcon size={48} /></View>
        <Text style={[styles.header, { textAlign: 'center', marginBottom: t.spacing.sm }]}>
          Öneriniz Hazırlanıyor
        </Text>
        <Text style={[styles.headerSub, { textAlign: 'center', lineHeight: 22, marginBottom: t.spacing.xl }]}>
          Uzman ekibimiz talebinizi inceliyor.
        </Text>
        <Pressable
          style={[styles.button, suggestion.checkingStatus && styles.buttonDisabled]}
          onPress={suggestion.checkStatus}
          disabled={suggestion.checkingStatus}
        >
          {suggestion.checkingStatus
            ? <ActivityIndicator color="#fff" size="small" />
            : <Text style={styles.buttonText}>Durumu Kontrol Et</Text>
          }
        </Pressable>
        {suggestion.statusError !== '' && (
          <Text style={[styles.errorText, { textAlign: 'center', marginTop: t.spacing.md }]}>
            {suggestion.statusError}
          </Text>
        )}
        <Pressable
          style={{ marginTop: t.spacing.lg, padding: t.spacing.sm }}
          disabled={suggestion.cancelling}
          onPress={() => Alert.alert(
            'İsteği İptal Et',
            'Bekleyen öneri isteğinizi geri çekmek istediğinize emin misiniz? Uzman ekibimiz bu isteği artık hazırlamayacak.',
            [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'İsteği İptal Et', style: 'destructive', onPress: suggestion.cancelPending },
            ],
          )}
        >
          <Text style={{ ...t.typography.bodySm, color: t.color.danger.default, textAlign: 'center' }}>
            {suggestion.cancelling ? 'İptal ediliyor...' : 'İsteği İptal Et'}
          </Text>
        </Pressable>
      </View>
    );
  } else if (suggestion.submitted) {
    content = (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: t.spacing['2xl'] }}>
        <View style={{ marginBottom: t.spacing.base }}><CheckCircleIcon size={48} /></View>
        <Text style={[styles.header, { textAlign: 'center', marginBottom: t.spacing.sm }]}>
          İsteğiniz Alındı!
        </Text>
        <Text style={[styles.headerSub, { textAlign: 'center', lineHeight: 22 }]}>
          Uzman ekibimiz en kısa sürede araç önerinizi hazırlayacaktır. İsteğinizi ve yanıtı
          Kayıtlarım bölümünden takip edebilirsiniz.
        </Text>
        <Pressable
          style={[styles.button, { marginTop: t.spacing.xl }, suggestion.checkingStatus && styles.buttonDisabled]}
          onPress={suggestion.checkStatus}
          disabled={suggestion.checkingStatus}
        >
          {suggestion.checkingStatus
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
        <Text style={[styles.headerSub, { padding: t.spacing.base, paddingBottom: 0 }]}>
          Kriterlerinize uygun araç önerisi almak için aşağıdaki formu doldurun. Uzman ekibimiz en kısa sürede size geri dönüş yapacaktır.
        </Text>
        {suggestion.checkingStatus && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: t.spacing.md }}>
            <ActivityIndicator size="small" color={t.color.brand.primary} />
            <Text style={{ ...t.typography.caption, color: t.color.text.muted, marginLeft: t.spacing.sm }}>
              Önceki isteğiniz kontrol ediliyor...
            </Text>
          </View>
        )}
        <SuggestionForm
          name={suggestion.name}           setName={suggestion.setName}
          budget={suggestion.budget}       setBudget={suggestion.setBudget}
          yearMin={suggestion.yearMin}     setYearMin={suggestion.setYearMin}
          yearMax={suggestion.yearMax}     setYearMax={suggestion.setYearMax}
          brand={suggestion.brand}
          caseType={suggestion.caseType}
          fuel={suggestion.fuel}
          gear={suggestion.gear}
          extra={suggestion.extra}         setExtra={suggestion.setExtra}
          touched={suggestion.touched}
          loading={suggestion.loading}
          setModalType={suggestion.setModalType}
          handleSearch={suggestion.handleSearch}
          error={suggestion.error}
          errorField={suggestion.errorField}
          onFormLayout={onFormLayout}
          anchor={anchor}
          onExtraFocus={() => {
            setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 350);
          }}
        />
      </ScrollView>
    );
  }

  return <View style={{ flex: 1 }}>{content}</View>;
}
