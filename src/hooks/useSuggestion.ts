import { useState, useCallback, useEffect, useRef } from 'react';
import { useSuggestionForm, SuggestionField } from './useSuggestionForm';
import { useSuggestionStatus } from './useSuggestionStatus';
import { submitSuggestion, syncPushToken } from '../services/suggestionApi';
import { fetchBrands } from '../services/carApi';

export const FUEL_TYPES  = ['Benzin', 'Dizel', 'LPG', 'Hybrid', 'Elektrik', 'Fark Etmez'];
export const GEAR_TYPES  = ['Manuel', 'Otomatik', 'Fark Etmez'];
export const CASE_TYPES  = ['Sedan', 'Hatchback', 'Station Wagon', 'MPV', 'SUV', 'Cabrio', 'Coupe', 'Pick-up', 'Fark Etmez'];

export type { ModalType } from './useSuggestionForm';

export const useSuggestion = () => {
  const formHook   = useSuggestionForm();
  const statusHook = useSuggestionStatus();

  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const [errorField, setErrorField] = useState<SuggestionField | null>(null);
  const [errorSeq,   setErrorSeq]   = useState(0);
  const errorFieldRef = useRef<SuggestionField | null>(null);
  errorFieldRef.current = errorField;
  // Kullanıcı hatalı alanı düzeltmeye başlayınca uyarı kalkar.
  const clearErrorFor = useCallback((field: SuggestionField) => {
    if (errorFieldRef.current === field) { setErrorField(null); setError(''); }
  }, []);
  // Marka listesi Araç Yönetimi'ndeki aynı yerel veriden (cars.json) gelir —
  // uzman ekibin uğraşmayacağı markalar en baştan elenebilsin diye eklendi.
  const [brands,  setBrands]  = useState<string[]>([]);
  useEffect(() => { fetchBrands().then(setBrands).catch(() => {}); }, []);

  const handleSearch = useCallback(async () => {
    setError('');
    setErrorField(null);
    const validationError = formHook.validate();
    if (validationError) {
      setError(validationError.message);
      setErrorField(validationError.field);
      setErrorSeq(n => n + 1);
      return;
    }
    if (!statusHook.clientId) { setError('Sistem hazırlanıyor, lütfen bekleyin.'); return; }

    setLoading(true);
    try {
      const payload = formHook.buildPayload(statusHook.clientId);
      await submitSuggestion(payload);
      statusHook.setSubmitted(true);
      statusHook.markSubmitted();
      syncPushToken();
      formHook.resetForm();
      statusHook.checkedRef.current = false;
      // Gönderim başarılı; durum sorgusu arka planda çalışır (eski/yavaş bir
      // sorgu varsa onu geçersiz kılar), başarısız olursa hata gösterilmez.
      statusHook.forceCheck();
    } catch (err: any) {
      statusHook.markUncertain();
      setError(err?.message || 'İstek gönderilemedi.');
      // Sunucuda zaten bekleyen bir istek varsa ekran gerçek durumu göstersin.
      if (String(err?.message).includes('Zaten')) statusHook.forceCheck();
    } finally {
      setLoading(false);
    }
  }, [formHook, statusHook]);

  return {
    // Form
    name:     formHook.form.name,     setName:     (v: string)   => formHook.updateField('name', v),
    budget:   formHook.form.budget,   setBudget:   (v: string)   => { formHook.updateField('budget', v);   clearErrorFor('budget'); },
    yearMin:  formHook.form.yearMin,  setYearMin:  (v: string)   => { formHook.updateField('yearMin', v);  clearErrorFor('years'); },
    yearMax:  formHook.form.yearMax,  setYearMax:  (v: string)   => { formHook.updateField('yearMax', v);  clearErrorFor('years'); },
    brand:    formHook.form.brand,    setBrand:    (v: string[]) => { formHook.updateField('brand', v);    clearErrorFor('brand'); },
    brands,
    caseType: formHook.form.caseType, setCaseType: (v: string[]) => { formHook.updateField('caseType', v); clearErrorFor('caseType'); },
    fuel:     formHook.form.fuel,     setFuel:     (v: string[]) => { formHook.updateField('fuel', v);     clearErrorFor('fuel'); },
    gear:     formHook.form.gear,     setGear:     (v: string[]) => { formHook.updateField('gear', v);     clearErrorFor('gear'); },
    extra:    formHook.form.extra,    setExtra:    (v: string)   => { formHook.updateField('extra', v);    clearErrorFor('extra'); },
    touched:      formHook.touched,
    modalType:    formHook.modalType,
    setModalType: formHook.setModalType,
    // Status
    clientId:      statusHook.clientId,
    suggestion:    statusHook.suggestion,
    checkingStatus: statusHook.checkingStatus,
    statusError:   statusHook.statusError,
    submitted:     statusHook.submitted,
    checkStatus:   statusHook.checkStatus,
    forceCheck:    statusHook.forceCheck,
    checkOnMount:  statusHook.checkOnMount,
    resetSubmitted: statusHook.resetStatus,
    cancelling:    statusHook.cancelling,
    cancelPending: statusHook.cancelPending,
    // Search
    loading,
    error,
    errorField,
    errorSeq,
    handleSearch,
  };
};