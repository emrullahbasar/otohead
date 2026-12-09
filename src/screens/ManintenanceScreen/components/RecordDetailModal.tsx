import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  Pressable,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import DateTimePicker from '@react-native-community/datetimepicker';

// iOS'ta tarih seçici bu pencerenin ÜSTÜNE ikinci bir modal olarak açılınca
// (iç içe modal) arkada kalıyor/takılıyordu — iOS'ta takvim pencerenin içinde,
// alanın hemen altında açılır. Android'de yerel tarih penceresi sorunsuz.
const IS_IOS = Platform.OS === 'ios';
import { styles } from '../styles';
import { MaintenanceRecord } from '../../../types';
import { KM_INTERVALS } from '../../../notifications';
import {
  parseWholeNumberInput, formatWholeNumberDisplay,
  parseAmountInput, formatAmountDisplay,
} from '../../../utils/numberFormat';

// Km gibi tam sayı alanları için (yalnızca rakam; nokta/virgül ayıklanır, tr-TR
// binlik nokta ile gösterilir — kartlarla aynı biçim). İsimler geriye dönük
// uyumluluk için korunuyor, birçok ekran burdan import ediyor.
export const formatNumber = formatWholeNumberDisplay;
export const parseNumber  = parseWholeNumberInput;

// Ücret gibi ondalıklı alanlar için (virgül ondalık, nokta binlik — Türkçe kural).
export const formatAmount = formatAmountDisplay;
export const parseAmount  = parseAmountInput;

export const parseDateString = (dateStr: string): Date => {
  if (!dateStr) return new Date();
  const parts = dateStr.split('.');
  if (parts.length === 3) {
    const d = new Date(
      parseInt(parts[2], 10),
      parseInt(parts[1], 10) - 1,
      parseInt(parts[0], 10),
    );
    if (!isNaN(d.getTime())) return d;
  }
  return new Date();
};

// Bozuk/boş metinde bugüne düşmeyen sürüm (kaydırma hesabında yanlış fark çıkmasın).
const parseStrictDate = (s?: string): Date | null => {
  const p = (s || '').split('.');
  if (p.length !== 3) return null;
  const d = new Date(parseInt(p[2], 10), parseInt(p[1], 10) - 1, parseInt(p[0], 10));
  return isNaN(d.getTime()) ? null : d;
};

export const formatDateToString = (date: Date): string => {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}.${month}.${year}`;
};

interface Props {
  detailRecord: MaintenanceRecord | null;
  setDetailRecord: (val: MaintenanceRecord | null) => void;
  isEditing: boolean;
  setIsEditing: (val: boolean) => void;
  editType: string;     setEditType: (val: string) => void;
  editDate: string;     setEditDate: (val: string) => void;
  editNextDate: string; setEditNextDate: (val: string) => void;
  editKm: string;       setEditKm: (val: string) => void;
  editNextKm: string;   setEditNextKm: (val: string) => void;
  editNote: string;     setEditNote: (val: string) => void;
  editPrice: string;    setEditPrice: (val: string) => void;
  handleSaveEdit: () => void;
}

export const RecordDetailModal = ({
  detailRecord,
  setDetailRecord,
  isEditing,
  setIsEditing,
  editType,     setEditType,
  editDate,     setEditDate,
  editNextDate, setEditNextDate,
  editKm,       setEditKm,
  editNextKm,   setEditNextKm,
  editNote,     setEditNote,
  editPrice,    setEditPrice,
  handleSaveEdit,
}: Props) => {
  const [showEditDatePicker, setShowEditDatePicker] = useState(false);
  const [showEditNextDatePicker, setShowEditNextDatePicker] = useState(false);
  // Kullanıcı "sonraki" alanlarını elle değiştirdi mi? Değiştirmediyse km/tarih
  // düzeltildiğinde sonraki değerler aynı farkla birlikte kayar (eskiden eski
  // sonraki km/tarih "kullanıcı girdisi" sanılıp aynen korunuyordu).
  const [nextKmTouched,   setNextKmTouched]   = useState(false);
  const [nextDateTouched, setNextDateTouched] = useState(false);
  useEffect(() => {
    setNextKmTouched(false);
    setNextDateTouched(false);
  }, [detailRecord?.id, isEditing]);

  const handleKmChange = (text: string) => {
    const km = parseNumber(text);
    setEditKm(km);
    if (nextKmTouched || !detailRecord?.nextKm) return;
    const oldKm = parseInt(detailRecord.km, 10), oldNext = parseInt(detailRecord.nextKm, 10), newKm = parseInt(km, 10);
    if (Number.isFinite(oldKm) && Number.isFinite(oldNext) && Number.isFinite(newKm) && newKm > 0) {
      setEditNextKm(String(oldNext + (newKm - oldKm)));
    }
  };

  const handleDateConfirm = (date: Date) => {
    setEditDate(formatDateToString(date));
    setShowEditDatePicker(false);
    if (nextDateTouched || !detailRecord?.nextDate) return;
    const oldDate = parseStrictDate(detailRecord.date), oldNext = parseStrictDate(detailRecord.nextDate);
    if (!oldDate || !oldNext) return;
    const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    shifted.setDate(shifted.getDate() + Math.round((oldNext.getTime() - oldDate.getTime()) / 86400000));
    setEditNextDate(formatDateToString(shifted));
  };

  const kmRef = useRef<TextInput>(null);
  const nextKmRef = useRef<TextInput>(null);
  const noteRef = useRef<TextInput>(null);
  const priceRef = useRef<TextInput>(null);

  if (!detailRecord) return null;

  // Düzenlemede tür değiştirildiyse (ör. Periyodik Bakım → Muayene) alanlar
  // yeni türe göre gösterilsin — interval'deki gibi editType öncelikli.
  const currentType = editType || detailRecord.type;
  const isDateType =
    currentType === 'Muayene' ||
    currentType === 'Sigorta' ||
    currentType === 'Kasko';

  const interval = KM_INTERVALS[editType || detailRecord.type];

  return (
    <Modal
      visible={!!detailRecord}
      transparent
      animationType="fade"
      onRequestClose={() => {
        // Android'de donanım "Geri" tuşu — düzenleme modundaysa "Vazgeç" gibi
        // davranır (değişiklikleri at, görünüm moduna dön); değilse pencereyi kapatır.
        if (isEditing) {
          setEditType(detailRecord.type);
          setEditDate(detailRecord.date);
          setEditNextDate(detailRecord.nextDate || '');
          setEditKm(detailRecord.km);
          setEditNextKm(detailRecord.nextKm || '');
          setEditNote(detailRecord.note || '');
          setEditPrice(detailRecord.price || '');
          setIsEditing(false);
        } else {
          setDetailRecord(null);
        }
      }}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.detailOverlay}>
          <View style={styles.detailBox}>

            <View style={styles.detailHeader}>
              <Text style={styles.detailType}>
                {isEditing ? 'Düzenle' : detailRecord.type}
              </Text>
              <Pressable onPress={() => { setDetailRecord(null); setIsEditing(false); }}>
                <Text style={styles.detailClose}>✕</Text>
              </Pressable>
            </View>

            <ScrollView
              style={styles.detailContent}
              contentContainerStyle={{ paddingBottom: 24 }}
              keyboardShouldPersistTaps="handled"
              // iOS numeric/decimal klavyede Bitti tuşu yok; kullanıcı klavyeyi kaydırarak kapatabilsin.
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
            >
              {isEditing ? (
                <>
                  <Text style={styles.detailLabel}>İŞLEM TÜRÜ</Text>
                  <TextInput
                    style={styles.detailInput}
                    value={editType}
                    onChangeText={setEditType}
                    returnKeyType="next"
                    onSubmitEditing={() => noteRef.current?.focus()}
                    blurOnSubmit={false}
                    placeholderTextColor="#868686"
                  />

                  <Text style={styles.detailLabel}>TARİH</Text>
                  <Pressable
                    style={styles.detailInput}
                    onPress={() => { Keyboard.dismiss(); setShowEditNextDatePicker(false); setShowEditDatePicker(v => (IS_IOS ? !v : true)); }}
                  >
                    <Text style={{ color: editDate ? '#050404' : '#ff0000' }}>
                      {editDate || 'Tarih Seçin'}
                    </Text>
                  </Pressable>
                  {IS_IOS && showEditDatePicker && (
                    <DateTimePicker
                      value={parseDateString(editDate)}
                      maximumDate={new Date()}
                      mode="date"
                      display="inline"
                      locale="tr-TR"
                      themeVariant="light"
                      onChange={(_e, d) => { if (d) handleDateConfirm(d); }}
                    />
                  )}

                  {(isDateType || !!editNextDate) && (
                    <>
                      <Text style={styles.detailLabel}>{isDateType ? 'HATIRLATMA TARİHİ' : 'SONRAKİ TARİH'}</Text>
                      <Pressable
                        style={styles.detailInput}
                        onPress={() => { Keyboard.dismiss(); setShowEditDatePicker(false); setShowEditNextDatePicker(v => (IS_IOS ? !v : true)); }}
                      >
                        <Text style={{ color: editNextDate ? '#050404' : '#ff0000' }}>
                          {editNextDate || 'Hatırlatma Tarihi Seçin'}
                        </Text>
                      </Pressable>
                      {IS_IOS && showEditNextDatePicker && (
                        <DateTimePicker
                          value={parseDateString(editNextDate)}
                          minimumDate={editDate ? parseDateString(editDate) : undefined}
                          mode="date"
                          display="inline"
                          locale="tr-TR"
                          themeVariant="light"
                          onChange={(_e, d) => {
                            if (!d) return;
                            setNextDateTouched(true);
                            setEditNextDate(formatDateToString(d));
                            setShowEditNextDatePicker(false);
                          }}
                        />
                      )}
                    </>
                  )}

                  <Text style={styles.detailLabel}>KİLOMETRE</Text>
                  <TextInput
                    ref={kmRef}
                    style={styles.detailInput}
                    value={formatNumber(editKm)}
                    onChangeText={handleKmChange}
                    keyboardType="numeric"
                    placeholderTextColor="#868686"
                    returnKeyType="next"
                    onSubmitEditing={() =>
                      interval ? nextKmRef.current?.focus() : noteRef.current?.focus()
                    }
                    blurOnSubmit={false}
                  />

                  {interval && (
                    <>
                      <Text style={styles.detailLabel}>SONRAKİ BAKIM KM</Text>
                      <TextInput
                        ref={nextKmRef}
                        style={styles.detailInput}
                        value={formatNumber(editNextKm)}
                        onChangeText={(t) => { setNextKmTouched(true); setEditNextKm(parseNumber(t)); }}
                        keyboardType="numeric"
                        placeholderTextColor="#868686"
                        returnKeyType="next"
                        onSubmitEditing={() => noteRef.current?.focus()}
                        blurOnSubmit={false}
                      />
                    </>
                  )}

                  <Text style={styles.detailLabel}>NOT</Text>
                  <TextInput
                    ref={noteRef}
                    style={styles.detailInput}
                    value={editNote}
                    onChangeText={setEditNote}
                    placeholderTextColor="#868686"
                    returnKeyType="next"
                    onSubmitEditing={() => priceRef.current?.focus()}
                    blurOnSubmit={false}
                  />

                  <Text style={styles.detailLabel}>ÜCRET (₺)</Text>
                  <TextInput
                    ref={priceRef}
                    style={styles.detailInput}
                    value={formatAmount(editPrice)}
                    onChangeText={(t) => setEditPrice(parseAmount(t))}
                    keyboardType="decimal-pad"
                    placeholderTextColor="#868686"
                    returnKeyType="done"
                  />
                </>
              ) : (
                <>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailRowLabel}>Tarih</Text>
                    <Text style={styles.detailRowValue}>{detailRecord.date}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailRowLabel}>Kilometre</Text>
                    <Text style={styles.detailRowValue}>{formatNumber(String(detailRecord.km))} km</Text>
                  </View>
                  {detailRecord.nextKm ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailRowLabel}>Sonraki bakım</Text>
                      <Text style={styles.detailRowValue}>{formatNumber(String(detailRecord.nextKm))} km</Text>
                    </View>
                  ) : null}
                  {detailRecord.nextDate ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailRowLabel}>Sonraki tarih</Text>
                      <Text style={styles.detailRowValue}>{detailRecord.nextDate}</Text>
                    </View>
                  ) : null}
                  {detailRecord.price ? (
                    <View style={styles.detailRow}>
                      <Text style={styles.detailRowLabel}>Ücret</Text>
                      <Text style={styles.detailRowValue}>{formatAmount(String(detailRecord.price))} ₺</Text>
                    </View>
                  ) : null}
                  {detailRecord.note ? (
                    <View style={styles.detailNoteBox}>
                      <Text style={styles.detailRowLabel}>Not</Text>
                      <Text style={styles.detailNote}>{detailRecord.note}</Text>
                    </View>
                  ) : null}
                </>
              )}
            </ScrollView>

            <View style={styles.detailActions}>
              {isEditing ? (
                <>
                  <Pressable style={styles.detailSaveBtn} onPress={handleSaveEdit}>
                    <Text style={styles.detailSaveBtnText}>Kaydet</Text>
                  </Pressable>
                  <Pressable
                    style={styles.detailCancelBtn}
                    onPress={() => {
                      // Yazılmış ama kaydedilmemiş değişiklikleri at, kayıtlı hale dön
                      // (eskiden "Vazgeç" alanları sıfırlamıyordu; tekrar Düzenle'ye
                      // girince yarım kalmış metinler öylece duruyordu).
                      setEditType(detailRecord.type);
                      setEditDate(detailRecord.date);
                      setEditNextDate(detailRecord.nextDate || '');
                      setEditKm(detailRecord.km);
                      setEditNextKm(detailRecord.nextKm || '');
                      setEditNote(detailRecord.note || '');
                      setEditPrice(detailRecord.price || '');
                      setIsEditing(false);
                    }}
                  >
                    <Text style={styles.detailCancelBtnText}>Vazgeç</Text>
                  </Pressable>
                </>
              ) : (
                <Pressable style={styles.detailEditBtn} onPress={() => setIsEditing(true)}>
                  <Text style={styles.detailEditBtnText}>Düzenle</Text>
                </Pressable>
              )}
            </View>

          </View>
        </View>
      </KeyboardAvoidingView>

      <DateTimePickerModal
        isVisible={!IS_IOS && showEditDatePicker}
        mode="date"
        date={parseDateString(editDate)}
        maximumDate={new Date()}
        display="inline"
        onConfirm={handleDateConfirm}
        onCancel={() => setShowEditDatePicker(false)}
        confirmTextIOS="Tamam"
        cancelTextIOS="Vazgeç"
        pickerContainerStyleIOS={{ backgroundColor: '#FFFFFF' }}
        textColor="#0D1520"
        isDarkModeEnabled={false}
      />

      <DateTimePickerModal
        isVisible={!IS_IOS && showEditNextDatePicker}
        mode="date"
        date={parseDateString(editNextDate)}
        minimumDate={editDate ? parseDateString(editDate) : undefined}
        display="inline"
        onConfirm={(date: Date) => {
          setNextDateTouched(true);
          setEditNextDate(formatDateToString(date));
          setShowEditNextDatePicker(false);
        }}
        onCancel={() => setShowEditNextDatePicker(false)}
        confirmTextIOS="Tamam"
        cancelTextIOS="Vazgeç"
        pickerContainerStyleIOS={{ backgroundColor: '#FFFFFF' }}
        textColor="#0D1520"
        isDarkModeEnabled={false}
      />
    </Modal>
  );
};