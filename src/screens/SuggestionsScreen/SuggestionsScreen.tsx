import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, Pressable, StyleSheet, Platform, KeyboardAvoidingView, AppState,
  Keyboard, LayoutAnimation,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoute, useNavigation, useFocusEffect, RouteProp } from '@react-navigation/native';
import { MainTabParamList } from '../../navigation/types';
import { useSuggestion, FUEL_TYPES, GEAR_TYPES } from '../../hooks/useSuggestion';
import { useSimpleRequest } from '../../hooks/useSimpleRequest';
import { useSellEstimate } from '../../hooks/useSellEstimate';
import { useConsultingRecords } from '../../hooks/useConsultingRecords';
import { useUnreadReply, replySignature } from '../../hooks/useUnreadReply';
import { sendFollowUp, ConsultingRecord, ConsultingRecordType } from '../../services/suggestionApi';
import { SelectionModal } from './components/SelectionModal';
import { RecordsModal, recordKey } from './components/RecordsModal';
import FindTab from './tabs/FindTab';
import EvaluateChooser from './tabs/EvaluateChooser';
import { styles } from './styles';
import { tokens } from '../../config/tokens';
import { ScreenHeader } from '../../components/ScreenHeader';
import { DocumentIcon } from '../../components/icons';

const t = tokens;
type TabType = 'find' | 'evaluate';

const TABS: { key: TabType; label: string }[] = [
  { key: 'find',     label: 'Kriterlere Göre Bul' },
  { key: 'evaluate', label: 'Araç Değerlendirme'  },
];

export default function SuggestionsScreen() {
  const route      = useRoute<RouteProp<MainTabParamList, 'Araç Öneri'>>();
  const [activeTab, setActiveTab] = useState<TabType>('find');
  const suggestion = useSuggestion();
  const evaluation = useSimpleRequest();
  const sell       = useSellEstimate();
  const records    = useConsultingRecords();
  const [showRecords, setShowRecords] = useState(false);
  const [recordsFocus, setRecordsFocus] = useState<string | null>(null);
  const navigation = useNavigation();

  // Uzman yanıtı ve takip mesajlaşması artık yalnızca Kayıtlarım'da — yeni
  // (henüz açılmamış) bir yanıt olduğunu Kayıtlarım düğmesindeki kırmızı nokta
  // gösterir; ilgili kayıt detayı açılınca okundu sayılır.
  const suggestionAnswered = suggestion.suggestion?.status === 'HAZIR' || suggestion.suggestion?.status === 'GÖRÜLDÜ';
  const evaluationAnswered = evaluation.result?.status === 'HAZIR' || evaluation.result?.status === 'GÖRÜLDÜ';
  const suggestionUnread = useUnreadReply(
    'unread_suggestion_reply',
    replySignature(suggestion.suggestion?.requestId, suggestion.suggestion?.recommendation),
    suggestionAnswered,
  );
  const evaluationUnread = useUnreadReply(
    'unread_evaluation_reply',
    replySignature(evaluation.result?.requestId, evaluation.result?.answer),
    evaluationAnswered,
  );
  const hasUnread = suggestionUnread.unread || evaluationUnread.unread;

  // Her açılışta tazelenir — kullanıcı az önce yeni bir istek göndermiş ya da
  // uzman yanıtlamış olabilir. type+requestId verilirse doğrudan o kaydın
  // detayı açılır ("Yanıtı Görüntüle" düğmeleri).
  const openRecords = (type?: ConsultingRecordType, requestId?: string | null) => {
    setRecordsFocus(type && requestId ? recordKey({ type, requestId }) : null);
    setShowRecords(true);
    records.load();
  };

  const handleOpenRecord = (r: ConsultingRecord) => {
    if (r.status !== 'HAZIR' && r.status !== 'GÖRÜLDÜ') return;
    const seen = replySignature(r.requestId, r.answer);
    if (r.type === 'suggestion' && r.requestId === suggestion.suggestion?.requestId) suggestionUnread.markSeen(seen);
    if (r.type === 'evaluation' && r.requestId === evaluation.result?.requestId) evaluationUnread.markSeen(seen);
  };

  // Takip mesajı satırı BEKLİYOR'a çevirir — sekmedeki durum ve kayıt listesi
  // birlikte tazelenir ki mesaj balonu ve "yanıt bekleniyor" notu hemen görünsün.
  const handleSendFollowUp = async (type: 'suggestion' | 'evaluation', message: string) => {
    await sendFollowUp(message, type);
    if (type === 'suggestion') suggestion.forceCheck();
    else evaluation.forceCheck();
    records.load();
  };

  useEffect(() => {
    if (activeTab === 'find' && suggestion.clientId) {
      suggestion.checkOnMount();
    }
  }, [activeTab, suggestion.clientId]);

  // Değerlendirme sekmesi ilk açıldığında bir kez sorgulanır — hem Alacağım
  // Araç (evaluation) hem Satacağım Araç (sell) için, EvaluateChooser hangi
  // alt akışı göstereceğine bu ikisinin sonucuna bakarak kendi karar verir.
  useEffect(() => {
    if (activeTab === 'evaluate' && evaluation.clientId) evaluation.checkOnMount();
  }, [activeTab, evaluation.clientId]);
  useEffect(() => {
    if (activeTab === 'evaluate' && sell.clientId) sell.checkOnMount();
  }, [activeTab, sell.clientId]);

  // Cevap beklerken sekmeye dönünce veya uygulama ön plana gelince bekleyen
  // istekleri otomatik tazele (her render'da yeniden tetiklenmesin diye ref).
  const pendingRef = useRef({ suggestion: false, evaluation: false, sell: false });
  pendingRef.current = {
    suggestion: suggestion.suggestion?.status === 'BEKLİYOR',
    evaluation: evaluation.result?.status === 'BEKLİYOR',
    sell:       sell.result?.status === 'BEKLİYOR',
  };
  const actionsRef = useRef({
    checkSuggestion: suggestion.checkStatus,
    checkEvaluation: evaluation.checkStatus,
    checkSell:       sell.checkStatus,
  });
  actionsRef.current = {
    checkSuggestion: suggestion.checkStatus,
    checkEvaluation: evaluation.checkStatus,
    checkSell:       sell.checkStatus,
  };

  const refreshPending = useCallback(() => {
    if (pendingRef.current.suggestion) actionsRef.current.checkSuggestion();
    if (pendingRef.current.evaluation) actionsRef.current.checkEvaluation();
    if (pendingRef.current.sell)       actionsRef.current.checkSell();
  }, []);

  useFocusEffect(refreshPending);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && navigation.isFocused()) refreshPending();
    });
    return () => sub.remove();
  }, [navigation, refreshPending]);

  // Uzman cevabı bildirimine dokunulunca ilgili sekmeye geç ve sonucu tazele.
  const targetTab = route.params?.tab;
  const targetStamp = route.params?.ts;
  const [evalFocus, setEvalFocus] = useState<{ sub: 'buy' | 'sell'; ts: number } | null>(null);
  useEffect(() => {
    if (!targetTab) return;
    if (targetTab === 'evaluate') {
      setActiveTab('evaluate');
      setEvalFocus({ sub: 'buy', ts: targetStamp ?? Date.now() });
      evaluation.forceCheck();
    } else if (targetTab === 'sell') {
      setActiveTab('evaluate');
      setEvalFocus({ sub: 'sell', ts: targetStamp ?? Date.now() });
      sell.forceCheck();
    } else {
      setActiveTab('find');
      suggestion.forceCheck();
    }
  }, [targetStamp]);

  // Klavye açıkken büyük başlık ve sekme çubuğu gizlenir: küçük ekranda
  // klavye ekranın yarısını kapladığında yazı alanı başlık bloğunun altında
  // kalıyor, kullanıcı ne yazdığını göremiyordu. Klavye kapanınca geri gelir.
  const insets = useSafeAreaInsets();
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const toggle = (open: boolean) => {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setKeyboardOpen(open);
    };
    const s1 = Keyboard.addListener(showEvt, () => toggle(true));
    const s2 = Keyboard.addListener(hideEvt, () => toggle(false));
    return () => { s1.remove(); s2.remove(); };
  }, []);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {keyboardOpen ? (
        <View style={{ height: insets.top, backgroundColor: t.color.bg.surface }} />
      ) : (
      <>
      <ScreenHeader
        title="Araç Danışmanlık"
        subtitle="Uzman ekibimizden destek alın"
        right={
          <Pressable
            style={({ pressed }) => [tabStyles.recordsButton, pressed && { opacity: 0.7 }]}
            onPress={() => openRecords()}
            hitSlop={8}
          >
            {hasUnread && <View style={tabStyles.unreadDot} />}
            <DocumentIcon size={20} color={t.color.brand.primary} />
            <Text style={tabStyles.recordsLabel} numberOfLines={1}>Kayıtlarım</Text>
          </Pressable>
        }
      />

      <View style={tabStyles.bar}>
        {TABS.map(tab => (
          <Pressable
            key={tab.key}
            style={[tabStyles.tab, activeTab === tab.key && tabStyles.tabActive]}
            onPress={() => setActiveTab(tab.key)}
          >
            <Text
              style={[tabStyles.label, activeTab === tab.key && tabStyles.labelActive]}
              numberOfLines={2}
              allowFontScaling={false}
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
      </>
      )}

      <View style={{ flex: 1 }}>
        {activeTab === 'find'     && <FindTab suggestion={suggestion} onOpenRecords={id => openRecords('suggestion', id)} />}
        {activeTab === 'evaluate' && (
          <EvaluateChooser
            evaluation={evaluation}
            sell={sell}
            onOpenRecords={id => openRecords('evaluation', id)}
            focusRequest={evalFocus}
          />
        )}
      </View>

      <SelectionModal
        modalType={suggestion.modalType}
        setModalType={suggestion.setModalType}
        fuelTypes={FUEL_TYPES}
        gearTypes={GEAR_TYPES}
        caseType={suggestion.caseType}
        setCaseType={suggestion.setCaseType}
        fuel={suggestion.fuel}
        setFuel={suggestion.setFuel}
        gear={suggestion.gear}
        setGear={suggestion.setGear}
        brands={suggestion.brands}
        brand={suggestion.brand}
        setBrand={suggestion.setBrand}
        touched={suggestion.touched}
      />

      <RecordsModal
        visible={showRecords}
        onClose={() => setShowRecords(false)}
        records={records.records}
        loading={records.loading}
        loaded={records.loaded}
        error={records.error}
        onRefresh={records.load}
        focusKey={recordsFocus}
        onOpenRecord={handleOpenRecord}
        onSendFollowUp={handleSendFollowUp}
      />
    </KeyboardAvoidingView>
  );
}

const tabStyles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: t.color.bg.surface,
    borderBottomWidth: 1,
    borderBottomColor: t.color.border.divider,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: t.spacing.md,
    paddingHorizontal: t.spacing.sm,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    borderBottomColor: t.color.brand.primary,
  },
  label: {
    ...t.typography.bodySm,
    color: t.color.text.muted,
    fontWeight: '500',
    textAlign: 'center',
  },
  labelActive: {
    color: t.color.brand.primary,
    fontWeight: '600',
  },
  recordsButton: {
    alignItems: 'center',
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.color.border.default,
    backgroundColor: t.color.bg.surface,
  },
  recordsIcon: {
    fontSize: 20,
  },
  unreadDot: {
    position: 'absolute',
    top: 4,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: t.color.danger.default,
    borderWidth: 1.5,
    borderColor: t.color.bg.surface,
    zIndex: 1,
  },
  recordsLabel: {
    ...t.typography.caption,
    color: t.color.brand.primary,
    fontWeight: '600',
    marginTop: 2,
  },
});