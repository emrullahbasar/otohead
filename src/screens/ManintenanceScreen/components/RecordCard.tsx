import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { MaintenanceRecord } from '../../../types';
import { styles } from '../styles';
import { formatWholeNumberDisplay, formatAmountDisplay } from '../../../utils/numberFormat';
import { RecordTypeIcon, ChevronRightIcon, CalendarIcon } from '../../../components/icons';

const formatKm = formatWholeNumberDisplay;

interface Props {
  record: MaintenanceRecord;
  onDelete: (id: string) => void;
  onPress: (record: MaintenanceRecord) => void;
  // Hedef km - aracın son bilinen km'si. Yalnızca o türün en son kaydı için verilir.
  remainingKm?: number;
}

export const RecordCard = ({ record, onDelete, onPress, remainingKm }: Props) => {
  const meta = [record.date, record.km ? `${formatKm(record.km)} km` : null].filter(Boolean).join(' · ');
  return (
    <Swipeable
      renderRightActions={() => (
        <Pressable style={styles.deleteAction} onPress={() => onDelete(record.id)} accessibilityLabel="Kaydı sil">
          <Text style={styles.deleteActionText}>Sil</Text>
        </Pressable>
      )}
    >
      <Pressable
        style={({ pressed }) => [styles.recordCard, pressed && styles.recordCardPressed]}
        onPress={() => onPress(record)}
      >
        <View style={rc.top}>
          <View style={rc.icon}><RecordTypeIcon type={record.type} size={21} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.recordType} numberOfLines={1}>{record.type}</Text>
            <Text style={rc.meta}>{meta}</Text>
          </View>
          {record.price
            ? <Text style={rc.price}>{formatAmountDisplay(record.price)} ₺</Text>
            : null}
          <ChevronRightIcon />
        </View>

        {(record.nextDate || remainingKm !== undefined) && (
          <View style={rc.next}>
            <CalendarIcon size={16} color="#5E6878" />
            <Text style={rc.nextText} numberOfLines={2}>
              {record.nextDate
                ? `Sonraki: ${record.nextDate}${record.nextKm ? ` / ${formatKm(record.nextKm)} km` : ''}`
                : record.nextKm ? `Sonraki: ${formatKm(record.nextKm)} km` : ''}
            </Text>
            {remainingKm !== undefined && (
              <Text
                style={[
                  rc.remain,
                  remainingKm <= 0 ? rc.remainDue : remainingKm <= 2000 ? rc.remainSoon : null,
                ]}
              >
                {remainingKm <= 0 ? 'Hedef km geçildi' : `${remainingKm.toLocaleString('tr-TR')} km kaldı`}
              </Text>
            )}
          </View>
        )}
      </Pressable>
    </Swipeable>
  );
};

const rc = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF2F8', alignItems: 'center', justifyContent: 'center' },
  meta: { fontSize: 13.5, color: '#5E6878', marginTop: 2 },
  price: { fontSize: 15.5, fontWeight: '800', color: '#0D1520' },
  next: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingTop: 12,
    borderTopWidth: 1, borderTopColor: '#EDF0F4',
  },
  nextText: { flex: 1, fontSize: 13.5, color: '#3B4658' },
  remain: { fontSize: 13, fontWeight: '700', color: '#3B4658' },
  remainSoon: { color: '#B26205' },
  remainDue: { color: '#C2410C' },
});
