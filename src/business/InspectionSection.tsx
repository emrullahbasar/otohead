// İş formundaki isteğe bağlı kontrol listesi. Usta her maddeyi tek tek
// işaretler (toplu "hepsi iyi" bilerek yok). "İyi" yalnızca ustanın kaydında
// kalır; müşteri raporuna sadece "Takip edilmeli" ve "Acil" maddeler gider.
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { ChecklistGroup, InspectionItem, InspectionStatus } from './types';
import { CHECK_DISCLAIMER, MAX_CHECK_ITEMS, WATCH_NOTE } from './checklist';
import { t } from './ui';
import { ChevronDownIcon, ChevronRightIcon } from '../components/icons';

const COLORS: Record<InspectionStatus, { bg: string; bd: string; fg: string }> = {
  ok:     { bg: '#E5F4EA', bd: '#12873D', fg: '#12673A' },
  watch:  { bg: '#FBF1DF', bd: '#B26205', fg: '#8A5A12' },
  urgent: { bg: '#FDE8E6', bd: '#C2410C', fg: '#A3310A' },
};
const LABELS: Record<InspectionStatus, string> = { ok: 'İyi', watch: 'Takip', urgent: 'Acil' };

interface Props {
  groups: ChecklistGroup[];
  value: InspectionItem[];
  onChange: (v: InspectionItem[]) => void;
  jobDate: string;        // ISO
  jobKm?: number;
}

export default function InspectionSection({ groups, value, onChange }: Props) {
  const [open, setOpen] = useState(value.length > 0);
  const [custom, setCustom] = useState('');

  const byLabel = new Map(value.map(i => [i.label, i]));
  const known = new Set(groups.flatMap(g => g.items));
  const extras = value.filter(i => !known.has(i.label)).map(i => i.label);
  const counts = { urgent: 0, watch: 0, ok: 0 };
  value.forEach(i => { counts[i.status]++; });

  const update = (label: string, patch: Partial<InspectionItem> | null) => {
    const cur = byLabel.get(label);
    let next: InspectionItem[];
    if (patch === null) next = value.filter(i => i.label !== label);
    else if (cur) next = value.map(i => (i.label === label ? { ...i, ...patch } : i));
    else next = [...value, { label, status: 'ok', ...patch } as InspectionItem];
    onChange(next);
  };

  const setStatus = (label: string, status: InspectionStatus) => {
    const cur = byLabel.get(label);
    if (cur?.status === status) { update(label, null); return; }  // aynı duruma dokunmak işareti kaldırır
    // "İyi"ye geçince sorun ayrıntıları temizlenir; "Acil"de takip önerisi yok.
    if (status === 'ok') update(label, { status, note: undefined });
    else update(label, { status });
  };

  const addCustom = () => {
    const label = custom.trim().slice(0, 60);
    if (!label || byLabel.has(label) || value.length >= MAX_CHECK_ITEMS) return;
    update(label, { status: 'watch' });
    setCustom('');
  };

  const summary = [
    counts.urgent ? `${counts.urgent} acil` : '',
    counts.watch ? `${counts.watch} takip` : '',
    counts.ok ? `${counts.ok} iyi` : '',
  ].filter(Boolean).join(' · ');

  const renderItem = (label: string) => {
    const cur = byLabel.get(label);
    return (
      <View key={label} style={st.item}>
        <View style={st.itemRow}>
          <Text style={st.itemLabel} numberOfLines={2}>{label}</Text>
          <View style={st.chips}>
            {(['ok', 'watch', 'urgent'] as InspectionStatus[]).map(s => {
              const on = cur?.status === s;
              return (
                <Pressable
                  key={s}
                  onPress={() => setStatus(label, s)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${label}: ${LABELS[s]}`}
                  hitSlop={4}
                  style={[st.chip, on && { backgroundColor: COLORS[s].bg, borderColor: COLORS[s].bd }]}
                >
                  <Text style={[st.chipText, on && { color: COLORS[s].fg }]}>{LABELS[s]}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {cur && cur.status !== 'ok' && (
          <View style={st.detail}>
            <TextInput
              style={st.input}
              placeholder={cur.status === 'urgent' ? 'Durum notu' : 'Not'}
              placeholderTextColor={t.color.text.muted}
              value={cur.note ?? ''}
              maxLength={120}
              onChangeText={v => update(label, { note: v || undefined })}
            />
            {cur.status === 'watch' && <Text style={st.watchNote}>{WATCH_NOTE}</Text>}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={st.wrap}>
      <Pressable onPress={() => setOpen(o => !o)} style={st.head} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={{ flex: 1 }}>
          <Text style={st.title}>Kontrol listesi <Text style={st.optional}>(isteğe bağlı)</Text></Text>
          <Text style={st.sub}>{summary || 'Araçta gördüklerinizi işaretleyin'}</Text>
        </View>
        {open ? <ChevronDownIcon /> : <ChevronRightIcon />}
      </Pressable>

      {open && (
        <View>
          <Text style={st.info}>
            Müşteri raporunda yalnızca "Takip" ve "Acil" işaretli maddeler görünür. "İyi" işaretledikleriniz sadece sizin kaydınızda kalır. İşaretlenmeyen madde raporda yer almaz.
          </Text>
          {groups.map(g => g.items.length ? (
            <View key={g.title} style={{ marginTop: 14 }}>
              <Text style={st.group}>{g.title.toLocaleUpperCase('tr-TR')}</Text>
              {g.items.map(renderItem)}
            </View>
          ) : null)}
          {extras.length > 0 && (
            <View style={{ marginTop: 14 }}>
              <Text style={st.group}>BU İŞE EKLENENLER</Text>
              {extras.map(renderItem)}
            </View>
          )}
          <View style={[st.rowWrap, { marginTop: 14 }]}>
            <TextInput
              style={[st.input, { flex: 1, marginBottom: 0 }]}
              placeholder="Listede olmayan bir madde ekle"
              placeholderTextColor={t.color.text.muted}
              value={custom}
              maxLength={60}
              onChangeText={setCustom}
              onSubmitEditing={addCustom}
              returnKeyType="done"
            />
            <Pressable onPress={addCustom} style={st.addBtn} accessibilityRole="button" accessibilityLabel="Maddeyi ekle">
              <Text style={st.addText}>Ekle</Text>
            </Pressable>
          </View>
          <Text style={st.disclaimer}>Raporda şu not yer alır: "{CHECK_DISCLAIMER}"</Text>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E6EAF0', padding: 16, marginBottom: t.spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  title: { fontSize: 16.5, fontWeight: '700', color: '#0D1520' },
  optional: { fontSize: 13, fontWeight: '500', color: t.color.text.muted },
  sub: { fontSize: 13.5, color: '#5E6878', marginTop: 2 },
  info: { fontSize: 13, lineHeight: 19, color: '#3B4658', backgroundColor: '#F3F5F9', borderRadius: 12, padding: 12, marginTop: 12 },
  group: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.2, color: '#5E6878', marginBottom: 4 },
  item: { borderTopWidth: 1, borderTopColor: '#EDF0F4', paddingVertical: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemLabel: { flex: 1, fontSize: 15, color: '#0D1520' },
  chips: { flexDirection: 'row', gap: 6 },
  chip: { minWidth: 50, minHeight: 36, paddingHorizontal: 8, borderRadius: 10, borderWidth: 1, borderColor: '#D5DBE5', alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '700', color: '#5E6878' },
  detail: { marginTop: 10 },
  input: {
    borderWidth: 1, borderColor: t.color.border.default, borderRadius: 12, paddingHorizontal: 12, minHeight: 44,
    fontSize: 14.5, color: '#0D1520', backgroundColor: t.color.bg.base, marginBottom: 8,
  },
  subLabel: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6, color: '#5E6878', marginBottom: 6, marginTop: 2 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  pill: { borderRadius: 999, paddingHorizontal: 12, minHeight: 34, justifyContent: 'center', borderWidth: 1, borderColor: '#D5DBE5', backgroundColor: '#FFFFFF' },
  pillOn: { backgroundColor: '#0B2550', borderColor: '#0B2550' },
  pillText: { fontSize: 13, fontWeight: '600', color: '#3B4658' },
  pillTextOn: { color: '#FFFFFF' },
  watchNote: { fontSize: 13, color: '#8A5A12', fontWeight: '600', marginTop: -2 },
  addBtn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#0B2550', justifyContent: 'center' },
  addText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14.5 },
  disclaimer: { fontSize: 12.5, color: '#5E6878', marginTop: 12, fontStyle: 'italic' },
});
