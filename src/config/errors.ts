// Uygulama genelinde kullanılan hata tipleri
export class DatabaseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseError';
  }
}

// Hata mesajını kullanıcı dostu stringe çevir
export const getErrorMessage = (error: unknown): string => {
  // DatabaseError mesajları zaten Türkçe ve işleme özel ("Kayıt silinemedi.",
  // "Araçlar yüklenemedi." …); eskiden hepsi "kaydedilirken" diye gösteriliyordu.
  if (error instanceof DatabaseError) return error.message || 'Veri işlenirken bir hata oluştu.';
  if (error instanceof Error) return error.message;
  return 'Beklenmeyen bir hata oluştu.';
};
