import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Alert, BackHandler } from 'react-native';
import { useRoute, RouteProp, useFocusEffect } from '@react-navigation/native';
import { useMaintenance } from '../../hooks/useMaintenance';
import { useMaintenanceReminders } from '../../hooks/useMaintenanceReminders';
import { MaintenanceRecord } from '../../types';
import { MainTabParamList } from '../../navigation/types';
import { confirmKmJump } from '../../utils/kmGuard';
import { CarListView } from './CarListView';
import { CarDetailsView } from './CarDetailsView';
import { SelectionModal } from './components/SelectionModal';
import { RecordDetailModal } from './components/RecordDetailModal';

type MaintenanceRouteProp = RouteProp<MainTabParamList, 'Araç Yönetimi'>;

export default function MaintenanceScreen() {
  const route = useRoute<MaintenanceRouteProp>();
  const maintenance = useMaintenance();
  const reminders   = useMaintenanceReminders();

  const {
    cars, selectedCar, setSelectedCar,
    handleUpdateRecord,
    brands, models, loading,
    setBrand, setModel, setYear,
    setRecordType, loadModels,
    modalType, setModalType,
    recordType, recordDate, recordKm,
    setRecordNextKm, setRecordNextDate,
    ...restMaintenance
  } = maintenance;

  // Ana Sayfa'daki "yaklaşan bakım" uyarısından belirli bir carId+ts ile
  // gelindiyse, araç listesi yüklenince o aracı otomatik aç — bkz.
  // useCarSelector.ts'teki aynı tek-seferlik (ts bazlı) desen.
  const consumedTsRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    const { carId, ts } = route.params || {};
    if (carId === undefined || ts === undefined || consumedTsRef.current === ts) return;
    const car = cars.find(c => c.id === carId);
    if (car) {
      consumedTsRef.current = ts;
      setSelectedCar(car);
    }
  }, [route.params, cars]);

  // Araç detayından çıkarken yarım kalmış işlem formu da kapanıp temizlenir;
  // yoksa başka bir araca girince önceki aracın yarım formu açık görünüyordu.
  const leaveCar = useCallback(() => {
    restMaintenance.resetForm();
    setSelectedCar(null);
  }, [restMaintenance.resetForm, setSelectedCar]);

  // Android geri tuşu: önce açık formu kapatır, sonra araç listesine döner.
  // Eskiden doğrudan Ana Sayfa sekmesine atlıyor, yazılanlar kayboluyordu.
  const backState = useRef({ form: false, car: false, carForm: false });
  backState.current = {
    form: restMaintenance.showRecordForm,
    car: !!selectedCar,
    carForm: maintenance.showCarForm,
  };
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const st = backState.current;
      if (st.car && st.form) { restMaintenance.setShowRecordForm(false); return true; }
      if (st.car) { leaveCar(); return true; }
      if (st.carForm) { maintenance.setShowCarForm(false); return true; }
      return false;
    });
    return () => sub.remove();
  }, [leaveCar]));

  const [detailRecord,   setDetailRecord]   = useState<MaintenanceRecord | null>(null);
  const [isEditing,      setIsEditing]      = useState(false);
  const [editType,       setEditType]       = useState('');
  const [editDate,       setEditDate]       = useState('');
  const [editNextDate,   setEditNextDate]   = useState('');
  const [editKm,         setEditKm]         = useState('');
  const [editNextKm,     setEditNextKm]     = useState('');
  const [editNote,       setEditNote]       = useState('');
  const [editPrice,      setEditPrice]      = useState('');

  const carName = selectedCar
    ? selectedCar.nickname || `${selectedCar.brand} ${selectedCar.model}`
    : '';

  const openDetail = (record: MaintenanceRecord) => {
    setDetailRecord(record);
    setEditType(record.type);
    setEditDate(record.date);
    setEditNextDate(record.nextDate || '');
    setEditKm(record.km);
    setEditNextKm(record.nextKm || '');
    setEditNote(record.note || '');
    setEditPrice(record.price || '');
    setIsEditing(false);
  };

  // Kaydetme sürerken ikinci dokunuş aynı kaydı (ve hatırlatıcılarını) iki kez oluşturmasın.
  const savingRef = useRef(false);
  const handleAddRecordWithReminder = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try { await addRecordWithReminder(); } finally { savingRef.current = false; }
  };

  const addRecordWithReminder = async () => {
    // Önce zorunlu alan doğrulaması: geçmezse kimliği null döner ve buradan
    // çıkarız — hatırlatıcı KURULMADAN önce doğrulanmış olur. Eskiden doğrulama
    // hatırlatıcı kurulduktan sonra yapılıyordu; kaydedilmeyen (hatalı) bir
    // girişte bile "hayalet" alarm oluşuyordu.
    const recordId = restMaintenance.validateNewRecord();
    if (!recordId) return;

    // Hatırlatıcılar kurulmadan önce: aşırı büyük km atlamasında onay iste.
    if (selectedCar && !(await confirmKmJump(selectedCar.id, parseInt(recordKm, 10)))) return;

    const { nextDate, nextKm } = await reminders.scheduleForRecord(
      recordId, carName, recordType, recordDate, recordKm,
      restMaintenance.recordNextDate,
      restMaintenance.recordNextKm,
    );
    if (nextDate) setRecordNextDate(nextDate);
    if (nextKm)   setRecordNextKm(nextKm);
    await restMaintenance.handleAddRecord(recordId, nextDate, nextKm);
  };

  const handleSaveEdit = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try { await saveEdit(); } finally { savingRef.current = false; }
  };

  const saveEdit = async () => {
    if (!detailRecord) return;
    if (!editType || !editDate || !editKm) {
      Alert.alert('Hata', 'Tür, tarih ve kilometre zorunludur.');
      return;
    }

    // Düzenlemede de fazladan basılmış bir rakam km takibini bozmasın.
    if (selectedCar && editKm !== detailRecord.km && !(await confirmKmJump(selectedCar.id, parseInt(editKm, 10)))) return;

    // Hatırlatmayı etkileyen hiçbir alan değişmediyse yeniden kurmaya gerek yok
    // — hem gereksiz "ticari araç mı?" sorusunu tekrarlamaz hem de eskiden her
    // "Kaydet" basışında (değişiklik olsun olmasın) hatırlatmaların çoğalmasına
    // yol açan asıl sebebi ortadan kaldırır.
    const remindableFieldsChanged =
      editType !== detailRecord.type ||
      editDate !== detailRecord.date ||
      editKm   !== detailRecord.km ||
      editNextDate !== (detailRecord.nextDate || '') ||
      editNextKm   !== (detailRecord.nextKm   || '');

    let nextDate = editNextDate;
    let nextKm   = editNextKm;
    if (remindableFieldsChanged) {
      const result = await reminders.scheduleForUpdate(
        detailRecord.id, carName, editType, editDate, editKm, editNextDate, editNextKm,
      );
      nextDate = result.nextDate;
      nextKm   = result.nextKm;
    }

    await handleUpdateRecord({
      ...detailRecord,
      type:     editType,
      date:     editDate,
      nextDate: nextDate || undefined,
      km:       editKm,
      nextKm:   nextKm   || undefined,
      note:     editNote  || undefined,
      price:    editPrice || undefined,
    });
    setDetailRecord(null);
  };

  return (
    <View style={{ flex: 1 }}>
      {selectedCar ? (
        <CarDetailsView
          {...restMaintenance}
          setSelectedCar={car => (car ? setSelectedCar(car) : leaveCar())}
          recordType={recordType}
          recordDate={recordDate}
          recordKm={recordKm}
          setRecordNextKm={setRecordNextKm}
          setRecordNextDate={setRecordNextDate}
          selectedCar={selectedCar}
          setModalType={setModalType}
          openDetail={openDetail}
          handleAddRecord={handleAddRecordWithReminder}
          handleUpdatePlate={maintenance.handleUpdatePlate}
        />
      ) : (
        <CarListView {...maintenance} />
      )}

      <SelectionModal
        modalType={modalType}
        setModalType={setModalType}
        loading={loading}
        brands={brands}
        models={models}
        setBrand={setBrand}
        setModel={setModel}
        setYear={setYear}
        setRecordType={setRecordType}
        loadModels={loadModels}
      />

      <RecordDetailModal
        detailRecord={detailRecord}
        setDetailRecord={setDetailRecord}
        isEditing={isEditing}
        setIsEditing={setIsEditing}
        editType={editType}       setEditType={setEditType}
        editDate={editDate}       setEditDate={setEditDate}
        editNextDate={editNextDate} setEditNextDate={setEditNextDate}
        editKm={editKm}           setEditKm={setEditKm}
        editNextKm={editNextKm}   setEditNextKm={setEditNextKm}
        editNote={editNote}       setEditNote={setEditNote}
        editPrice={editPrice}     setEditPrice={setEditPrice}
        handleSaveEdit={handleSaveEdit}
      />
    </View>
  );
}