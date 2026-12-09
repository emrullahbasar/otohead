import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { FuelRecord } from '../../../types';
import { styles } from '../styles';

interface Props {
  item:     FuelRecord;
  onDelete: (id: string) => void;
}

const MONTHS = ['OCA', 'ŞUB', 'MAR', 'NİS', 'MAY', 'HAZ', 'TEM', 'AĞU', 'EYL', 'EKİ', 'KAS', 'ARA'];
const money = (n: number) => n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function FuelHistoryCard({ item, onDelete }: Props) {
  const total = item.pricePerLiter * item.totalLiters;
  // İlk kayıtta önceki km yok (0 saklanır); anlamsız "+X km" göstermeyelim.
  const kmDiff = item.previousKm > 0 ? item.currentKm - item.previousKm : 0;
  const [d, m, y] = item.date.split('.');
  const sub = [
    `${item.totalLiters.toLocaleString('tr-TR')} lt`,
    `${item.currentKm.toLocaleString('tr-TR')} km`,
    kmDiff > 0 ? `+${kmDiff.toLocaleString('tr-TR')} km` : null,
  ].filter(Boolean).join(' · ');

  return (
    <Swipeable
      renderRightActions={() => (
        <Pressable style={styles.deleteAction} onPress={() => onDelete(item.id)} accessibilityLabel="Kaydı sil">
          <Text style={styles.deleteActionText}>Sil</Text>
        </Pressable>
      )}
    >
      <View style={styles.historyCard} accessible accessibilityLabel={`${item.date}, ${item.station || 'dolum'}, ${money(total)} lira`}>
        <View style={r.dateCol}>
          <Text style={r.day}>{Number(d)}</Text>
          <Text style={r.month}>{MONTHS[Number(m) - 1]}</Text>
          {Number(y) !== new Date().getFullYear() && <Text style={r.year}>{y}</Text>}
        </View>
        <View style={r.mid}>
          <View style={r.titleRow}>
            <Text style={r.title} numberOfLines={1}>{item.station || 'Dolum'}</Text>
            <View style={[r.badge, item.isFull ? r.badgeFull : r.badgePartial]}>
              <Text style={[r.badgeText, !item.isFull && { color: '#8A5A12' }]}>{item.isFull ? 'Tam' : 'Parça'}</Text>
            </View>
          </View>
          <Text style={r.sub} numberOfLines={1}>{sub}</Text>
        </View>
        <View style={r.right}>
          <Text style={r.total}>{money(total)} ₺</Text>
          <Text style={r.unit}>{item.pricePerLiter.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺/lt</Text>
        </View>
      </View>
    </Swipeable>
  );
}

const r = StyleSheet.create({
  dateCol: { width: 44, alignItems: 'center' },
  day: { fontSize: 21, fontWeight: '800', color: '#0D1520', letterSpacing: -0.4 },
  month: { fontSize: 11, fontWeight: '700', color: '#5E6878', letterSpacing: 0.8, marginTop: -1 },
  year: { fontSize: 10.5, color: '#7A8494', marginTop: 1 },
  mid: { flex: 1, paddingHorizontal: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '700', color: '#0D1520', flexShrink: 1 },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  badgeFull: { backgroundColor: '#E8EEF7' },
  badgePartial: { backgroundColor: '#FBF1DF' },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#0F2D52' },
  sub: { fontSize: 13.5, color: '#5E6878', marginTop: 3 },
  right: { alignItems: 'flex-end' },
  total: { fontSize: 16.5, fontWeight: '800', color: '#0D1520' },
  unit: { fontSize: 12.5, color: '#5E6878', marginTop: 3 },
});
