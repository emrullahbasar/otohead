import { StyleSheet, Dimensions } from 'react-native';

// Seçim penceresinin üst sınırı ekran yüksekliğine göre: yüzde değer, yüksekliği
// belirsiz sarmalayıcıya göre hesaplanıp kısa içerikte kutuyu içerikten kısa
// çiziyor, "İptal" düğmesi kutunun dışına taşıyordu.
const MODAL_MAX_H = Dimensions.get('window').height * 0.78;
import { tokens } from '../../config/tokens';

const t = tokens;

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: t.color.bg.base,
  },

  // Araç detay header
  headerRow: {
    flexDirection: 'column',
    alignItems: 'stretch',
    paddingBottom: t.spacing.base,
    paddingHorizontal: 18,
    backgroundColor: t.color.bg.base,
    gap: t.spacing.md,
  },
  backButton: {
    ...t.typography.body,
    color: t.color.brand.primary,
    fontWeight: '600',
  },
  headerCarName: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
    color: t.color.text.primary,
  },
  headerCarSub: {
    ...t.typography.caption,
    color: t.color.text.muted,
    marginTop: 2,
  },

  // Content
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 4,
  },
  empty: {
    ...t.typography.bodySm,
    color: t.color.text.muted,
    textAlign: 'center',
    marginTop: t.spacing['3xl'],
    marginBottom: t.spacing.lg,
    fontStyle: 'italic',
  },

  // Araç Kartı
  carCard: {
    backgroundColor: t.color.bg.surface,
    borderRadius: 22,
    padding: 16,
    minHeight: 76,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E6EAF0',
  },
  carCardPressed: {
    backgroundColor: t.color.bg.muted,
  },
  carCardLeft: {
    flex: 1,
    gap: 3,
  },
  carNickname: {
    ...t.typography.h3,
    color: t.color.text.primary,
  },
  carTitle: {
    ...t.typography.bodySm,
    color: t.color.text.muted,
  },
  carYear: {
    alignSelf: 'flex-start',
    backgroundColor: t.color.brand.light,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: 2,
    borderRadius: t.radius.sm,
    marginTop: 2,
  },
  carYearText: {
    ...t.typography.caption,
    color: t.color.brand.primary,
    fontWeight: '600',
  },
  carArrow: {
    fontSize: 20,
    color: t.color.text.muted,
  },

  // Kayıt Kartı
  recordCard: {
    backgroundColor: t.color.bg.surface,
    borderRadius: 22,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E6EAF0',
  },
  recordCardPressed: {
    backgroundColor: t.color.bg.muted,
  },
  recordCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: t.spacing.xs,
  },
  recordCardArrow: {
    fontSize: 18,
    color: t.color.text.muted,
  },
  recordType: {
    fontSize: 16.5,
    fontWeight: '700',
    color: t.color.text.primary,
  },
  recordDetail: {
    ...t.typography.bodySm,
    color: t.color.text.secondary,
    marginTop: 2,
    lineHeight: 20,
  },
  // Hedef km'ye kalan mesafe satırı (RecordCard)
  kmSoon: {
    color: t.color.warning.default,
    fontWeight: '600',
  },
  kmDue: {
    color: t.color.danger.default,
    fontWeight: '700',
  },

  // Delete
  deleteAction: {
    backgroundColor: t.color.danger.default,
    justifyContent: 'center',
    alignItems: 'center',
    width: 76,
    borderRadius: t.radius.md,
    marginBottom: t.spacing.sm,
  },
  deleteActionText: {
    ...t.typography.label,
    color: '#FFFFFF',
  },

  // Form
  form: {
    backgroundColor: t.color.bg.surface,
    borderRadius: 24,
    padding: 18,
    marginBottom: t.spacing.sm,
    borderWidth: 1,
    borderColor: t.color.border.default,
  },

  // Selector
  selector: {
    borderWidth: 1,
    borderColor: t.color.border.default,
    borderRadius: 14,
    padding: t.spacing.md,
    minHeight: 50,
    marginBottom: t.spacing.sm,
    backgroundColor: t.color.bg.base,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectorText: {
    ...t.typography.body,
    color: t.color.text.primary,
  },
  selectorPlaceholder: {
    ...t.typography.body,
    color: t.color.text.muted,
  },
  selectorArrow: {
    fontSize: 18,
    color: t.color.brand.secondary,
  },

  // Input
  input: {
    borderWidth: 1,
    borderColor: t.color.border.default,
    borderRadius: 14,
    padding: t.spacing.md,
    minHeight: 50,
    justifyContent: 'center',
    marginBottom: t.spacing.sm,
    fontSize: 15,
    backgroundColor: t.color.bg.base,
    color: t.color.text.primary,
  },
  inputError: {
    borderColor: t.color.danger.default,
    backgroundColor: t.color.danger.bg,
  },
  fieldError: {
    ...t.typography.caption,
    color: t.color.danger.default,
    fontWeight: '600',
    marginTop: -2,
    marginBottom: t.spacing.sm,
    marginHorizontal: 2,
  },

  // Araç listesi araması (4+ araçta görünür)
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: t.color.border.default,
    borderRadius: t.radius.md,
    backgroundColor: t.color.bg.surface,
    paddingHorizontal: t.spacing.md,
    marginBottom: t.spacing.md,
    minHeight: 46,
  },
  searchIcon: {
    fontSize: 18,
    color: t.color.text.muted,
    marginRight: t.spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: t.spacing.sm,
    color: t.color.text.primary,
  },
  searchClear: {
    fontSize: 15,
    color: t.color.text.muted,
    paddingHorizontal: 4,
  },

  // Plaka rozeti (araç kartı + detay başlığı)
  plateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: t.color.text.primary,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  plateBadgeTr: {
    backgroundColor: '#1D4ED8',
    paddingHorizontal: 3,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  plateBadgeTrText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '700',
  },
  plateBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#111827',
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  plateAction: {
    ...t.typography.caption,
    color: t.color.brand.primary,
    fontWeight: '600',
  },

  fieldHint: {
    ...t.typography.caption,
    color: t.color.text.muted,
    marginBottom: t.spacing.sm,
    marginHorizontal: 2,
  },

  // Buttons
  button: {
    backgroundColor: t.color.brand.primary,
    borderRadius: 26,
    padding: t.spacing.base,
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: t.spacing.sm,
  },
  buttonText: {
    ...t.typography.button,
    color: '#FFFFFF',
  },
  pdfButton: {
    borderRadius: t.radius.lg,
    padding: t.spacing.base,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: t.color.brand.primary,
    backgroundColor: t.color.bg.surface,
    marginTop: t.spacing.xs,
  },
  pdfButtonText: {
    ...t.typography.button,
    color: t.color.brand.primary,
  },
  pdfHint: {
    ...t.typography.caption,
    color: t.color.text.muted,
    textAlign: 'center',
    marginTop: t.spacing.sm,
    marginHorizontal: t.spacing.base,
  },
  cancelButton: {
    borderRadius: 26,
    padding: t.spacing.base,
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: t.color.border.default,
    backgroundColor: t.color.bg.surface,
  },
  cancelText: {
    ...t.typography.button,
    color: t.color.text.secondary,
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(13, 21, 32, 0.55)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: t.color.bg.surface,
    borderTopLeftRadius: t.radius.xl,
    borderTopRightRadius: t.radius.xl,
    padding: t.spacing.lg,
    maxHeight: MODAL_MAX_H,
    borderTopWidth: 1,
    borderTopColor: t.color.border.default,
  },
  modalTitle: {
    ...t.typography.h2,
    color: t.color.text.primary,
    marginBottom: t.spacing.base,
    textAlign: 'center',
  },
  modalItem: {
    padding: t.spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: t.color.border.divider,
  },
  modalItemText: {
    ...t.typography.body,
    color: t.color.text.secondary,
  },
  modalCancel: {
    marginTop: t.spacing.md,
    padding: t.spacing.base,
    alignItems: 'center',
  },

  // Detail Modal
  detailOverlay: {
    flex: 1,
    backgroundColor: 'rgba(13, 21, 32, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: t.spacing.lg,
  },
  detailBox: {
    backgroundColor: t.color.bg.surface,
    borderRadius: t.radius.xl,
    width: '100%',
    maxHeight: '85%',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: t.color.border.default,
  },
  detailHeader: {
    backgroundColor: t.color.bg.base,
    padding: t.spacing.lg,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: t.color.border.default,
  },
  detailType: {
    ...t.typography.h2,
    color: t.color.brand.primary,
  },
  detailClose: {
    fontSize: 20,
    color: t.color.text.muted,
  },
  detailContent: {
    padding: t.spacing.lg,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: t.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: t.color.border.divider,
  },
  detailRowLabel: {
    ...t.typography.bodySm,
    color: t.color.text.muted,
  },
  detailRowValue: {
    ...t.typography.bodySm,
    fontWeight: '600',
    color: t.color.text.primary,
  },
  detailNoteBox: {
    paddingVertical: t.spacing.md,
  },
  detailNote: {
    ...t.typography.body,
    color: t.color.text.secondary,
    marginTop: 4,
    lineHeight: 22,
  },
  detailLabel: {
    ...t.typography.label,
    color: t.color.brand.secondary,
    marginBottom: t.spacing.xs,
    marginTop: t.spacing.md,
    // textTransform:'uppercase' kaldırıldı (Türkçe "i" -> yanlışlıkla "I" olur,
    // "İ" olmalı) — etiketler artık zaten doğru Türkçe büyük harfle yazılı.
  },
  detailInput: {
    borderWidth: 1,
    borderColor: t.color.border.default,
    borderRadius: t.radius.md,
    padding: t.spacing.md,
    fontSize: 15,
    backgroundColor: t.color.bg.base,
    color: t.color.text.primary,
    marginBottom: 4,
  },
  detailActions: {
    padding: t.spacing.base,
    borderTopWidth: 1,
    borderTopColor: t.color.border.default,
    gap: t.spacing.sm,
  },
  detailEditBtn: {
    backgroundColor: t.color.brand.primary,
    borderRadius: t.radius.lg,
    padding: t.spacing.base,
    alignItems: 'center',
  },
  detailEditBtnText: {
    ...t.typography.button,
    color: '#FFFFFF',
  },
  detailSaveBtn: {
    backgroundColor: t.color.brand.secondary,
    borderRadius: t.radius.lg,
    padding: t.spacing.base,
    alignItems: 'center',
  },
  detailSaveBtnText: {
    ...t.typography.button,
    color: '#FFFFFF',
  },
  detailCancelBtn: {
    borderRadius: t.radius.lg,
    padding: t.spacing.base,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: t.color.border.default,
    backgroundColor: t.color.bg.surface,
  },
  detailCancelBtnText: {
    ...t.typography.button,
    color: t.color.text.secondary,
  },
});