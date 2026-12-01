// İşletme modu veri modeli. Tarihler ISO "YYYY-AA-GG" (sıralanabilir, Firestore
// ile birebir), tutarlar kuruşsuz TL tam sayı olarak tutulur.

export interface BusinessProfile {
  name: string;
  phone: string;       // görüntülendiği gibi (ör. "0532 123 45 67")
  address: string;
  logoUri?: string;    // yoksa raporda işletme adı başlık olur
  thankYou?: string;   // raporun sonundaki teşekkür mesajı (işletme değiştirebilir)
  checklist?: ChecklistGroup[]; // ustanın kontrol listesi; yoksa varsayılan (bkz. checklist.ts)
}

// ── Kontrol listesi ─────────────────────────────────────────────────────
export interface ChecklistGroup {
  title: string;          // "Fren"
  items: string[];        // ["Ön balatalar", ...]
}

// ok: usta baktı, sorun görmedi — YALNIZCA ustanın kaydında kalır, müşteri
// raporunda GÖSTERİLMEZ (gözden kaçan bir parça için "iyi" beyanı verilmesin).
// watch: şimdilik sorun yok, sonraki bakımda bakılmalı. urgent: en kısa sürede.
export type InspectionStatus = 'ok' | 'watch' | 'urgent';

export interface InspectionItem {
  label: string;
  status: InspectionStatus;
  note?: string;          // "Ön balata %20 kaldı"
  withinKm?: number;      // takip önerisi: "X km içinde"
  dueKm?: number;         // iş km'si + withinKm (iş km'si girilmişse)
  byDate?: string;        // takip önerisi: en geç bu tarih (ISO)
}

export const DEFAULT_THANK_YOU = 'Bizi tercih ettiğiniz için teşekkür ederiz. Yolunuz açık olsun!';

export interface BizVehicle {
  id: string;
  plate: string;          // normalize (bkz. utils/plate.ts)
  brand: string;
  model: string;
  customerName: string;
  customerPhone: string;
  createdAt: string;      // ISO tarih-saat
}

export interface JobOperation {
  title: string;          // "Fren balatası değişimi"
  part?: string;          // "Bosch ön balata"
}

export interface Warranty {
  description: string;    // "Ön fren balatası"
  months?: number;
  km?: number;
  endDate?: string;       // ISO — iş tarihi + ay
  endKm?: number;         // iş km'si + km
}

export interface NextService {
  date?: string;          // ISO
  km?: number;
}

export interface BizJob {
  id: string;
  vehicleId: string;
  date: string;           // ISO
  km?: number;
  operations: JobOperation[];
  // Ücret ya işçilik + parça olarak bölünür ya da tek toplam verilir.
  costMode?: 'split' | 'total';
  laborCost?: number;
  partsCost?: number;
  totalCost?: number;
  note?: string;
  photos: string[];       // yerel dosya yolları (Firebase'e geçince indirme adresleri)
  warranty?: Warranty;
  nextService?: NextService;
  inspection?: InspectionItem[]; // yalnızca işaretlenen maddeler
  reportToken: string;    // rapor linki için tahmin edilemez kimlik
  sentAt?: string;        // "Müşteriye ilet" ile en son gönderildiği an
  createdAt: string;
}

export type JobDraft = Omit<BizJob, 'id' | 'reportToken' | 'createdAt' | 'sentAt'>;

export interface VehicleSummary extends BizVehicle {
  lastJobDate?: string;
  jobCount: number;
  activeWarranties: number;
}
