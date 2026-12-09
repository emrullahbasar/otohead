// Ayarlar > Kontrol listesi: usta sık kullandığı maddeleri ekler/çıkarır.
// Liste işletme profiline (ve dolayısıyla hesaba) kaydedilir.
import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, TextInput, Alert, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { BusinessProfile, ChecklistGroup } from '../types';
import { DEFAULT_CHECKLIST, MAX_CHECK_ITEMS, getChecklist } from '../checklist';
import { saveProfile } from '../repo';
import { PrimaryButton, TopBar, s, t } from '../ui';

interface Props {
  profile: BusinessProfile;
  onBack: () => void;
  onSaved: (p: BusinessProfile) => void;
}

const clone = (g: ChecklistGroup[]) => g.map(x => ({ title: x.title, items: [...x.items] }));

export default function ChecklistEditorScreen({ profile, onBack, onSaved }: Props) {
  const [groups, setGroups] = useState<ChecklistGroup[]>(() => clone(getChecklist(profile)));
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const removeItem = (gi: number, ii: number) =>
    setGroups(gs => gs.map((g, i) => (i === gi ? { ...g, items: g.items.filter((_, j) => j !== ii) } : g)));

  const addItem = (gi: number) => {
    const label = (drafts[gi] ?? '').trim().slice(0, 60);
    if (!label) return;
    if (total >= MAX_CHECK_ITEMS) { Alert.alert('Liste dolu', `Kontrol listesinde en fazla ${MAX_CHECK_ITEMS} madde olabilir.`); return; }
    if (groups.some(g => g.items.some(x => x.toLocaleLowerCase('tr-TR') === label.toLocaleLowerCase('tr-TR')))) {
      Alert.alert('Zaten var', `"${label}" listede bulunuyor.`); return;
    }
    setGroups(gs => gs.map((g, i) => (i === gi ? { ...g, items: [...g.items, label] } : g)));
    setDrafts(d => ({ ...d, [gi]: '' }));
  };

  const restore = () => Alert.alert('Varsayılana dön', 'Kontrol listesi OtoHead\'in önerdiği maddelere dönecek. Eklediğiniz maddeler silinir.', [
    { text: 'Vazgeç', style: 'cancel' },
    { text: 'Varsayılana dön', style: 'destructive', onPress: () => setGroups(clone(DEFAULT_CHECKLIST)) },
  ]);

  const save = async () => {
    setBusy(true);
    try {
      const p: BusinessProfile = { ...profile, checklist: groups };
      await saveProfile(p);
      onSaved(p);
    } catch {
      Alert.alert('Kaydedilemedi', 'Kontrol listesi kaydedilemedi. Lütfen tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={s.screen} behavior="padding">
      <TopBar title="Kontrol listesi" subtitle={`${total} madde`} onBack={onBack} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={st.info}>
          İş kaydında araçta gördüklerinizi bu listeden işaretlersiniz. Müşteri raporunda yalnızca "Takip" ve "Acil" işaretli maddeler görünür.
        </Text>
        {groups.map((g, gi) => (
          <View key={g.title} style={st.group}>
            <Text style={st.groupTitle}>{g.title.toLocaleUpperCase('tr-TR')}</Text>
            {g.items.map((it, ii) => (
              <View key={it} style={[st.row, ii > 0 && st.rowBorder]}>
                <Text style={st.item}>{it}</Text>
                <Pressable onPress={() => removeItem(gi, ii)} hitSlop={8} style={st.remove}
                  accessibilityRole="button" accessibilityLabel={`${it} maddesini çıkar`}>
                  <Text style={st.removeText}>Çıkar</Text>
                </Pressable>
              </View>
            ))}
            <View style={st.addRow}>
              <TextInput
                style={st.input}
                placeholder={`${g.title} grubuna madde ekle`}
                placeholderTextColor={t.color.text.muted}
                value={drafts[gi] ?? ''}
                maxLength={60}
                onChangeText={v => setDrafts(d => ({ ...d, [gi]: v }))}
                onSubmitEditing={() => addItem(gi)}
                returnKeyType="done"
              />
              <Pressable onPress={() => addItem(gi)} style={st.addBtn} accessibilityRole="button" accessibilityLabel="Ekle">
                <Text style={st.addText}>Ekle</Text>
              </Pressable>
            </View>
          </View>
        ))}
        <Pressable onPress={restore} style={st.restore} accessibilityRole="button">
          <Text style={st.restoreText}>Varsayılan listeye dön</Text>
        </Pressable>
        <PrimaryButton title="Kaydet" onPress={save} busy={busy} style={{ marginTop: t.spacing.md }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  info: { fontSize: 13.5, lineHeight: 19, color: '#3B4658', backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E6EAF0', padding: 14, marginBottom: 6 },
  group: { backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E6EAF0', padding: 16, marginTop: 12 },
  groupTitle: { fontSize: 12, fontWeight: '800', letterSpacing: 1.2, color: '#5E6878', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  rowBorder: { borderTopWidth: 1, borderTopColor: '#EDF0F4' },
  item: { flex: 1, fontSize: 15, color: '#0D1520' },
  remove: { minHeight: 36, paddingHorizontal: 10, justifyContent: 'center' },
  removeText: { fontSize: 14, fontWeight: '700', color: '#C2410C' },
  addRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  input: { flex: 1, borderWidth: 1, borderColor: t.color.border.default, borderRadius: 12, paddingHorizontal: 12, minHeight: 44, fontSize: 14.5, color: '#0D1520', backgroundColor: t.color.bg.base },
  addBtn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: '#0B2550', justifyContent: 'center' },
  addText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14.5 },
  restore: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 16 },
  restoreText: { fontSize: 14.5, fontWeight: '600', color: '#5E6878', textDecorationLine: 'underline' },
});
