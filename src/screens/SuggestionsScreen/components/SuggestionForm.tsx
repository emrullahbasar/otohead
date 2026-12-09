import React, { useRef } from 'react';
import {
  View, Text, TextInput, Pressable, ActivityIndicator,
} from 'react-native';
import { styles } from '../styles';
import { formatWholeNumberDisplay, parseWholeNumberInput } from '../../../utils/numberFormat';
import { trUpper } from '../../../utils/textCase';
import { EXTRA_MIN_LENGTH, EXTRA_MAX_LENGTH, SuggestionField } from '../../../hooks/useSuggestionForm';
import type { FieldAnchor } from '../../../hooks/useScrollToField';
import type { LayoutChangeEvent } from 'react-native';
import { FieldError } from './FieldError';
import { tokens as t } from '../../../config/tokens';

interface Props {
  name:        string; setName:     (val: string) => void;
  budget:      string; setBudget:   (val: string) => void;
  yearMin:     string; setYearMin:  (val: string) => void;
  yearMax:     string; setYearMax:  (val: string) => void;
  brand:       string[];
  caseType:    string[];
  fuel:        string[];
  gear:        string[];
  extra:       string; setExtra:    (val: string) => void;
  touched:     { caseType: boolean; fuel: boolean; gear: boolean; brand: boolean };
  loading:     boolean;
  setModalType:(val: 'fuel' | 'gear' | 'caseType' | 'brand' | null) => void;
  handleSearch:() => void;
  onExtraFocus?: () => void;
  // Hata bir alana aitse o alanın altında, değilse gönder düğmesinin üstünde.
  error?:       string;
  errorField?:  SuggestionField | null;
  onFormLayout?: (e: LayoutChangeEvent) => void;
  anchor?:      FieldAnchor;
}

// Uygulama genelinde tutarlı olsun diye kartlarla aynı biçim (tr-TR, nokta binlik).
const formatNumber = formatWholeNumberDisplay;

// Seçim label'ı — dokunulmadıysa "Seçin", dokunulup "Fark Etmez" seçildiyse
// (boş dizi) "Fark Etmez" gösterir. touched olmadan boş diziyi "Fark Etmez"
// sanmak, hiç açılmamış bir alanı zaten cevaplanmış gibi gösterirdi.
const getLabel = (selected: string[], isTouched: boolean): string => {
  if (!isTouched) return 'Seçin';
  if (selected.length === 0) return 'Fark Etmez';
  return selected.join(', ');
};

export const SuggestionForm = ({
  name, setName,
  budget, setBudget,
  yearMin, setYearMin,
  yearMax, setYearMax,
  brand,
  caseType,
  fuel, gear,
  extra, setExtra,
  touched,
  loading, setModalType, handleSearch,
  onExtraFocus,
  error = '', errorField, onFormLayout, anchor,
}: Props) => {
  const bad = (field: SuggestionField) => errorField === field;
  const fieldErr = (field: SuggestionField) => <FieldError show={bad(field)} message={error} />;
  const budgetRef  = useRef<TextInput>(null);
  const yearMinRef = useRef<TextInput>(null);
  const yearMaxRef = useRef<TextInput>(null);
  const extraRef   = useRef<TextInput>(null);

  return (
    <View style={styles.form} onLayout={onFormLayout}>
      <Text style={styles.label}>{trUpper('İsminiz (isteğe bağlı)')}</Text>
      <TextInput
        style={styles.input}
        placeholder="Size nasıl hitap edelim?"
        placeholderTextColor={styles.selectorPlaceholder.color}
        value={name}
        onChangeText={setName}
        maxLength={40}
        returnKeyType="next"
        onSubmitEditing={() => budgetRef.current?.focus()}
        blurOnSubmit={false}
        editable={!loading}
      />

      <View onLayout={anchor?.('budget')} />
      <Text style={styles.label}>{trUpper('Bütçe (TL)')}</Text>
      <TextInput
        ref={budgetRef}
        style={[styles.input, bad('budget') && styles.inputError]}
        placeholder="örn. 500.000"
        placeholderTextColor={styles.selectorPlaceholder.color}
        value={formatNumber(budget)}
        onChangeText={text => setBudget(parseWholeNumberInput(text))}
        keyboardType="numeric"
        returnKeyType="next"
        onSubmitEditing={() => yearMinRef.current?.focus()}
        blurOnSubmit={false}
        editable={!loading}
      />
      {fieldErr('budget')}

      <View onLayout={anchor?.('years')} />
      <Text style={styles.label}>{trUpper('Yıl Aralığı')}</Text>
      <View style={styles.row}>
        <TextInput
          ref={yearMinRef}
          style={[styles.input, styles.halfInput, bad('years') && styles.inputError]}
          placeholder="Min (2018)"
          placeholderTextColor={styles.selectorPlaceholder.color}
          value={yearMin}
          onChangeText={text => setYearMin(text.replace(/\D/g, ''))}
          maxLength={4}
          keyboardType="numeric"
          returnKeyType="next"
          onSubmitEditing={() => yearMaxRef.current?.focus()}
          blurOnSubmit={false}
          editable={!loading}
        />
        <TextInput
          ref={yearMaxRef}
          style={[styles.input, styles.halfInput, bad('years') && styles.inputError]}
          placeholder="Max (2024)"
          placeholderTextColor={styles.selectorPlaceholder.color}
          value={yearMax}
          onChangeText={text => setYearMax(text.replace(/\D/g, ''))}
          maxLength={4}
          keyboardType="numeric"
          returnKeyType="next"
          onSubmitEditing={() => extraRef.current?.focus()}
          blurOnSubmit={false}
          editable={!loading}
        />
      </View>
      {fieldErr('years')}

      <View onLayout={anchor?.('brand')} />
      <Text style={styles.label}>
        {trUpper(`Marka Tercihi${brand.length > 0 ? ` (${brand.length} seçildi)` : ''}`)}
      </Text>
      <Pressable
        style={[styles.selector, bad('brand') && styles.inputError]}
        onPress={() => !loading && setModalType('brand')}
      >
        <Text style={touched.brand ? styles.selectorText : styles.selectorPlaceholder} numberOfLines={1}>
          {getLabel(brand, touched.brand)}
        </Text>
        <Text style={styles.selectorArrow}>›</Text>
      </Pressable>
      {fieldErr('brand')}

      <View onLayout={anchor?.('caseType')} />
      <Text style={styles.label}>
        {trUpper(`Kasa Tipi${caseType.length > 0 ? ` (${caseType.length} seçildi)` : ''}`)}
      </Text>
      <Pressable
        style={[styles.selector, bad('caseType') && styles.inputError]}
        onPress={() => !loading && setModalType('caseType')}
      >
        <Text style={touched.caseType ? styles.selectorText : styles.selectorPlaceholder} numberOfLines={1}>
          {getLabel(caseType, touched.caseType)}
        </Text>
        <Text style={styles.selectorArrow}>›</Text>
      </Pressable>
      {fieldErr('caseType')}

      <View onLayout={anchor?.('fuel')} />
      <Text style={styles.label}>
        {trUpper(`Yakıt Tipi${fuel.length > 0 ? ` (${fuel.length} seçildi)` : ''}`)}
      </Text>
      <Pressable
        style={[styles.selector, bad('fuel') && styles.inputError]}
        onPress={() => !loading && setModalType('fuel')}
      >
        <Text style={touched.fuel ? styles.selectorText : styles.selectorPlaceholder} numberOfLines={1}>
          {getLabel(fuel, touched.fuel)}
        </Text>
        <Text style={styles.selectorArrow}>›</Text>
      </Pressable>
      {fieldErr('fuel')}

      <View onLayout={anchor?.('gear')} />
      <Text style={styles.label}>
        {trUpper(`Vites Tipi${gear.length > 0 ? ` (${gear.length} seçildi)` : ''}`)}
      </Text>
      <Pressable
        style={[styles.selector, bad('gear') && styles.inputError]}
        onPress={() => !loading && setModalType('gear')}
      >
        <Text style={touched.gear ? styles.selectorText : styles.selectorPlaceholder} numberOfLines={1}>
          {getLabel(gear, touched.gear)}
        </Text>
        <Text style={styles.selectorArrow}>›</Text>
      </Pressable>
      {fieldErr('gear')}

      <View onLayout={anchor?.('extra')} />
      <Text style={styles.label}>{trUpper('Kullanım Amacınızı Açıklayın')}</Text>
      <TextInput
        ref={extraRef}
        style={[styles.input, styles.multilineInput, bad('extra') && styles.inputError]}
        placeholder="örn. 4 kişilik küçük çocuklu bir aileyiz. Şehir içi ve ara sıra uzun yol kullanımı..."
        placeholderTextColor={styles.selectorPlaceholder.color}
        value={extra}
        onChangeText={setExtra}
        maxLength={EXTRA_MAX_LENGTH}
        onFocus={onExtraFocus}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
        returnKeyType="done"
        blurOnSubmit
        editable={!loading}
        scrollEnabled
      />
      {fieldErr('extra')}
      {/* Gönderim en az EXTRA_MIN_LENGTH karakter ister (useSuggestionForm) —
          kullanıcı bunu ancak gönderince hata olarak öğrenmesin diye eksik
          kalan miktar canlı gösterilir; yeterince yazınca üst sınır sayacına döner. */}
      <Text
        style={[
          styles.fieldHint,
          { textAlign: 'right' },
          extra.length >= EXTRA_MAX_LENGTH && { color: styles.errorText.color },
        ]}
      >
        {extra.trim().length < EXTRA_MIN_LENGTH
          ? `${extra.trim().length} / ${EXTRA_MIN_LENGTH}`
          : `${extra.length.toLocaleString('tr-TR')} / ${EXTRA_MAX_LENGTH.toLocaleString('tr-TR')} karakter`}
      </Text>
      <Text style={styles.fieldHint}>
        Size en uygun aracı önerebilmemiz için birkaç cümle yazmanızı istiyoruz.
      </Text>
      <Text style={styles.fieldHint}>
        Lütfen telefon numarası, adres gibi ek kişisel bilgi paylaşmayın.
      </Text>

      {error !== '' && !errorField && (
        <View style={[styles.errorBox, { marginTop: t.spacing.md, marginHorizontal: 0 }]}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      <Pressable
        style={[styles.button, loading && styles.buttonDisabled]}
        onPress={handleSearch}
        disabled={loading}
      >
        {loading ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <ActivityIndicator color="#fff" size="small" />
            <Text style={[styles.buttonText, { marginLeft: 8 }]}>Gönderiliyor...</Text>
          </View>
        ) : (
          <Text style={styles.buttonText}>Öneri İste</Text>
        )}
      </Pressable>
    </View>
  );
};