import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal, View, Text, ScrollView, Pressable, ActivityIndicator, RefreshControl, StyleSheet,
  TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '../../../config/tokens';
import { styles as sharedStyles } from '../styles';
import {
  ConsultingRecord, ConsultingRecordStatus, ConsultingRecordType, SELL_PANEL_KEYS,
  FOLLOWUP_MAX_LENGTH,
} from '../../../services/suggestionApi';
import { splitUserBlocks, splitExpertBlocks } from '../../../utils/messageBlocks';
import { formatWholeNumberDisplay, formatPriceText } from '../../../utils/numberFormat';
import { PANEL_LABELS } from './SellEstimateForm';
import { DocumentIcon } from '../../../components/icons';

const t = tokens;

const TYPE_LABEL: Record<ConsultingRecordType, string> = {
  suggestion: 'Kriterlere Göre Bul',
  evaluation: 'Alacağım Araç',
  sell:       'Satacağım Araç',
};

const STATUS_STYLE: Record<ConsultingRecordStatus, { label: string; color: string; bg: string }> = {
  'BEKLİYOR':     { label: 'Yanıt Bekleniyor', color: t.color.warning.default, bg: t.color.warning.bg },
  'HAZIR':        { label: 'Yanıtlandı',       color: t.color.success.default, bg: t.color.success.bg },
  'GÖRÜLDÜ':      { label: 'Yanıtlandı',       color: t.color.success.default, bg: t.color.success.bg },
  'İPTAL EDİLDİ': { label: 'İptal Edildi',     color: t.color.text.muted,      bg: t.color.bg.muted },
};

// Sunucu boş alanları "Belirtilmedi" olarak yazıyor — listede/detayda gürültü
// olmasın diye bu değerler hiç gösterilmez.
const has = (v?: string | null): v is string => !!v && v.trim() !== '' && v !== 'Belirtilmedi';

function summaryOf(r: ConsultingRecord): string {
  const d = r.details;
  if (r.type === 'suggestion') {
    return [
      has(d.budget) ? `${formatWholeNumberDisplay(d.budget)} TL` : null,
      has(d.yearMin) && has(d.yearMax) ? `${d.yearMin}-${d.yearMax}` : null,
      has(d.brand) ? d.brand : null,
    ].filter(Boolean).join(' • ');
  }
  if (r.type === 'evaluation') {
    return has(d.ilanNo) ? `İlan No: ${d.ilanNo}` : (d.message || '').split('\n')[0];
  }
  return [
    [d.brand, d.model].filter(has).join(' '),
    has(d.year) ? d.year : null,
    has(d.km) ? `${formatWholeNumberDisplay(d.km)} km` : null,
  ].filter(Boolean).join(' • ');
}

function detailRows(r: ConsultingRecord): [string, string][] {
  const d = r.details;
  const rows: [string, string | null][] = [];
  if (has(r.name)) rows.push(['İsim', r.name]);
  if (r.type === 'suggestion') {
    rows.push(['Bütçe', has(d.budget) ? `${formatWholeNumberDisplay(d.budget)} TL` : null]);
    rows.push(['Yıl Aralığı', has(d.yearMin) && has(d.yearMax) ? `${d.yearMin} - ${d.yearMax}` : null]);
    rows.push(['Marka Tercihi', has(d.brand) ? d.brand : null]);
    rows.push(['Kasa Tipi', has(d.caseType) ? d.caseType : null]);
    rows.push(['Yakıt', has(d.fuel) ? d.fuel : null]);
    rows.push(['Vites', has(d.gear) ? d.gear : null]);
  } else if (r.type === 'evaluation') {
    rows.push(['İlan Numarası', has(d.ilanNo) ? d.ilanNo : null]);
  } else {
    rows.push(['Araç', [d.brand, d.model].filter(has).join(' ') || null]);
    rows.push(['Motor / Paket', has(d.package) ? d.package : null]);
    rows.push(['Model Yılı', has(d.year) ? d.year : null]);
    rows.push(['Kilometre', has(d.km) ? `${formatWholeNumberDisplay(d.km)} km` : null]);
    // Eski sürümden gönderilmiş isteklerde bu ikisi "Belirtilmedi" gelir; has() gizler.
    rows.push(['Vites', has(d.gear) ? d.gear : null]);
    rows.push(['Cam Tavan', has(d.sunroof) ? d.sunroof : null]);
    const changed = SELL_PANEL_KEYS
      .filter(k => d.panels?.[k] && d.panels[k] !== 'Orijinal')
      .map(k => `${PANEL_LABELS[k]}: ${d.panels![k]}`);
    rows.push(['Kaporta', changed.length ? changed.join('\n') : 'Tüm parçalar orijinal']);
    rows.push(['Ağır Hasar Kaydı', d.heavyDamage ? 'Var' : 'Yok']);
  }
  return rows.filter((row): row is [string, string] => !!row[1]);
}

function StatusBadge({ status }: { status: ConsultingRecordStatus }) {
  const s = STATUS_STYLE[status] ?? STATUS_STYLE['BEKLİYOR'];
  return (
    <View style={[rs.badge, { backgroundColor: s.bg }]}>
      <Text style={[rs.badgeText, { color: s.color }]}>{s.label}</Text>
    </View>
  );
}

function RecordDetail({ record }: { record: ConsultingRecord }) {
  const rows = detailRows(record);
  const userBlocks = record.type === 'sell' ? [] : splitUserBlocks(record.details.message || '', record.createdAt);
  const answered = record.status === 'HAZIR' || record.status === 'GÖRÜLDÜ' || !!record.answer;
  const expertBlocks = record.type === 'sell' ? [] : splitExpertBlocks(record.answer || '');

  return (
    <>
      <View style={rs.detailHead}>
        <Text style={rs.detailType}>{TYPE_LABEL[record.type]}</Text>
        <StatusBadge status={record.status} />
      </View>
      <Text style={rs.date}>{record.createdAt}</Text>

      {rows.length > 0 && (
        <View style={rs.card}>
          <Text style={rs.sectionTitle}>İsteğiniz</Text>
          {rows.map(([label, value]) => (
            <View key={label} style={rs.row}>
              <Text style={rs.rowLabel}>{label}</Text>
              <Text style={rs.rowValue}>{value}</Text>
            </View>
          ))}
        </View>
      )}

      {userBlocks.length > 0 && (
        <View style={{ marginTop: t.spacing.lg }}>
          <Text style={rs.sectionTitle}>Mesajlarınız</Text>
          {userBlocks.map((b, i) => (
            <View key={i} style={{ marginBottom: t.spacing.sm }}>
              <View style={rs.userBubble}><Text style={rs.userText}>{b.text}</Text></View>
              {i > 0 && <Text style={rs.bubbleDate}>{b.date}</Text>}
            </View>
          ))}
        </View>
      )}

      <View style={{ marginTop: t.spacing.lg }}>
        <Text style={rs.sectionTitle}>Uzman Yanıtı</Text>
        {record.status === 'İPTAL EDİLDİ' && !record.answer ? (
          <Text style={rs.note}>Bu istek iptal edildi.</Text>
        ) : !answered ? (
          <Text style={rs.note}>Uzmanımız isteğinizi henüz yanıtlamadı. Yanıt geldiğinde bildirim alacaksınız.</Text>
        ) : record.type === 'sell' ? (
          <View style={rs.priceBox}>
            <Text style={rs.priceCaption}>Belirlenen piyasa rakamı</Text>
            <Text style={rs.price} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.4}>
              {record.answer ? formatPriceText(record.answer) : '—'}
            </Text>
          </View>
        ) : (
          expertBlocks.map((text, i) => (
            <View key={i} style={rs.expertBubble}>
              <Text style={rs.expertText}>{text}</Text>
            </View>
          ))
        )}
        {answered && record.status === 'BEKLİYOR' && record.type !== 'sell' && (
          <Text style={[rs.note, { marginTop: t.spacing.sm }]}>Son mesajınız için uzman yanıtı bekleniyor.</Text>
        )}
      </View>
    </>
  );
}

export const recordKey = (r: { type: ConsultingRecordType; requestId: string }) => `${r.type}-${r.requestId}`;

interface Props {
  visible: boolean;
  onClose: () => void;
  records: ConsultingRecord[];
  loading: boolean;
  loaded:  boolean;
  error:   string;
  onRefresh: () => void;
  // Verilirse modal açılınca liste yerine doğrudan bu kaydın detayı gösterilir
  // (sekmelerdeki "Yanıtı Görüntüle" butonu için).
  focusKey: string | null;
  onOpenRecord: (record: ConsultingRecord) => void;
  onSendFollowUp: (type: 'suggestion' | 'evaluation', message: string) => Promise<void>;
}

// Danışmanlık Kayıtlarım — gönderilen her istek (yanıt beklenen, yanıtlanan,
// iptal edilen) tek listede; dokununca isteğin tüm ayrıntısı ve varsa uzman
// yanıtı açılır. Eski "Mesajlar" ekranının yerini aldı: uzmana takip mesajı da
// artık buradan, ilgili isteğin detayının altından yazılıyor.
export function RecordsModal({
  visible, onClose, records, loading, loaded, error, onRefresh,
  focusKey, onOpenRecord, onSendFollowUp,
}: Props) {
  const insets = useSafeAreaInsets();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [draft,     setDraft]     = useState('');
  const [sending,   setSending]   = useState(false);
  const [sendError, setSendError] = useState('');
  const [justSent,  setJustSent]  = useState(false);

  useEffect(() => {
    setSelectedKey(visible ? focusKey : null);
  }, [visible, focusKey]);

  useEffect(() => {
    setDraft(''); setSendError(''); setJustSent(false);
  }, [selectedKey]);

  // Seçili kaydı her render'da güncel listeden bulur — takip mesajı gönderilip
  // liste yenilenince detay ekranı da taze veriyle (yeni balon) güncellenir.
  const selected = selectedKey ? records.find(r => recordKey(r) === selectedKey) ?? null : null;

  useEffect(() => {
    if (selected) onOpenRecord(selected);
  }, [selected?.requestId, selected?.status]);

  // Sunucu takip mesajını her türün EN SON isteğine ekler (Code.gs#
  // handleFollowUp), bu yüzden mesaj kutusu yalnızca o kayıtta gösterilir.
  const latestKeys = useMemo(() => {
    const seen = new Set<ConsultingRecordType>();
    const keys = new Set<string>();
    records.forEach(r => { if (!seen.has(r.type)) { seen.add(r.type); keys.add(recordKey(r)); } });
    return keys;
  }, [records]);

  const canFollowUp = !!selected && selected.type !== 'sell'
    && latestKeys.has(recordKey(selected))
    && (selected.status === 'HAZIR' || selected.status === 'GÖRÜLDÜ');
  const remaining = selected?.remaining ?? null;
  // Kalan hakkı boş (takip mesajı özelliğinden önce açılmış eski satırlar)
  // sunucuda 0 sayılıyor (Code.gs#handleFollowUp) — kutuyu gösterip her
  // gönderimde "Mesaj hakkınız kalmadı" hatası almak yerine baştan aynı notu göster.
  const noMessagesLeft = (remaining ?? 0) <= 0;
  const trimmedDraft = draft.trim();

  const handleSend = async () => {
    if (!selected || selected.type === 'sell' || !trimmedDraft || sending) return;
    setSending(true);
    setSendError('');
    try {
      await onSendFollowUp(selected.type, trimmedDraft);
      setDraft('');
      setJustSent(true);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Mesaj gönderilemedi.');
    } finally {
      setSending(false);
    }
  };

  const handleBack = () => (selectedKey ? setSelectedKey(null) : onClose());

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={handleBack}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: t.color.bg.base }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[rs.header, { paddingTop: insets.top + 12 }]}>
          <Pressable onPress={handleBack} hitSlop={12} style={{ width: 80 }}>
            <Text style={rs.back}>‹ Geri</Text>
          </Pressable>
          <Text style={rs.title} numberOfLines={1}>{selectedKey ? 'İstek Detayı' : 'Danışmanlık Kayıtlarım'}</Text>
          <View style={{ width: 80 }} />
        </View>

        {selectedKey && !selected ? (
          <View style={rs.center}>
            {loading
              ? <ActivityIndicator size="large" color={t.color.brand.primary} />
              : <Text style={rs.note}>{error || 'Kayıt bulunamadı.'}</Text>}
          </View>
        ) : selected ? (
          <>
            <ScrollView
              contentContainerStyle={{ padding: t.spacing.base, paddingBottom: t.spacing.xl }}
              keyboardShouldPersistTaps="handled"
            >
              <RecordDetail record={selected} />
            </ScrollView>
            {canFollowUp && (
              <View style={[rs.composer, { paddingBottom: insets.bottom + t.spacing.sm }]}>
                {noMessagesLeft ? (
                  <Text style={rs.composerNote}>
                    Mesaj hakkınız doldu. Yeni bir istek gönderdiğinizde tekrar mesajlaşabilirsiniz.
                  </Text>
                ) : (
                  <>
                    <View style={rs.composerRow}>
                      <TextInput
                        style={rs.composerInput}
                        placeholder="Uzmana bir mesaj yazın..."
                        placeholderTextColor={t.color.text.muted}
                        value={draft}
                        onChangeText={text => { setDraft(text); setJustSent(false); }}
                        maxLength={FOLLOWUP_MAX_LENGTH}
                        multiline
                        editable={!sending}
                      />
                      <Pressable
                        style={[rs.sendButton, (!trimmedDraft || sending) && rs.sendButtonDisabled]}
                        onPress={handleSend}
                        disabled={!trimmedDraft || sending}
                      >
                        {sending
                          ? <ActivityIndicator size="small" color="#FFFFFF" />
                          : <Text style={rs.sendButtonText}>Gönder</Text>}
                      </Pressable>
                    </View>
                    <View style={rs.composerFooter}>
                      <Text style={rs.composerHint}>{remaining !== null ? `Kalan mesaj hakkı: ${remaining}` : ' '}</Text>
                      <Text style={rs.composerHint}>{draft.length}/{FOLLOWUP_MAX_LENGTH}</Text>
                    </View>
                    {sendError !== '' && <Text style={rs.composerError}>{sendError}</Text>}
                    {justSent && sendError === '' && (
                      <Text style={rs.composerSuccess}>Mesajınız gönderildi. Uzman yanıtlayınca bildirim alacaksınız.</Text>
                    )}
                  </>
                )}
              </View>
            )}
          </>
        ) : loading && !loaded ? (
          <View style={rs.center}>
            <ActivityIndicator size="large" color={t.color.brand.primary} />
            <Text style={[rs.note, { marginTop: t.spacing.md }]}>Kayıtlar yükleniyor...</Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={{ padding: t.spacing.base, paddingBottom: insets.bottom + t.spacing.xl, flexGrow: 1 }}
            refreshControl={<RefreshControl refreshing={loading && loaded} onRefresh={onRefresh} />}
          >
            {error !== '' && (
              <View style={[sharedStyles.errorBox, { marginBottom: t.spacing.md, marginHorizontal: 0 }]}>
                <Text style={sharedStyles.errorText}>{error}</Text>
              </View>
            )}
            {loaded && records.length === 0 && error === '' && (
              <View style={rs.center}>
                <View style={{ marginBottom: t.spacing.md }}><DocumentIcon size={48} color={t.color.brand.primary} /></View>
                <Text style={[rs.note, { textAlign: 'center' }]}>
                  Henüz bir danışmanlık isteğiniz yok. Gönderdiğiniz istekler burada listelenecek.
                </Text>
              </View>
            )}
            {records.map(r => (
              <Pressable
                key={recordKey(r)}
                style={({ pressed }) => [rs.item, pressed && { backgroundColor: t.color.bg.muted }]}
                onPress={() => setSelectedKey(recordKey(r))}
              >
                <View style={rs.itemHead}>
                  <Text style={rs.itemType}>{TYPE_LABEL[r.type]}</Text>
                  <StatusBadge status={r.status} />
                </View>
                {summaryOf(r) !== '' && <Text style={rs.itemSummary} numberOfLines={2}>{summaryOf(r)}</Text>}
                <View style={rs.itemFoot}>
                  <Text style={rs.date}>{r.createdAt}</Text>
                  <Text style={rs.chevron}>›</Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const rs = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: t.spacing.base,
    paddingBottom: t.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: t.color.border.divider,
    backgroundColor: t.color.bg.surface,
  },
  back:  { ...t.typography.body, color: t.color.brand.primary },
  title: { ...t.typography.h3, color: t.color.text.primary, flex: 1, textAlign: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: t.spacing['2xl'] },
  note: { ...t.typography.bodySm, color: t.color.text.muted },
  item: {
    backgroundColor: t.color.bg.surface,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.color.border.default,
    padding: t.spacing.base,
    marginBottom: t.spacing.md,
  },
  itemHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: t.spacing.sm },
  itemType: { ...t.typography.body, color: t.color.text.primary, fontWeight: '600', flexShrink: 1 },
  itemSummary: { ...t.typography.bodySm, color: t.color.text.secondary, marginTop: t.spacing.xs },
  itemFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: t.spacing.sm },
  chevron: { fontSize: 20, color: t.color.text.muted },
  date: { ...t.typography.caption, color: t.color.text.muted },
  badge: { borderRadius: t.radius.full, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { ...t.typography.caption, fontWeight: '600' },
  detailHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: t.spacing.sm },
  detailType: { ...t.typography.h3, color: t.color.text.primary, flexShrink: 1 },
  card: {
    backgroundColor: t.color.bg.surface,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.color.border.default,
    padding: t.spacing.base,
    marginTop: t.spacing.md,
  },
  sectionTitle: { ...t.typography.caption, color: t.color.text.muted, fontWeight: '600', marginBottom: t.spacing.sm, textTransform: 'uppercase' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.md, paddingVertical: 6 },
  rowLabel: { ...t.typography.bodySm, color: t.color.text.muted },
  rowValue: { ...t.typography.bodySm, color: t.color.text.primary, fontWeight: '500', flexShrink: 1, textAlign: 'right' },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    backgroundColor: t.color.brand.primary,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
  },
  userText: { ...t.typography.bodySm, color: '#FFFFFF' },
  bubbleDate: { ...t.typography.caption, color: t.color.text.muted, textAlign: 'right', marginTop: 4 },
  expertBubble: {
    alignSelf: 'flex-start',
    maxWidth: '85%',
    backgroundColor: t.color.bg.surface,
    borderWidth: 1,
    borderColor: t.color.border.default,
    borderRadius: 18,
    borderBottomLeftRadius: 4,
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.md,
    marginBottom: t.spacing.sm,
  },
  expertText: { ...t.typography.bodySm, color: t.color.text.secondary, lineHeight: 20 },
  priceBox: {
    backgroundColor: t.color.success.bg,
    borderRadius: t.radius.lg,
    padding: t.spacing.base,
    alignItems: 'center',
  },
  priceCaption: { ...t.typography.caption, color: t.color.text.muted },
  price: { fontSize: 32, fontWeight: '800', color: t.color.success.default, marginTop: 4 },
  composer: {
    borderTopWidth: 1,
    borderTopColor: t.color.border.divider,
    backgroundColor: t.color.bg.surface,
    paddingHorizontal: t.spacing.base,
    paddingTop: t.spacing.sm,
  },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: t.spacing.sm },
  composerInput: {
    flex: 1,
    maxHeight: 100,
    minHeight: 40,
    borderWidth: 1,
    borderColor: t.color.border.default,
    borderRadius: t.radius.lg,
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    ...t.typography.bodySm,
    color: t.color.text.primary,
  },
  sendButton: {
    backgroundColor: t.color.brand.primary,
    borderRadius: t.radius.lg,
    paddingHorizontal: t.spacing.md,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: { backgroundColor: t.color.border.strong },
  sendButtonText: { ...t.typography.bodySm, color: '#FFFFFF', fontWeight: '600' },
  composerFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  composerHint: { ...t.typography.caption, color: t.color.text.muted },
  composerError: { ...t.typography.caption, color: t.color.danger.default, marginTop: 4 },
  composerSuccess: { ...t.typography.caption, color: t.color.success.default, marginTop: 4 },
  composerNote: { ...t.typography.caption, color: t.color.text.muted, textAlign: 'center', paddingVertical: t.spacing.sm },
});
