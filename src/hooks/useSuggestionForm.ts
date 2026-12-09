import { useState, useCallback } from 'react';

export type ModalType = 'fuel' | 'gear' | 'caseType' | 'brand' | null;

// Doğrulama hatasının ait olduğu alan — form onu kırmızıyla işaretler ve ekran
// o alana kayar (bkz. useScrollToField).
export type SuggestionField = 'budget' | 'years' | 'brand' | 'caseType' | 'fuel' | 'gear' | 'extra';
export interface FieldValidationError { field: SuggestionField; message: string }

interface SuggestionForm {
  name:     string;
  budget:   string;
  yearMin:  string;
  yearMax:  string;
  brand:    string[];
  caseType: string[];
  fuel:     string[];
  gear:     string[];
  extra:    string;
}

// "Kullanım amacı" açıklamasının alt/üst sınırı — SuggestionForm alanın
// altındaki sayaçta da bunları kullanır.
export const EXTRA_MIN_LENGTH = 100;
export const EXTRA_MAX_LENGTH = 1000;

const INITIAL_FORM: SuggestionForm = {
  name: '', budget: '', yearMin: '', yearMax: '',
  brand: [], caseType: [], fuel: [], gear: [], extra: '',
};

// Kasa/Yakıt/Marka "Fark Etmez" seçilince boş diziye döner (SelectionModal), bu
// yüzden "hiç dokunulmadı" ile "Fark Etmez seçildi" durumunu ayırt etmek için ayrı
// bir touched bayrağı tutuyoruz — yoksa geçerli bir "Fark Etmez" seçimi de
// zorunluluk hatası olarak reddedilir.
interface Touched {
  caseType: boolean;
  fuel:     boolean;
  gear:     boolean;
  brand:    boolean;
}

const INITIAL_TOUCHED: Touched = { caseType: false, fuel: false, gear: false, brand: false };

export const useSuggestionForm = () => {
  const [form,      setForm]      = useState<SuggestionForm>(INITIAL_FORM);
  const [touched,   setTouched]   = useState<Touched>(INITIAL_TOUCHED);
  const [modalType, setModalType] = useState<ModalType>(null);

  const updateField = useCallback(<K extends keyof SuggestionForm>(
    field: K, value: SuggestionForm[K]
  ) => {
    setForm(prev => ({ ...prev, [field]: value }));
    if (field === 'caseType' || field === 'fuel' || field === 'gear' || field === 'brand') {
      setTouched(prev => ({ ...prev, [field]: true }));
    }
  }, []);

  // Sıra formdaki alan sırasıyla aynı: kullanıcı ilk eksik alana götürülür.
  const validate = (): FieldValidationError | null => {
    const err = (field: SuggestionField, message: string) => ({ field, message });
    if (!form.budget.trim()) return err('budget', 'Lütfen bütçenizi yazın.');
    if (!/^\d+$/.test(form.budget) || parseInt(form.budget, 10) <= 0) return err('budget', 'Geçerli bir bütçe giriniz.');
    if (!form.yearMin.trim() || !form.yearMax.trim()) return err('years', 'Lütfen en düşük ve en yüksek model yılını yazın.');
    if (!/^\d{4}$/.test(form.yearMin) || !/^\d{4}$/.test(form.yearMax)) {
      return err('years', 'Yılları 4 haneli giriniz (örn. 2018).');
    }
    if (parseInt(form.yearMin, 10) > parseInt(form.yearMax, 10)) return err('years', 'Minimum yıl, maksimum yıldan büyük olamaz.');
    if (parseInt(form.yearMin, 10) < 1990 || parseInt(form.yearMax, 10) > new Date().getFullYear() + 1) {
      return err('years', 'Geçerli bir yıl aralığı giriniz.');
    }
    if (!touched.brand)    return err('brand', 'Lütfen marka tercihinizi seçin (fark etmiyorsa "Fark Etmez").');
    if (!touched.caseType) return err('caseType', 'Lütfen kasa tipini seçin (fark etmiyorsa "Fark Etmez").');
    if (!touched.fuel)     return err('fuel', 'Lütfen yakıt tipini seçin (fark etmiyorsa "Fark Etmez").');
    if (!touched.gear)     return err('gear', 'Lütfen vites tipini seçin (fark etmiyorsa "Fark Etmez").');
    if (!form.extra.trim()) return err('extra', 'Lütfen aracı nasıl kullanacağınızı birkaç cümleyle anlatın.');
    // Tek cümlelik ("aile arabası" gibi) bir açıklama uzmanın isabetli bir
    // öneri hazırlaması için yeterli olmuyordu — en az birkaç (3-4) cümlelik
    // gerçek bir açıklama istiyoruz. ~100 karakter, kabaca 2-3 kısa cümleye denk.
    if (form.extra.trim().length < EXTRA_MIN_LENGTH) {
      return err('extra', 'Size en uygun aracı önerebilmemiz için birkaç cümle daha yazar mısınız?');
    }
    return null;
  };

  const resetForm = useCallback(() => {
    setForm(INITIAL_FORM);
    setTouched(INITIAL_TOUCHED);
  }, []);

  const buildPayload = (clientId: string) => ({
    clientId,
    name:        form.name.trim()                                      || 'Belirtilmedi',
    budget:      form.budget,
    yearMin:     form.yearMin,
    yearMax:     form.yearMax,
    brand:       form.brand.length > 0    ? form.brand.join(', ')    : 'Belirtilmedi',
    caseType:    form.caseType.length > 0 ? form.caseType.join(', ') : 'Belirtilmedi',
    fuel:        form.fuel.length > 0     ? form.fuel.join(', ')     : 'Belirtilmedi',
    gear:        form.gear.length > 0     ? form.gear.join(', ')     : 'Belirtilmedi',
    description: form.extra                                           || 'Belirtilmedi',
  });

  return {
    form,
    touched,
    modalType, setModalType,
    updateField,
    validate,
    resetForm,
    buildPayload,
  };
};