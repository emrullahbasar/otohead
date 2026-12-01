import { getDB, getConfig, setConfig } from './database';

// İlk açılış tanıtımının (onboarding) gösterilip gösterilmeyeceği.
//
// - Daha önce tamamlandı/atlandıysa bir daha gösterilmez.
// - Tanıtım eklenmeden önce uygulamayı zaten kullanan (en az bir aracı olan)
//   kişilere de gösterilmez — uygulamayı biliyorlar; güncellemeden sonra
//   karşılarına bir anda "hoş geldiniz" çıkması yadırgatıcı olur. Bunlar
//   sessizce "tamamlandı" işaretlenir. İsteyen Ana Sayfa'daki "Nasıl
//   Kullanılır?" bağlantısından tanıtımı yine açabilir.
const ONBOARDING_KEY = 'onboardingDone';

export async function shouldShowOnboarding(): Promise<boolean> {
  try {
    if (await getConfig(ONBOARDING_KEY)) return false;
    const db = await getDB();
    const row = await db.getFirstAsync<{ c: number }>('SELECT COUNT(*) AS c FROM cars');
    if ((row?.c ?? 0) > 0) {
      await markOnboardingDone();
      return false;
    }
    return true;
  } catch {
    // Veritabanı okunamazsa tanıtımla kullanıcıyı bloklamayalım.
    return false;
  }
}

export async function markOnboardingDone(): Promise<void> {
  await setConfig(ONBOARDING_KEY, new Date().toISOString()).catch(() => {});
}
