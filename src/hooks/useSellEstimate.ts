import { useState, useCallback, useEffect, useRef } from 'react';
import { getClientId, getConfig, setConfig } from '../services/database';
import { fetchBrands, fetchModels } from '../services/carApi';
import {
  submitSellEstimate,
  syncPushToken,
  checkSellEstimate,
  markAsSeen,
  cancelSellEstimate,
  SellEstimateResult,
  SellEstimateRequest,
  SellPanels,
  SellPanelKey,
  SellPanelStatus,
  SellGear,
  SellSunroof,
  SELL_PANEL_KEYS,
} from '../services/suggestionApi';

// Doğrulama hatasının ait olduğu alan — form bu alanı kırmızıyla işaretler ve
// ekran o alana kayar (bkz. useScrollToField).
export type SellField = 'brand' | 'model' | 'pkg' | 'year' | 'km' | 'gear' | 'sunroof';

const CACHE_KEY = 'lastSellEstimate';
const DISMISSED_KEY = 'dismissedSellEstimate';
const UNCERTAIN = 'BELIRSIZ';

// Dokunulmamış bir parça "Orijinal" sayılır (kullanıcı sadece değişen/boyalı
// olanları işaretler) — bkz. SellEstimateForm.tsx.
const DEFAULT_PANELS: SellPanels = SELL_PANEL_KEYS.reduce((acc, key) => {
  acc[key] = 'Orijinal';
  return acc;
}, {} as SellPanels);

const NO_RESULT: SellEstimateResult = {
  status: 'YOK', price: null, requestId: null, name: null, brand: null, model: null,
  package: null, year: null, km: null, panels: null, heavyDamage: false, createdAt: null,
};

const persist = (result: SellEstimateResult) => {
  setConfig(CACHE_KEY, result.status === 'YOK' ? 'YOK' : JSON.stringify(result)).catch(() => {});
};

export const useSellEstimate = () => {
  const [clientId,       setClientId]       = useState('');
  const [name,           setName]           = useState('');
  const [brand,          setBrand]          = useState('');
  const [model,          setModel]          = useState('');
  const [pkg,            setPkg]            = useState('');
  const [year,           setYear]           = useState('');
  const [km,             setKm]             = useState('');
  const [panels,         setPanels]         = useState<SellPanels>(DEFAULT_PANELS);
  const [heavyDamage,    setHeavyDamage]    = useState(false);
  const [gear,           setGear]           = useState<SellGear | ''>('');
  const [sunroof,        setSunroof]        = useState<SellSunroof | ''>('');
  const [brands,         setBrands]         = useState<string[]>([]);
  const [models,         setModels]         = useState<string[]>([]);
  const [loadingModels,  setLoadingModels]  = useState(false);
  const [modalType,      setModalType]      = useState<'brand' | 'model' | 'year' | null>(null);
  const [loading,        setLoading]        = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusError,    setStatusError]    = useState('');
  const [error,          setError]          = useState('');
  const [errorField,     setErrorField]     = useState<SellField | null>(null);
  const [errorSeq,       setErrorSeq]       = useState(0);
  const errorFieldRef = useRef<SellField | null>(null);
  errorFieldRef.current = errorField;
  const [submitted,      setSubmitted]      = useState(false);
  const [result,         setResult]         = useState<SellEstimateResult | null>(null);
  const [cancelling,     setCancelling]     = useState(false);
  const checkedRef  = useRef(false);
  const seqRef      = useRef(0);
  const inFlightRef = useRef(false);
  const resultRef   = useRef<SellEstimateResult | null>(null);
  resultRef.current = result;
  const knownNoneRef  = useRef(false);
  const cacheReadyRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => { fetchBrands().then(setBrands).catch(() => {}); }, []);

  const loadModels = useCallback((selectedBrand: string) => {
    setLoadingModels(true);
    fetchModels(selectedBrand)
      .then(setModels)
      .catch(() => setModels([]))
      .finally(() => setLoadingModels(false));
  }, []);

  useEffect(() => {
    getClientId().then(setClientId).catch(() => {});
    cacheReadyRef.current = getConfig(CACHE_KEY).then(raw => {
      if (!raw || raw === 'YOK') { knownNoneRef.current = true; return; }
      if (raw === UNCERTAIN) return;
      try {
        const cached = JSON.parse(raw) as SellEstimateResult;
        setResult(prev => prev ?? cached);
      } catch {
        // bozuk önbelleği yok say
      }
    }).catch(() => {});
  }, []);

  const applyDismissed = async (data: SellEstimateResult): Promise<SellEstimateResult> => {
    if (data.status !== 'GÖRÜLDÜ' && data.status !== 'HAZIR') return data;
    const dismissed = await getConfig(DISMISSED_KEY).catch(() => null);
    return dismissed && data.requestId === dismissed ? NO_RESULT : data;
  };

  const runCheck = useCallback(async (force: boolean) => {
    if (!clientId) return;
    if (inFlightRef.current && !force) return;
    inFlightRef.current = true;
    const seq = ++seqRef.current;
    setCheckingStatus(true);
    setStatusError('');
    try {
      const raw = await checkSellEstimate(clientId);
      if (seq !== seqRef.current) return;
      const data = await applyDismissed(raw);
      if (seq !== seqRef.current) return;
      knownNoneRef.current = data.status === 'YOK';
      setResult(data);
      persist(data);
      if (data.status === 'BEKLİYOR') syncPushToken();
      if (data.status === 'HAZIR') {
        await markAsSeen(clientId, 'sell');
        if (seq === seqRef.current) {
          const seen = { ...data, status: 'GÖRÜLDÜ' as const };
          setResult(seen);
          persist(seen);
        }
      }
    } catch (err) {
      if (seq === seqRef.current) {
        setStatusError(err instanceof Error ? err.message : 'Durum kontrol edilemedi.');
      }
    } finally {
      if (seq === seqRef.current) {
        inFlightRef.current = false;
        setCheckingStatus(false);
      }
    }
  }, [clientId]);

  const checkStatus = useCallback(() => runCheck(false), [runCheck]);
  const forceCheck  = useCallback(() => runCheck(true),  [runCheck]);

  const checkOnMount = useCallback(async () => {
    if (checkedRef.current || !clientId) return;
    checkedRef.current = true;
    await cacheReadyRef.current;
    if (knownNoneRef.current) return;
    await runCheck(false);
  }, [clientId, runCheck]);

  const setPanel = useCallback((key: SellPanelKey, status: SellPanelStatus) => {
    setPanels(prev => ({ ...prev, [key]: status }));
  }, []);

  // Sıra formdaki alan sırasıyla aynı: kullanıcı ilk eksik alana götürülür.
  const validate = (): { field: SellField; message: string } | null => {
    if (!brand.trim())  return { field: 'brand', message: 'Lütfen aracınızın markasını seçin.' };
    if (!model.trim())  return { field: 'model', message: 'Lütfen aracınızın modelini seçin.' };
    if (!pkg.trim())    return { field: 'pkg',   message: 'Lütfen motor seçeneğini ve paketi yazın (örn. 1.6 TDI Elegance).' };
    if (!year.trim())   return { field: 'year',  message: 'Lütfen model yılını seçin.' };
    if (!km.trim())     return { field: 'km',    message: 'Lütfen aracın kilometresini yazın.' };
    // 2 milyon km üstü neredeyse kesin bir yazım hatasıdır (fazladan sıfır gibi).
    const kmValue = parseInt(km, 10);
    if (!Number.isFinite(kmValue) || kmValue > 2_000_000) return { field: 'km', message: 'Geçerli bir kilometre giriniz.' };
    if (!gear)          return { field: 'gear',    message: 'Lütfen vites tipini seçin.' };
    if (!sunroof)       return { field: 'sunroof', message: 'Lütfen aracınızda cam tavan olup olmadığını seçin.' };
    return null;
  };

  // Kullanıcı hatalı alanı düzeltmeye başlayınca uyarı kalkar.
  const clearErrorFor = useCallback((field: SellField) => {
    if (errorFieldRef.current === field) { setErrorField(null); setError(''); }
  }, []);


  const handleSubmit = useCallback(async () => {
    setError('');
    setErrorField(null);
    const validationError = validate();
    if (validationError) {
      setError(validationError.message);
      setErrorField(validationError.field);
      setErrorSeq(n => n + 1);
      return;
    }
    if (!clientId) { setError('Sistem hazırlanıyor, lütfen bekleyin.'); return; }

    setLoading(true);
    try {
      const payload: SellEstimateRequest = {
        clientId, name: name.trim() || 'Belirtilmedi',
        brand: brand.trim(), model: model.trim(), package: pkg.trim(),
        year: year.trim(), km: km.trim(), panels, heavyDamage,
        gear: gear as SellGear, sunroof: sunroof as SellSunroof,
      };
      await submitSellEstimate(payload);
      setSubmitted(true);
      knownNoneRef.current = false;
      persist({ ...NO_RESULT, status: 'BEKLİYOR' });
      syncPushToken();
      setName(''); setBrand(''); setModel(''); setPkg(''); setYear(''); setKm('');
      setPanels(DEFAULT_PANELS);
      setHeavyDamage(false);
      setGear(''); setSunroof('');
      forceCheck();
    } catch (err: any) {
      knownNoneRef.current = false;
      setConfig(CACHE_KEY, UNCERTAIN).catch(() => {});
      setError(err?.message || 'İstek gönderilemedi. İnternet bağlantınızı kontrol edin.');
      if (String(err?.message).includes('Zaten')) forceCheck();
    } finally {
      setLoading(false);
    }
  }, [clientId, name, brand, model, pkg, year, km, panels, heavyDamage, gear, sunroof, forceCheck]);

  const reset = useCallback(() => {
    const id = resultRef.current?.requestId;
    if (id) setConfig(DISMISSED_KEY, id).catch(() => {});
    if (clientId) markAsSeen(clientId, 'sell').catch(() => {});
    seqRef.current++;
    inFlightRef.current = false;
    setCheckingStatus(false);
    setStatusError('');
    setSubmitted(false);
    setResult(null);
    persist(NO_RESULT);
    knownNoneRef.current = true;
    setName(''); setBrand(''); setModel(''); setPkg(''); setYear(''); setKm('');
    setPanels(DEFAULT_PANELS);
    setHeavyDamage(false);
    setGear(''); setSunroof('');
    setError(''); setErrorField(null);
  }, [clientId]);

  const cancelPending = useCallback(async () => {
    setCancelling(true);
    setStatusError('');
    try {
      await cancelSellEstimate();
      seqRef.current++;
      inFlightRef.current = false;
      setSubmitted(false);
      setResult(null);
      persist(NO_RESULT);
      knownNoneRef.current = true;
      checkedRef.current = false;
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'İstek iptal edilemedi.');
    } finally {
      setCancelling(false);
    }
  }, []);

  return {
    clientId,
    name, setName,
    brand, setBrand: (v: string) => { setBrand(v); clearErrorFor('brand'); },
    model, setModel: (v: string) => { setModel(v); clearErrorFor('model'); },
    pkg,   setPkg:   (v: string) => { setPkg(v);   clearErrorFor('pkg'); },
    year,  setYear:  (v: string) => { setYear(v);  clearErrorFor('year'); },
    km,    setKm:    (v: string) => { setKm(v);    clearErrorFor('km'); },
    gear,    setGear:    (v: SellGear)    => { setGear(v);    clearErrorFor('gear'); },
    sunroof, setSunroof: (v: SellSunroof) => { setSunroof(v); clearErrorFor('sunroof'); },
    panels, setPanel,
    heavyDamage, setHeavyDamage,
    brands, models, loadingModels, loadModels,
    modalType, setModalType,
    loading, checkingStatus, statusError, error, errorField, errorSeq,
    submitted, result,
    cancelling, cancelPending,
    handleSubmit, checkStatus, forceCheck, checkOnMount, reset,
  };
};
