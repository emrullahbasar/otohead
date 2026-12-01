import React from 'react';
import {
  View, Text, Pressable, StyleSheet, ActivityIndicator, ScrollView,
  Platform, KeyboardAvoidingView,
} from 'react-native';
import { useRoute, RouteProp } from '@react-navigation/native';
import { useFuel } from '../../hooks/useFuel';
import FuelAnalysisView from './FuelAnalysisView';
import FuelFormView from './FuelFormView';
import FuelHistoryView from './FuelHistoryView';
import { styles } from './styles';
import { tokens } from '../../config/tokens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatPlate } from '../../utils/plate';
import { MainTabParamList } from '../../navigation/types';

const t = tokens;

type FuelRouteProp = RouteProp<MainTabParamList, 'Yakıt'>;

export default function FuelScreen() {
  const route = useRoute<FuelRouteProp>();
  const {
    cars, selectedCarId, handleSelectCar, loadingCars,
    record, history, filteredHistory,
    filter, setFilter, analysis, pendingAnalysis,
    updateField, handleReceiptScanned,
    handleCalculateAndSave, handleDeleteRecord,
  } = useFuel(route.params?.carId, route.params?.ts);
  const insets = useSafeAreaInsets();
  const selected = cars.find(c => c.id === selectedCarId);
  const selectedName = selected ? selected.nickname || `${selected.brand} ${selected.model}` : '';

  return (
    <KeyboardAvoidingView
      style={styles.safeArea}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // iOS numeric/decimal klavyede Bitti tuşu yok; kullanıcı klavyeyi kaydırarak kapatabilsin.
        keyboardDismissMode="on-drag"
      >
        <View style={[carStyles.header, { paddingTop: insets.top + 14 }]}>
          <Text style={carStyles.eyebrow} numberOfLines={1}>
            {selected
              ? `${selectedName}${selected.plate ? ' · ' + formatPlate(selected.plate) : ''}`
              : 'Tüketim ve maliyet analizi'}
          </Text>
          <Text style={carStyles.title} accessibilityRole="header">Yakıt Takip</Text>
        </View>

        {loadingCars ? (
          <View style={carStyles.loadingBox}>
            <ActivityIndicator color={t.color.brand.primary} />
          </View>
        ) : cars.length === 0 ? (
          <View style={carStyles.emptyBox}>
            <Text style={carStyles.emptyText}>
              Yakıt takibi için önce Araç Yönetimi'nden araç ekleyin.
            </Text>
          </View>
        ) : cars.length > 1 ? (
          <View style={carStyles.wrapper}>
            <Text style={carStyles.label}>ARAÇ SEÇİN</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={carStyles.row}
            >
              {cars.map(car => {
                const isSelected = car.id === selectedCarId;
                const name = car.nickname || `${car.brand} ${car.model}`;
                return (
                  <Pressable
                    key={car.id}
                    style={[carStyles.chip, isSelected && carStyles.chipActive]}
                    onPress={() => handleSelectCar(car.id)}
                  >
                    <Text style={[carStyles.chipName, isSelected && carStyles.chipNameActive]}>
                      {name}
                    </Text>
                    <Text style={[carStyles.chipYear, isSelected && carStyles.chipYearActive]}>
                      {car.year}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {selectedCarId && (
          <>
            <FuelAnalysisView
              analysis={analysis}
              pendingAnalysis={pendingAnalysis}
              historyLength={history.length}
              history={history}
            />
            <FuelFormView
              record={record}
              updateField={updateField}
              onSave={handleCalculateAndSave}
              onReceiptScanned={handleReceiptScanned}
              hasHistory={history.length > 0}
            />
            <FuelHistoryView
              filteredHistory={filteredHistory}
              historyLength={history.length}
              filter={filter}
              setFilter={setFilter}
              onDelete={handleDeleteRecord}
            />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const carStyles = StyleSheet.create({
  header: {
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  eyebrow: {
    fontSize: 14,
    color: '#5E6878',
    fontWeight: '500',
    marginBottom: 2,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    color: '#0D1520',
    letterSpacing: -0.8,
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: t.spacing.lg,
  },
  emptyBox: {
    margin: t.spacing.base,
    padding: t.spacing.lg,
    backgroundColor: t.color.warning.bg,
    borderRadius: t.radius.lg,
    borderWidth: 1,
    borderColor: t.color.warning.border,
  },
  emptyText: {
    ...t.typography.bodySm,
    color: t.color.warning.default,
    textAlign: 'center',
    lineHeight: 20,
  },
  wrapper: {
    marginHorizontal: t.spacing.base,
    marginTop: t.spacing.base,
    backgroundColor: t.color.bg.surface,
    borderRadius: t.radius.lg,
    padding: t.spacing.base,
    borderWidth: 1,
    borderColor: t.color.border.default,
  },
  label: {
    ...t.typography.label,
    color: t.color.text.muted,
    letterSpacing: 0.6,
    marginBottom: t.spacing.md,
  },
  row: {
    gap: t.spacing.sm,
  },
  chip: {
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.sm,
    borderRadius: t.radius.full,
    borderWidth: 1,
    borderColor: t.color.border.default,
    backgroundColor: t.color.bg.base,
    alignItems: 'center',
    minWidth: 80,
  },
  chipActive: {
    backgroundColor: t.color.brand.primary,
    borderColor: t.color.brand.primary,
  },
  chipName: {
    ...t.typography.bodySm,
    color: t.color.text.primary,
    fontWeight: '600',
    textAlign: 'center',
  },
  chipNameActive: {
    color: '#FFFFFF',
  },
  chipYear: {
    ...t.typography.caption,
    color: t.color.text.muted,
    textAlign: 'center',
    marginTop: 1,
  },
  chipYearActive: {
    color: 'rgba(255,255,255,0.7)',
  },
});