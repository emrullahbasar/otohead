import { StyleSheet } from 'react-native';
import { tokens } from '../../config/tokens';

export const t = tokens;
export const NAVY = '#0B2550';
export const NAVY_2 = '#13366B';
export const CREAM = '#F4F1E8';
const INK = '#0D1520';
const MUTED = '#5E6878';

export const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: t.color.bg.base },
  content: { paddingHorizontal: 18, paddingBottom: 12 },

  // Başlık
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 18 },
  headerText: { flex: 1, paddingRight: 12 },
  eyebrow: { fontSize: 14, color: MUTED, fontWeight: '500', marginBottom: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '800', color: INK, letterSpacing: -0.8, flexShrink: 1 },
  logo: { width: 46, height: 46, borderRadius: 12 },

  // Canlı kapsül
  hero: {
    backgroundColor: NAVY, borderRadius: 28, padding: 18, paddingTop: 16,
    shadowColor: '#0A1E40', shadowOffset: { width: 0, height: 14 }, shadowOpacity: 0.25, shadowRadius: 22, elevation: 10,
    zIndex: 2,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  heroDot: { width: 9, height: 9, borderRadius: 5 },
  heroEyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4, color: 'rgba(244,241,232,0.85)' },
  // Halka ortada üstte, bilgiler altında tek satırlar halinde ortalı.
  heroBody: { alignItems: 'center', gap: 12 },
  ringNum: { width: 70, textAlign: 'center', fontSize: 26, fontWeight: '800', color: CREAM, letterSpacing: -0.5 },
  ringUnit: { fontSize: 12, fontWeight: '600', color: 'rgba(244,241,232,0.75)', marginTop: -2 },
  heroTexts: { alignItems: 'center', alignSelf: 'stretch' },
  heroType: { fontSize: 15, fontWeight: '600', color: 'rgba(244,241,232,0.8)', textAlign: 'center' },
  heroBig: { fontSize: 25, lineHeight: 30, fontWeight: '800', color: CREAM, letterSpacing: -0.5, marginTop: 1, textAlign: 'center' },
  heroSub: { fontSize: 14, color: 'rgba(244,241,232,0.78)', marginTop: 4, lineHeight: 19, textAlign: 'center' },
  heroBtn: {
    marginTop: 16, minHeight: 50, borderRadius: 25, backgroundColor: CREAM,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  heroBtnText: { fontSize: 16, fontWeight: '700', color: NAVY },
  peek: {
    marginHorizontal: 14, marginTop: -16, paddingTop: 24, paddingBottom: 12, paddingHorizontal: 16,
    backgroundColor: '#E3E8F1', borderBottomLeftRadius: 20, borderBottomRightRadius: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 1,
  },
  peekText: { fontSize: 14, color: '#3B4658', flex: 1, paddingRight: 8 },
  peekStrong: { fontSize: 14, fontWeight: '800', color: INK },

  // Bölüm başlıkları
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 28, marginBottom: 12 },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: INK, letterSpacing: -0.5 },
  sectionLink: { fontSize: 15, fontWeight: '700', color: t.color.brand.primary, paddingVertical: 6, paddingLeft: 12 },

  // Bir bakışta
  glance: { flexDirection: 'row', gap: 12 },
  glanceCol: { flex: 1, gap: 12 },
  tile: {
    backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16,
    borderWidth: 1, borderColor: '#E6EAF0',
  },
  tileTall: { flex: 1 },
  tileLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileLabel: { fontSize: 13, fontWeight: '600', color: MUTED },
  tileValue: { fontSize: 34, fontWeight: '800', color: INK, letterSpacing: -1, marginTop: 6 },
  tileValueSm: { fontSize: 26, fontWeight: '800', color: INK, letterSpacing: -0.6, marginTop: 4 },
  tileUnit: { fontSize: 14, fontWeight: '600', color: MUTED, letterSpacing: 0 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  deltaText: { fontSize: 13, fontWeight: '700' },
  tileNote: { fontSize: 12.5, color: MUTED, marginTop: 4, lineHeight: 17 },
  monthRow: {
    marginTop: 12, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E6EAF0',
    paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  monthLabel: { fontSize: 14, color: MUTED, fontWeight: '600' },
  monthValue: { fontSize: 17, fontWeight: '800', color: INK },
  emptyTile: {
    backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18, borderWidth: 1, borderColor: '#E6EAF0',
    flexDirection: 'row', alignItems: 'center', gap: 14,
  },
  emptyIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#EEF2F8', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: INK },
  emptyText: { fontSize: 13.5, color: MUTED, marginTop: 2, lineHeight: 18 },

  // Sonra sırada
  list: { backgroundColor: '#FFFFFF', borderRadius: 22, borderWidth: 1, borderColor: '#E6EAF0', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14, minHeight: 68 },
  rowBorder: { borderTopWidth: 1, borderTopColor: '#EDF0F4' },
  rowIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EEF2F8', alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 16, fontWeight: '700', color: INK },
  rowSub: { fontSize: 13.5, color: MUTED, marginTop: 2 },
  rowRight: { alignItems: 'flex-end' },
  rowValue: { fontSize: 17, fontWeight: '800', color: INK },
  rowValueSub: { fontSize: 12.5, color: MUTED, marginTop: 2 },

  pressed: { opacity: 0.75 },

  // Alt bilgi
  footer: { alignItems: 'center', paddingTop: 28, paddingBottom: 8 },
  footerLinks: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  footerText: { fontSize: 12.5, color: t.color.text.muted, textAlign: 'center' },

  // Araç seçici
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(8,16,32,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: t.color.bg.base, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 18, paddingTop: 10 },
  sheetHandle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#CDD3DD', marginBottom: 14 },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: INK, marginBottom: 10 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, paddingHorizontal: 14, borderRadius: 16, marginBottom: 6, backgroundColor: '#FFFFFF' },
  sheetRowActive: { borderWidth: 1.5, borderColor: t.color.brand.primary },
  sheetName: { fontSize: 16, fontWeight: '700', color: INK },
  sheetSub: { fontSize: 13, color: MUTED, marginTop: 1 },
});
