import { useEffect, useRef } from 'react';
import { useCarSelector } from './useCarSelector';
import { useFuelForm, EMPTY_FORM } from './useFuelForm';
import { useFuelRecords } from './useFuelRecords';

export const useFuel = (initialCarId?: string, initialTs?: number) => {
  const carSelector = useCarSelector(initialCarId, initialTs);
  const fuelForm    = useFuelForm();
  const fuelRecords = useFuelRecords(
    carSelector.selectedCarId,
    (previousKm) => fuelForm.updateField('previousKm', previousKm),
    () => fuelForm.resetForm(),
  );

  // Araç değişince kayıtları yükle, formu sıfırla
  useEffect(() => {
    if (!carSelector.selectedCarId) {
      fuelForm.resetForm();
      return;
    }
    fuelRecords.loadRecordsForCar(carSelector.selectedCarId);
    fuelForm.resetForm();
    fuelRecords.setFilter('last5');
  }, [carSelector.selectedCarId]);

  // Kaydetme sürerken ikinci dokunuş aynı dolumu iki kez yazmasın.
  const savingRef = useRef(false);
  const handleCalculateAndSave = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      // Eksik/hatalı girişte form silinmesin; yalnızca kayıt başarılıysa sıfırla.
      const saved = await fuelRecords.handleCalculateAndSave(fuelForm.record);
      // Önceki km, kayıtlar yeniden yüklenirken en yüksek km'ye ayarlandı; onu koru
      // (geriye tarihli bir kayıt girildiyse onun km'si "önceki km" olmasın).
      if (saved) fuelForm.setRecord(prev => ({ ...EMPTY_FORM, previousKm: prev.previousKm }));
    } finally {
      savingRef.current = false;
    }
  };

  return {
    // Araç
    cars:          carSelector.cars,
    selectedCar:   carSelector.selectedCar,
    selectedCarId: carSelector.selectedCarId,
    loadingCars:   carSelector.loadingCars,
    handleSelectCar: carSelector.handleSelectCar,
    // Form
    record:              fuelForm.record,
    updateField:         fuelForm.updateField,
    handleReceiptScanned: fuelForm.handleReceiptScanned,
    // Kayıtlar
    history:              fuelRecords.history,
    filteredHistory:      fuelRecords.filteredHistory,
    filter:               fuelRecords.filter,
    setFilter:            fuelRecords.setFilter,
    analysis:             fuelRecords.analysis,
    pendingAnalysis:      fuelRecords.pendingAnalysis,
    handleCalculateAndSave,
    handleDeleteRecord:   fuelRecords.handleDeleteRecord,
  };
};