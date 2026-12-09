import React, { useCallback, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePickerModal from "react-native-modal-datetime-picker";
import { Car, MaintenanceRecord } from "../../types";
import { styles } from "./styles";
import { RecordCard } from "./components/RecordCard";
import { KM_INTERVALS } from "../../notifications";
import { getLatestKm, LatestKm } from "../../services/kmAlerts";
import {
  formatNumber,
  parseNumber,
  formatAmount,
  parseAmount,
  parseDateString,
  formatDateToString,
} from "./components/RecordDetailModal";
import { PlateBadge } from "./components/PlateBadge";
import { PlateEditModal } from "./components/PlateEditModal";
import { shareHistoryPdf, PdfUnavailableError } from "../../services/historyPdf";

interface Props {
  selectedCar:       Car;
  setSelectedCar:    (car: Car | null) => void;
  showRecordForm:    boolean;
  setShowRecordForm: (val: boolean) => void;
  recordType:        string;
  recordDate:        string;  setRecordDate:     (val: string) => void;
  recordKm:          string;  setRecordKm:       (val: string) => void;
  recordNextKm:      string;  setRecordNextKm:   (val: string) => void;
  recordNextDate:    string;  setRecordNextDate:  (val: string) => void;
  recordNote:        string;  setRecordNote:     (val: string) => void;
  recordPrice:       string;  setRecordPrice:    (val: string) => void;
  setModalType:      (val: "brand" | "model" | "year" | "recordType" | null) => void;
  handleAddRecord:   () => void;
  handleDeleteRecord:(id: string) => void;
  openDetail:        (record: MaintenanceRecord) => void;
  handleUpdatePlate: (car: Car, plate: string) => Promise<string | null>;
  resetForm:         () => void;
}

export const CarDetailsView = ({
  selectedCar, setSelectedCar,
  showRecordForm, setShowRecordForm,
  recordType,
  recordDate, setRecordDate,
  recordKm, setRecordKm,
  recordNextKm, setRecordNextKm,
  recordNextDate, setRecordNextDate,
  recordNote, setRecordNote,
  recordPrice, setRecordPrice,
  setModalType,
  handleAddRecord, handleDeleteRecord, openDetail,
  handleUpdatePlate,
  resetForm,
}: Props) => {
  const insets = useSafeAreaInsets();
  const [showDatePicker,     setShowDatePicker]     = useState(false);
  const [showNextDatePicker, setShowNextDatePicker] = useState(false);
  const [showPlateModal,     setShowPlateModal]     = useState(false);
  const [pdfBusy,            setPdfBusy]            = useState(false);

  const handleSharePdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      await shareHistoryPdf(selectedCar);
    } catch (e) {
      if (e instanceof PdfUnavailableError) {
        Alert.alert("Güncelleme gerekiyor", "PDF ile paylaşım uygulamanın yeni sürümüyle gelir. Lütfen OtoHead'i güncelleyin.");
      } else {
        Alert.alert("PDF oluşturulamadı", "Bakım geçmişi hazırlanırken bir sorun oluştu. Lütfen tekrar deneyin.");
      }
    } finally {
      setPdfBusy(false);
    }
  };

  // Aynı carId'ye ait yakıt + bakım kayıtlarındaki en yüksek km
  // Yakıt sekmesinden dönünce de güncellensin diye sekme odağına her girişte yenilenir.
  const [latestKm, setLatestKm] = useState<LatestKm | null>(null);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      getLatestKm(selectedCar.id)
        .then(v => { if (!cancelled) setLatestKm(v); })
        .catch(() => { if (!cancelled) setLatestKm(null); });
      return () => { cancelled = true; };
    }, [selectedCar.id, selectedCar.records]),
  );

  // Her türün EN SON kaydı için hedef km'ye kalan mesafe (eski kayıtlarda gösterilmez).
  const remainingById = useMemo(() => {
    const map: Record<string, number> = {};
    if (!latestKm) return map;
    const seenTypes = new Set<string>();
    for (const r of selectedCar.records) {          // en yeniden eskiye sıralı
      if (seenTypes.has(r.type)) continue;
      seenTypes.add(r.type);
      const next = parseInt(r.nextKm || '', 10);
      if (next > 0) map[r.id] = next - latestKm.km;
    }
    return map;
  }, [selectedCar.records, latestKm]);

  const kmRef     = useRef<TextInput>(null);
  const nextKmRef = useRef<TextInput>(null);
  const noteRef   = useRef<TextInput>(null);
  const priceRef  = useRef<TextInput>(null);

  const isDateType  = ["Muayene", "Sigorta", "Kasko"].includes(recordType);
  const interval    = KM_INTERVALS[recordType];
  const kmNow       = parseInt(recordKm, 10) || 0;

  return (
    <View style={{ flex: 1 }}>
      {/* Header — ScrollView dışında sabit kalır */}
      <KeyboardAvoidingView
        style={[styles.container, { flex: 1 }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={[styles.headerRow, { paddingTop: insets.top + 12 }]}>
          <Pressable onPress={() => setSelectedCar(null)} hitSlop={12} style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
            <Text style={styles.backButton}>← Araçlarım</Text>
          </Pressable>
          <View>
            <Text style={styles.headerCarName}>
              {selectedCar.nickname || `${selectedCar.brand} ${selectedCar.model}`}
            </Text>
            <Text style={styles.headerCarSub}>
              {/* Takma ad yoksa başlık zaten marka-model; tekrar etmesin. */}
              {selectedCar.nickname ? `${selectedCar.brand} ${selectedCar.model} • ${selectedCar.year}` : `${selectedCar.year} model`}
            </Text>
            <Pressable
              onPress={() => setShowPlateModal(true)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={selectedCar.plate ? 'Plakayı düzenle' : 'Plaka ekle'}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, alignSelf: 'flex-start' }}
            >
              {selectedCar.plate ? (
                <>
                  <PlateBadge plate={selectedCar.plate} />
                  <Text style={styles.plateAction}>Düzenle</Text>
                </>
              ) : (
                <Text style={styles.plateAction}>+ Plaka ekle</Text>
              )}
            </Pressable>
            {latestKm && (
              <Text style={styles.headerCarSub}>
                Son bilinen km: {latestKm.km.toLocaleString('tr-TR')} km · {latestKm.source} kaydı ({latestKm.date})
              </Text>
            )}
          </View>
        </View>

        <ScrollView
          style={styles.content}
          // Form açıkken ekstra alt pay: klavye açılınca son alanlar (Ücret,
          // Kaydet) klavyenin üstüne kaydırılabilsin.
          contentContainerStyle={{ paddingBottom: showRecordForm ? 160 : 40 }}
          keyboardShouldPersistTaps="handled"
          // iOS numeric/decimal klavyede Bitti tuşu yok; kullanıcı klavyeyi kaydırarak kapatabilsin.
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          {selectedCar.records.length === 0 && !showRecordForm && (
            <Text style={styles.empty}>Henüz işlem kaydı yok.</Text>
          )}

          {selectedCar.records.map(record => (
            <RecordCard
              key={record.id}
              record={record}
              onPress={openDetail}
              onDelete={handleDeleteRecord}
              remainingKm={remainingById[record.id]}
            />
          ))}

          {showRecordForm && (
            <View style={styles.form}>
              <Pressable
                style={styles.selector}
                onPress={() => setModalType("recordType")}
              >
                <Text style={recordType ? styles.selectorText : styles.selectorPlaceholder}>
                  {recordType || "İşlem türü seçin"}
                </Text>
                <Text style={styles.selectorArrow}>›</Text>
              </Pressable>

              <Pressable style={styles.input} onPress={() => setShowDatePicker(true)}>
                <Text style={{ color: recordDate ? "#020202" : "#616C7B" }}>
                  {recordDate || "İşlem tarihi seçin"}
                </Text>
              </Pressable>

              <TextInput
                ref={kmRef}
                style={styles.input}
                placeholder="Aracın Kilometresi"
                placeholderTextColor="#616C7B"
                value={formatNumber(recordKm)}
                onChangeText={t => setRecordKm(parseNumber(t))}
                keyboardType="numeric"
                returnKeyType="next"
                onSubmitEditing={() => interval ? nextKmRef.current?.focus() : noteRef.current?.focus()}
                blurOnSubmit={false}
              />

              {interval && (
                <>
                  <TextInput
                    ref={nextKmRef}
                    style={[styles.input, !recordNextKm && { marginBottom: 2 }]}
                    placeholder="Sonraki Bakım Km (İsteğe bağlı)"
                    placeholderTextColor="#616C7B"
                    value={formatNumber(recordNextKm)}
                    onChangeText={t => setRecordNextKm(parseNumber(t))}
                    keyboardType="numeric"
                    returnKeyType="next"
                    onSubmitEditing={() => noteRef.current?.focus()}
                    blurOnSubmit={false}
                  />
                  {!recordNextKm && (
                    <Text style={styles.fieldHint}>
                      {/* Bu aralık araca/parçaya göre büyük farklılık gösterebilir (ör. triger
                          zinciri 160-170 bin km'de değişebilirken kayış tipi çok daha erken
                          değişir) — bu yüzden kesin bir kural değil, yalnızca boş bırakılırsa
                          kullanılacak kaba bir varsayımdır; gerçek değeri biliniyorsa girilmeli. */}
                      {kmNow > 0
                        ? `Boş bırakılırsa kabaca ${formatNumber(String(kmNow + interval.km))} km olarak ayarlanır (işlem km'sine +${formatNumber(String(interval.km))} km, genel bir varsayımdır). Aracınız/parçanız için gerçek değeri biliyorsanız buraya girin. Ayrıca ${interval.years} yıl sonrası için tarih hatırlatıcısı kurulur.`
                        : `Boş bırakılırsa işlem kilometresine kabaca ${formatNumber(String(interval.km))} km eklenerek ayarlanır (genel bir varsayımdır, aracınız için gerçek değeri biliyorsanız girin). Ayrıca ${interval.years} yıl sonrası için tarih hatırlatıcısı kurulur.`}
                    </Text>
                  )}
                </>
              )}

              {isDateType && (
                <Pressable style={styles.input} onPress={() => setShowNextDatePicker(true)}>
                  <Text style={{ color: recordNextDate ? "#020202" : "#616C7B" }}>
                    {recordNextDate || `Sonraki ${recordType} tarihi (otomatik hesaplanır)`}
                  </Text>
                </Pressable>
              )}

              <TextInput
                ref={noteRef}
                style={styles.input}
                placeholder="Not (isteğe bağlı)"
                placeholderTextColor="#616C7B"
                value={recordNote}
                onChangeText={setRecordNote}
                returnKeyType="next"
                onSubmitEditing={() => priceRef.current?.focus()}
                blurOnSubmit={false}
              />

              <TextInput
                ref={priceRef}
                style={styles.input}
                placeholder="Ödenilen Ücret (isteğe bağlı)"
                placeholderTextColor="#616C7B"
                value={formatAmount(recordPrice)}
                onChangeText={t => setRecordPrice(parseAmount(t))}
                keyboardType="decimal-pad"
                returnKeyType="done"
              />

              <Pressable style={styles.button} onPress={handleAddRecord}>
                <Text style={styles.buttonText}>Kaydet</Text>
              </Pressable>
              <Pressable style={styles.cancelButton} onPress={resetForm}>
                <Text style={styles.cancelText}>İptal</Text>
              </Pressable>
            </View>
          )}

          {!showRecordForm && (
            <Pressable style={styles.button} onPress={() => setShowRecordForm(true)}>
              <Text style={styles.buttonText}>+ İşlem Ekle</Text>
            </Pressable>
          )}

          {!showRecordForm && selectedCar.records.length > 0 && (
            <>
              <Pressable
                style={({ pressed }) => [styles.pdfButton, pressed && { opacity: 0.7 }]}
                onPress={handleSharePdf}
                disabled={pdfBusy}
                accessibilityRole="button"
                accessibilityLabel="Bakım geçmişini PDF olarak paylaş"
              >
                {pdfBusy
                  ? <ActivityIndicator color="#0F2D52" />
                  : <Text style={styles.pdfButtonText}>Bakım Geçmişini PDF Olarak Paylaş</Text>}
              </Pressable>
              <Text style={styles.pdfHint}>Aracınızı satarken tüm bakım kayıtlarını OtoHead logolu tek bir belgeyle alıcıya gönderebilirsiniz.</Text>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <DateTimePickerModal
        isVisible={showDatePicker}
        mode="date"
        date={parseDateString(recordDate)}
        maximumDate={new Date()}
        display="inline"
        onConfirm={(date: Date) => { setRecordDate(formatDateToString(date)); setShowDatePicker(false); }}
        onCancel={() => setShowDatePicker(false)}
        confirmTextIOS="Tamam"
        cancelTextIOS="Vazgeç"
        pickerContainerStyleIOS={{ backgroundColor: "#FFFFFF" }}
        textColor="#0D1520"
        isDarkModeEnabled={false}
      />

      <DateTimePickerModal
        isVisible={showNextDatePicker}
        mode="date"
        date={parseDateString(recordNextDate)}
        minimumDate={recordDate ? parseDateString(recordDate) : undefined}
        display="inline"
        onConfirm={(date: Date) => { setRecordNextDate(formatDateToString(date)); setShowNextDatePicker(false); }}
        onCancel={() => setShowNextDatePicker(false)}
        confirmTextIOS="Tamam"
        cancelTextIOS="Vazgeç"
        pickerContainerStyleIOS={{ backgroundColor: "#FFFFFF" }}
        textColor="#0D1520"
        isDarkModeEnabled={false}
      />

      <PlateEditModal
        visible={showPlateModal}
        currentPlate={selectedCar.plate}
        onClose={() => setShowPlateModal(false)}
        onSave={plate => handleUpdatePlate(selectedCar, plate)}
      />
    </View>
  );
};