import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, Image, KeyboardAvoidingView, Alert, LayoutChangeEvent,
} from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import { BizJob, BizVehicle, ChecklistGroup, InspectionItem, JobOperation } from '../types';
import { listParts, saveJob } from '../repo';
import {
  addMonths, completeWarranty, displayDate, fmtNum, fromIso, toInt, toIso, todayIso,
} from '../format';
import { pickPhoto } from '../scanPlate';
import { formatPlate } from '../../utils/plate';
import { Field, PrimaryButton, Segmented, SectionTitle, TopBar, s, t } from '../ui';
import InspectionSection from '../InspectionSection';
import { CameraIcon, GalleryIcon } from '../Icons';

const MAX_PHOTOS = 6;
const ROW_H = 48;
const WARRANTY_MONTHS = [3, 6, 12, 24];
const NEXT_KM_STEPS = [10000, 15000];

type Key = 'ops' | 'km' | 'wDesc' | 'wTerm' | 'next';
type Err = Partial<Record<Key, string>>;

interface Props {
  vehicle: BizVehicle;
  initial?: BizJob;
  onBack: () => void;
  onSaved: (job: BizJob) => void;
  checklist: ChecklistGroup[];
}

export default function JobFormScreen({ vehicle, initial, onBack, onSaved, checklist }: Props) {
  const [date, setDate] = useState(initial?.date ?? todayIso());
  const [km, setKm] = useState(initial?.km ? String(initial.km) : '');
  const [ops, setOps] = useState<JobOperation[]>(initial?.operations.length ? initial.operations : [{ title: '', part: '' }]);
  const [photos, setPhotos] = useState<string[]>(initial?.photos ?? []);
  const [labor, setLabor] = useState(initial?.laborCost ? String(initial.laborCost) : '');
  const [parts, setParts] = useState(initial?.partsCost ? String(initial.partsCost) : '');
  // Kimi usta ücreti işçilik/parça diye böler, kimi tek toplam verir.
  const [costMode, setCostMode] = useState<'split' | 'total'>(initial?.costMode ?? 'split');
  const [total, setTotal] = useState(initial?.totalCost ? String(initial.totalCost) : '');
  const [note, setNote] = useState(initial?.note ?? '');
  const [inspection, setInspection] = useState<InspectionItem[]>(initial?.inspection ?? []);
  const [hasWarranty, setHasWarranty] = useState<'no' | 'yes'>(initial?.warranty ? 'yes' : 'no');
  const [wDesc, setWDesc] = useState(initial?.warranty?.description ?? '');
  const [wMonths, setWMonths] = useState(initial?.warranty?.months ? String(initial.warranty.months) : '');
  const [wKm, setWKm] = useState(initial?.warranty?.km ? String(initial.warranty.km) : '');
  const [hasNext, setHasNext] = useState<'no' | 'yes'>(initial?.nextService ? 'yes' : 'no');
  const [nextDate, setNextDate] = useState(initial?.nextService?.date ?? '');
  const [nextKm, setNextKm] = useState(initial?.nextService?.km ? String(initial.nextService.km) : '');
  const [picker, setPicker] = useState<'date' | 'next' | null>(null);
  const [partList, setPartList] = useState<string[]>([]);
  const [focusedPart, setFocusedPart] = useState<number | null>(null);
  const [err, setErr] = useState<Err>({});
  const [busy, setBusy] = useState(false);

  const scrollRef = useRef<ScrollView>(null);
  const anchors = useRef<Partial<Record<Key, number>>>({});
  const anchor = (k: Key) => (e: LayoutChangeEvent) => { anchors.current[k] = e.nativeEvent.layout.y; };

  useEffect(() => { listParts().then(setPartList).catch(() => {}); }, []);

  const clear = (k: Key) => err[k] && setErr(e => ({ ...e, [k]: undefined }));

  const setOp = (i: number, patch: Partial<JobOperation>) => {
    setOps(list => list.map((o, idx) => (idx === i ? { ...o, ...patch } : o)));
    clear('ops');
  };

  const addPhoto = async (fromCamera: boolean) => {
    if (photos.length >= MAX_PHOTOS) return;
    const uri = await pickPhoto(fromCamera);
    if (uri) setPhotos(p => [...p, uri]);
  };

  const suggestions = (i: number): string[] => {
    const q = (ops[i]?.part ?? '').trim().toLocaleLowerCase('tr-TR');
    if (!q) return [];
    return partList.filter(p => p.toLocaleLowerCase('tr-TR').includes(q) && p.toLocaleLowerCase('tr-TR') !== q).slice(0, 4);
  };

  const submit = async () => {
    const e: Err = {};
    const cleanOps = ops
      .map(o => ({ title: o.title.trim(), part: o.part?.trim() || undefined }))
      .filter(o => o.title);
    const kmNum = toInt(km);
    if (!kmNum) e.km = 'Aracın şu anki kilometresini yazın.';
    if (!cleanOps.length) e.ops = 'En az bir yapılan işlem yazın.';
    if (hasWarranty === 'yes') {
      if (!wDesc.trim()) e.wDesc = 'Garantinin neyi kapsadığını yazın. Örnek: Ön fren balatası';
      if (!toInt(wMonths) && !toInt(wKm)) e.wTerm = 'Garanti süresi (ay) ya da kilometresi girin.';
    }
    if (hasNext === 'yes') {
      const nk = toInt(nextKm);
      if (!nextDate && !nk) e.next = 'Sonraki bakım için tarih ya da kilometre girin.';
      else if (nk && kmNum && nk <= kmNum) e.next = 'Sonraki bakım kilometresi şu anki kilometreden büyük olmalı.';
      else if (nextDate && nextDate <= date) e.next = 'Sonraki bakım tarihi iş tarihinden sonra olmalı.';
    }
    setErr(e);
    const order: Key[] = ['km', 'ops', 'wDesc', 'wTerm', 'next'];
    const first = order.find(k => e[k]);
    if (first) {
      // Süre hatası garanti bölümünün içinde; bölümün başına kaydırılır.
      const y = anchors.current[first === 'wTerm' ? 'wDesc' : first];
      if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 16), animated: true });
      return;
    }

    setBusy(true);
    try {
      const job = await saveJob({
        vehicleId: vehicle.id,
        date,
        km: kmNum,
        operations: cleanOps,
        costMode,
        // Yalnızca seçili biçimin değerleri saklanır; diğeri temizlenir ki
        // raporda eski/gizli bir tutar görünmesin.
        laborCost: costMode === 'split' ? toInt(labor) : undefined,
        partsCost: costMode === 'split' ? toInt(parts) : undefined,
        totalCost: costMode === 'total' ? toInt(total) : undefined,
        note: note.trim() || undefined,
        photos,
        warranty: hasWarranty === 'yes'
          ? completeWarranty({ description: wDesc.trim(), months: toInt(wMonths), km: toInt(wKm) }, date, kmNum)
          : undefined,
        nextService: hasNext === 'yes' ? { date: nextDate || undefined, km: toInt(nextKm) } : undefined,
        // Hedef km, kaydetme anındaki iş km'sinden yeniden hesaplanır (km sonradan değiştiyse).
        inspection: inspection.length
          ? inspection.map(i => ({
              ...i,
              note: i.note?.trim() || undefined,
              dueKm: i.status === 'watch' && i.withinKm && kmNum ? kmNum + i.withinKm : undefined,
            }))
          : undefined,
      }, initial);
      onSaved(job);
    } catch {
      Alert.alert('Kaydedilemedi', 'İş kaydı kaydedilemedi. Lütfen tekrar deneyin.');
    } finally {
      setBusy(false);
    }
  };

  const kmNum = toInt(km);

  return (
    <KeyboardAvoidingView style={s.screen} behavior="padding">
      <TopBar title={initial ? 'İşi Düzenle' : 'Yeni İş Kaydı'} subtitle={formatPlate(vehicle.plate)} onBack={onBack} />
      <ScrollView ref={scrollRef} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View onLayout={anchor('km')} />
        <View style={[s.row, { gap: t.spacing.sm, alignItems: 'flex-start' }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>TARİH</Text>
            {/* Tarih (dokunulabilir kutu) ile km (yazı alanı) aynı yükseklikte
                olsun diye ikisine de sabit ROW_H verilir. */}
            <Pressable onPress={() => setPicker('date')} style={[s.input, { justifyContent: 'center', height: ROW_H, paddingVertical: 0 }]}
              accessibilityRole="button" accessibilityLabel={`İş tarihi ${displayDate(date)}`}>
              <Text style={{ fontSize: 15, color: t.color.text.primary }}>{displayDate(date)}</Text>
            </Pressable>
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Kilometre" placeholder="ör. 85.000" value={kmNum ? fmtNum(kmNum) : ''}
              onChangeText={v => { setKm(v.replace(/\D/g, '')); clear('km'); }} keyboardType="number-pad" maxLength={11} error={err.km}
              style={{ height: ROW_H, paddingVertical: 0 }} />
          </View>
        </View>

        <View onLayout={anchor('ops')} />
        <SectionTitle>Yapılan işlemler</SectionTitle>
        {ops.map((o, i) => (
          <View key={i} style={[s.card, { paddingBottom: 4 }]}>
            <View style={[s.row, { justifyContent: 'space-between', marginBottom: 6 }]}>
              <Text style={s.label}>{`İŞLEM ${i + 1}`}</Text>
              {ops.length > 1 && (
                <Pressable onPress={() => setOps(list => list.filter((_, idx) => idx !== i))} hitSlop={10}
                  accessibilityRole="button" accessibilityLabel={`İşlem ${i + 1}'i kaldır`}>
                  <Text style={{ color: t.color.danger.default, fontWeight: '600', fontSize: 13 }}>Kaldır</Text>
                </Pressable>
              )}
            </View>
            <Field placeholder="ör. Ön fren balatası değişimi" value={o.title}
              onChangeText={v => setOp(i, { title: v })} maxLength={80}
              error={i === 0 ? err.ops : undefined} />
            <Field placeholder="Kullanılan parça / marka (isteğe bağlı)" value={o.part ?? ''}
              onChangeText={v => setOp(i, { part: v })} maxLength={80}
              onFocus={() => setFocusedPart(i)} onBlur={() => setTimeout(() => setFocusedPart(f => (f === i ? null : f)), 150)} />
            {focusedPart === i && suggestions(i).length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -6, marginBottom: 10 }}>
                {suggestions(i).map(sug => (
                  <Pressable key={sug} onPress={() => setOp(i, { part: sug })}
                    style={{ backgroundColor: t.color.brand.light, borderRadius: t.radius.full, paddingHorizontal: 10, paddingVertical: 5 }}>
                    <Text style={{ color: t.color.brand.primary, fontSize: 13, fontWeight: '600' }}>{sug}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ))}
        <Pressable onPress={() => setOps(list => [...list, { title: '', part: '' }])} style={{ paddingVertical: 8 }}
          accessibilityRole="button">
          <Text style={{ color: t.color.brand.primary, fontWeight: '600' }}>+ İşlem ekle</Text>
        </Pressable>

        <SectionTitle>{`Fotoğraflar (${photos.length}/${MAX_PHOTOS})`}</SectionTitle>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map((p, i) => (
            <View key={p}>
              <Image source={{ uri: p }} style={{ width: 96, height: 96, borderRadius: t.radius.md, backgroundColor: t.color.bg.muted }} />
              <Pressable onPress={() => setPhotos(list => list.filter((_, idx) => idx !== i))} hitSlop={8}
                accessibilityLabel={`Fotoğraf ${i + 1}'i kaldır`}
                style={{ position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✕</Text>
              </Pressable>
            </View>
          ))}
        </View>
        {photos.length < MAX_PHOTOS && (
          <View style={[s.row, { gap: t.spacing.sm, marginTop: t.spacing.sm }]}>
            <PhotoBtn label="Fotoğraf çek" icon={<CameraIcon size={18} color={t.color.text.secondary} />} onPress={() => addPhoto(true)} />
            <PhotoBtn label="Galeriden" icon={<GalleryIcon size={18} color={t.color.text.secondary} />} onPress={() => addPhoto(false)} />
          </View>
        )}
        <Text style={[s.hint, { marginBottom: t.spacing.sm }]}>Önce/sonra ve değişen parçanın fotoğrafı müşteriye güven verir.</Text>

        <SectionTitle>Ücret</SectionTitle>
        <Segmented value={costMode} onChange={setCostMode}
          options={[{ value: 'split', label: 'İşçilik + Parça' }, { value: 'total', label: 'Toplam tutar' }]} />
        <View style={{ height: t.spacing.md }} />
        {costMode === 'split' ? (
          <>
            <View style={[s.row, { gap: t.spacing.sm }]}>
              <View style={{ flex: 1 }}>
                <Field label="İşçilik (₺)" value={toInt(labor) ? fmtNum(toInt(labor)) : ''}
                  onChangeText={v => setLabor(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={11} placeholder="0" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Parça (₺)" value={toInt(parts) ? fmtNum(toInt(parts)) : ''}
                  onChangeText={v => setParts(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={11} placeholder="0" />
              </View>
            </View>
            {(toInt(labor) || toInt(parts)) ? (
              <Text style={[s.hint, { marginTop: -6, fontWeight: '600', color: t.color.text.secondary }]}>
                Toplam: {fmtNum((toInt(labor) ?? 0) + (toInt(parts) ?? 0))} ₺
              </Text>
            ) : null}
          </>
        ) : (
          <Field label="Toplam tutar (₺)" value={toInt(total) ? fmtNum(toInt(total)) : ''}
            onChangeText={v => setTotal(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={11} placeholder="0" />
        )}
        <Text style={[s.hint, { marginTop: -4, marginBottom: t.spacing.sm }]}>Ücret isteğe bağlıdır; boş bırakırsanız raporda görünmez.</Text>

        <Field label="Usta notu" optional multiline maxLength={400} value={note} onChangeText={setNote}
          placeholder="ör. Ön lastikler 5.000 km içinde değişmeli." />

        <InspectionSection groups={checklist} value={inspection} onChange={setInspection} jobDate={date} jobKm={kmNum} />

        <View onLayout={anchor('wDesc')} />
        <SectionTitle>Garanti</SectionTitle>
        <Segmented value={hasWarranty} onChange={v => { setHasWarranty(v); clear('wDesc'); clear('wTerm'); }}
          options={[{ value: 'no', label: 'Garanti yok' }, { value: 'yes', label: 'Garanti başlat' }]} />
        {hasWarranty === 'yes' && (
          <View style={{ marginTop: t.spacing.md }}>
            <Field label="Garanti kapsamı" placeholder="ör. Ön fren balatası ve işçilik" value={wDesc}
              onChangeText={v => { setWDesc(v); clear('wDesc'); }} error={err.wDesc} maxLength={100} />
            <Text style={s.label}>SÜRE</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: t.spacing.sm }}>
              {WARRANTY_MONTHS.map(m => (
                <Chip key={m} label={m % 12 === 0 ? `${m / 12} yıl` : `${m} ay`} active={toInt(wMonths) === m}
                  onPress={() => { setWMonths(toInt(wMonths) === m ? '' : String(m)); clear('wTerm'); }} />
              ))}
            </View>
            <View style={[s.row, { gap: t.spacing.sm }]}>
              <View style={{ flex: 1 }}>
                <Field placeholder="Ay" value={wMonths} onChangeText={v => { setWMonths(v.replace(/\D/g, '').slice(0, 3)); clear('wTerm'); }}
                  keyboardType="number-pad" hint="ay" />
              </View>
              <View style={{ flex: 1 }}>
                <Field placeholder="Km" value={toInt(wKm) ? fmtNum(toInt(wKm)) : ''}
                  onChangeText={v => { setWKm(v.replace(/\D/g, '')); clear('wTerm'); }} keyboardType="number-pad" maxLength={9} hint="km (isteğe bağlı)" />
              </View>
            </View>
            {err.wTerm ? <Text style={[s.error, { marginTop: -6 }]}>{err.wTerm}</Text> : null}
            {(toInt(wMonths) || (toInt(wKm) && kmNum)) ? (
              <Text style={[s.hint, { color: t.color.success.default, fontWeight: '600' }]}>
                {(() => {
                  const w = completeWarranty({ description: '', months: toInt(wMonths), km: toInt(wKm) }, date, kmNum);
                  return ['Garanti', w.endDate && `${displayDate(w.endDate)} tarihine`, w.endDate && w.endKm && 've', w.endKm && `${fmtNum(w.endKm)} km'ye`, 'kadar geçerli.']
                    .filter(Boolean).join(' ');
                })()}
              </Text>
            ) : null}
          </View>
        )}

        <View onLayout={anchor('next')} />
        <SectionTitle>Sonraki bakım</SectionTitle>
        <Segmented value={hasNext} onChange={v => { setHasNext(v); clear('next'); }}
          options={[{ value: 'no', label: 'Belirtme' }, { value: 'yes', label: 'Bakım kartı ekle' }]} />
        {hasNext === 'yes' && (
          <View style={{ marginTop: t.spacing.md }}>
            <Text style={s.label}>TARİH</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: t.spacing.sm }}>
              <Chip label="6 ay sonra" active={nextDate === addMonths(date, 6)} onPress={() => { setNextDate(addMonths(date, 6)); clear('next'); }} />
              <Chip label="1 yıl sonra" active={nextDate === addMonths(date, 12)} onPress={() => { setNextDate(addMonths(date, 12)); clear('next'); }} />
              <Chip label={nextDate && nextDate !== addMonths(date, 6) && nextDate !== addMonths(date, 12) ? displayDate(nextDate) : 'Tarih seç'}
                active={!!nextDate && nextDate !== addMonths(date, 6) && nextDate !== addMonths(date, 12)} onPress={() => setPicker('next')} />
              {nextDate ? <Chip label="Tarihi kaldır" onPress={() => setNextDate('')} /> : null}
            </View>
            <Text style={s.label}>KİLOMETRE</Text>
            {kmNum ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: t.spacing.sm }}>
                {NEXT_KM_STEPS.map(step => (
                  <Chip key={step} label={`+${fmtNum(step)} km`} active={toInt(nextKm) === kmNum + step}
                    onPress={() => { setNextKm(String(kmNum + step)); clear('next'); }} />
                ))}
              </View>
            ) : null}
            <Field placeholder="ör. 100.000" value={toInt(nextKm) ? fmtNum(toInt(nextKm)) : ''}
              onChangeText={v => { setNextKm(v.replace(/\D/g, '')); clear('next'); }} keyboardType="number-pad" maxLength={11}
              error={err.next}
              hint="Müşteri raporu OtoHead'e eklerse, bakım zamanı gelince ona hatırlatılır." />
          </View>
        )}

        <PrimaryButton title={initial ? 'Kaydet' : 'Kaydet ve Raporu Gör'} onPress={submit} busy={busy} style={{ marginTop: t.spacing.lg }} />
      </ScrollView>

      <DateTimePickerModal
        isVisible={picker !== null}
        mode="date"
        date={fromIso(picker === 'next' && nextDate ? nextDate : date)}
        minimumDate={picker === 'next' ? fromIso(date) : undefined}
        maximumDate={picker === 'date' ? new Date() : undefined}
        display="inline"
        onConfirm={d => {
          if (picker === 'date') setDate(toIso(d)); else { setNextDate(toIso(d)); clear('next'); }
          setPicker(null);
        }}
        onCancel={() => setPicker(null)}
        confirmTextIOS="Tamam"
        cancelTextIOS="Vazgeç"
        pickerContainerStyleIOS={{ backgroundColor: '#FFFFFF' }}
        textColor="#0D1520"
        isDarkModeEnabled={false}
      />
    </KeyboardAvoidingView>
  );
}

function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={{
        borderRadius: t.radius.full, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1,
        borderColor: active ? t.color.brand.primary : t.color.border.default,
        backgroundColor: active ? t.color.brand.primary : t.color.bg.surface,
      }}
    >
      <Text style={{ fontSize: 13, fontWeight: '600', color: active ? '#fff' : t.color.text.secondary }}>{label}</Text>
    </Pressable>
  );
}

function PhotoBtn({ label, icon, onPress }: { label: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [{
        flex: 1, height: 44, borderRadius: t.radius.md, borderWidth: 1, borderStyle: 'dashed',
        borderColor: t.color.border.strong, alignItems: 'center', justifyContent: 'center',
        flexDirection: 'row', gap: 8,
      }, pressed && { opacity: 0.6 }]}
    >
      {icon}
      <Text style={{ fontWeight: '600', color: t.color.text.secondary }}>{label}</Text>
    </Pressable>
  );
}
