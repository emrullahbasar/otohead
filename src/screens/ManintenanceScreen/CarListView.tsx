import React, { useMemo, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, TextInput, Alert,
  Platform, KeyboardAvoidingView,
} from 'react-native';
import { Car } from '../../types';
import { CarCard } from './components/CarCard';
import { styles } from './styles';
import { tokens } from '../../config/tokens';
import { ScreenHeader } from '../../components/ScreenHeader';
import { canAddCar, openProPaywall } from "../../services/limits";
import AdBanner from "../../components/AdBanner";
import { matchesQuery, formatPlate } from '../../utils/plate';

const t = tokens;

// Bu sayıya ulaşınca arama kutusu çıkar — 4 araca kadar hepsi zaten ekrana
// sığıyor, tek-iki araçlı kullanıcıda ekranı kalabalıklaştırmayalım.
const SEARCH_MIN_CARS = 4;

interface Props {
  cars: Car[];
  showCarForm: boolean;
  setShowCarForm: (val: boolean) => void;
  brand: string;
  model: string;
  year: string;
  nickname: string;
  plate: string;
  plateError: string;
  setBrand: (val: string) => void;
  setModel: (val: string) => void;
  setYear: (val: string) => void;
  setNickname: (val: string) => void;
  setPlate: (val: string) => void;
  resetCarForm: () => void;
  setModalType: (val: 'brand' | 'model' | 'year' | 'recordType' | null) => void;
  handleAddCar: () => void;
  handleDeleteCar: (id: string) => void;
  setSelectedCar: (car: Car) => void;
}

export const CarListView = ({
  cars, showCarForm, setShowCarForm,
  brand, model, year, nickname, plate, plateError,
  setBrand, setModel, setYear, setNickname, setPlate, resetCarForm, setModalType,
  handleAddCar, handleDeleteCar, setSelectedCar,
}: Props) => {
  const [query, setQuery] = useState('');
  const showSearch = cars.length >= SEARCH_MIN_CARS;

  // Kullanıcı aracı nasıl kaydettiyse öyle bulsun: plaka (boşluklu/boşluksuz),
  // marka, model, yıl, araç adı — büyük/küçük harf ve Türkçe karakter duyarsız.
  const visibleCars = useMemo(() => {
    if (!showSearch || !query.trim()) return cars;
    return cars.filter(c => matchesQuery(query, [
      c.plate, c.plate ? formatPlate(c.plate) : '', c.brand, c.model, c.year, c.nickname,
    ]));
  }, [cars, query, showSearch]);

  // "İptal" formu kapatır AMA eskiden alanları temizlemiyordu — formu tekrar
  // açınca önceki (belki "Diğer" ile elle yazılmış) marka/model/yıl orada duruyordu.
  const cancelCarForm = () => {
    resetCarForm();
    setShowCarForm(false);
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScreenHeader
        title="Araç Yönetimi"
        subtitle="Bakım, muayene, sigorta ve daha fazlasını takip edin"
      />

      <ScrollView
        style={styles.content}
        keyboardShouldPersistTaps="handled"
        // iOS numeric/decimal klavyede Bitti tuşu yok; kullanıcı klavyeyi kaydırarak kapatabilsin.
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {showSearch && (
          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              style={styles.searchInput}
              placeholder="Plaka, marka, model veya araç adı"
              placeholderTextColor={t.color.text.muted}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              clearButtonMode="never"
              accessibilityLabel="Araç ara"
            />
            {query !== '' && (
              <Pressable
                onPress={() => setQuery('')}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Aramayı temizle"
              >
                <Text style={styles.searchClear}>✕</Text>
              </Pressable>
            )}
          </View>
        )}

        {cars.length === 0 && !showCarForm && (
          <Text style={styles.empty}>Henüz araç eklenmedi.</Text>
        )}

        {cars.length > 0 && visibleCars.length === 0 && (
          <Text style={styles.empty}>“{query.trim()}” ile eşleşen araç bulunamadı.</Text>
        )}

        {visibleCars.map(car => (
          <CarCard
            key={car.id}
            car={car}
            onDelete={handleDeleteCar}
            onPress={setSelectedCar}
          />
        ))}

        {showCarForm && (
          <View style={styles.form}>
            <Pressable
              style={styles.selector}
              onPress={() => setModalType('brand')}
            >
              <Text style={brand ? styles.selectorText : styles.selectorPlaceholder}>
                {brand || 'Marka seçin'}
              </Text>
              <Text style={styles.selectorArrow}>›</Text>
            </Pressable>

            <Pressable
              style={styles.selector}
              onPress={() => brand
                ? setModalType('model')
                : Alert.alert('Uyarı', 'Önce marka seçin.')
              }
            >
              <Text style={model ? styles.selectorText : styles.selectorPlaceholder}>
                {model || 'Model seçin'}
              </Text>
              <Text style={styles.selectorArrow}>›</Text>
            </Pressable>

            <Pressable
              style={styles.selector}
              onPress={() => setModalType('year')}
            >
              <Text style={year ? styles.selectorText : styles.selectorPlaceholder}>
                {year || 'Yıl seçin'}
              </Text>
              <Text style={styles.selectorArrow}>›</Text>
            </Pressable>

            <TextInput
              style={styles.input}
              placeholder="Araç adı (isteğe bağlı)"
              placeholderTextColor={t.color.text.muted}
              value={nickname}
              onChangeText={setNickname}
              maxLength={40}
              returnKeyType="next"
            />

            <TextInput
              style={[styles.input, plateError !== '' && styles.inputError]}
              placeholder="Plaka (isteğe bağlı)"
              placeholderTextColor={t.color.text.muted}
              value={plate}
              onChangeText={text => setPlate(text.toLocaleUpperCase('tr-TR'))}
              maxLength={12}
              autoCapitalize="characters"
              autoCorrect={false}
              returnKeyType="done"
              accessibilityHint="Servis kayıtlarının aracınızla otomatik eşleşmesi için"
            />
            {plateError !== '' ? (
              <Text style={styles.fieldError} accessibilityRole="alert" accessibilityLiveRegion="polite">
                {plateError}
              </Text>
            ) : null}

            <Pressable style={styles.button} onPress={handleAddCar}>
              <Text style={styles.buttonText}>Kaydet</Text>
            </Pressable>
            <Pressable style={styles.cancelButton} onPress={cancelCarForm}>
              <Text style={styles.cancelText}>İptal</Text>
            </Pressable>
          </View>
        )}

        {!showCarForm && (
          <Pressable style={styles.button} onPress={async () => {
            // Ücretsiz sürümde araç sınırı (Pro/ödeme kapalıyken hep açık).
            if (await canAddCar()) setShowCarForm(true); else openProPaywall('car');
          }}>
            <Text style={styles.buttonText}>+ Araç Ekle</Text>
          </Pressable>
        )}
        {!showCarForm && <AdBanner />}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};
