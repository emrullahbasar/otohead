// Ustanın kontrol listesi: varsayılan maddeler ve rapora girecek kısmın
// süzülmesi. Usta listeyi Ayarlar > Kontrol listesi'nden değiştirebilir;
// değiştirilmiş liste işletme profilinde (dolayısıyla hesabında) saklanır.
import { BusinessProfile, ChecklistGroup, InspectionItem } from './types';

// "Diğer" boş başlar: ustanın kendi eklediği maddeler için (boş grup iş
// formunda görünmez, yalnızca Ayarlar > Kontrol listesi'nde).
export const DEFAULT_CHECKLIST: ChecklistGroup[] = [
  { title: 'Motor', items: ['Motor yağı seviyesi', 'Yağ kaçakları', 'Triger kayışı / zinciri', 'V kayışı', 'Soğutma suyu', 'Hortumlar ve radyatör'] },
  { title: 'Fren', items: ['Balatalar', 'Diskler', 'Fren hidroliği'] },
  { title: 'Alt takım', items: ['Amortisörler', 'Rotil ve rot başları', 'Salıncak burçları', 'Aks körükleri'] },
  { title: 'Lastikler', items: ['Lastikler'] },
  { title: 'Diğer', items: [] },
];

// Raporda "Takip" maddelerinin altındaki açıklama.
export const WATCH_NOTE = 'Sonraki bakımda bakılacak';

export const MAX_CHECK_ITEMS = 40;      // bkz. firestore.rules (rapor boyutu)
export const CHECK_DISCLAIMER = 'Kontroller gözle yapılmıştır; ayrıntılı test yapılmamıştır.';

export function getChecklist(profile?: BusinessProfile | null): ChecklistGroup[] {
  const c = profile?.checklist;
  return c && c.some(g => g.items.length) ? c : DEFAULT_CHECKLIST;
}

// Müşteriye giden kısım: yalnızca "acil" ve "takip" (önce acil). "İyi"
// işaretlenenler bilerek dahil edilmez.
export function reportIssues(items?: InspectionItem[]): InspectionItem[] {
  if (!items) return [];
  const rank = { urgent: 0, watch: 1, ok: 2 } as const;
  return items.filter(i => i.status !== 'ok').sort((a, b) => rank[a.status] - rank[b.status]);
}

export const STATUS_LABEL = { ok: 'İyi', watch: 'Takip edilmeli', urgent: 'Acil' } as const;
