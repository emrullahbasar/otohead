// Uygulamanın hangi rolle açılacağı: Bireysel (araç sahibi) ya da İşletme
// (servis/atölye). İlk açılışta bir kez seçilir, ayarlardan değiştirilebilir.
import { createContext, useContext } from 'react';
import { getConfig, setConfig } from './database';

export type AppRole = 'personal' | 'business';
const ROLE_KEY = 'appRole';

export const getAppRole = async (): Promise<AppRole | null> => {
  const v = await getConfig(ROLE_KEY);
  return v === 'business' || v === 'personal' ? v : null;
};

export const saveAppRole = (r: AppRole) => setConfig(ROLE_KEY, r);

// Ekranların rolü değiştirebilmesi için (ör. "Bireysel moda geç").
export const RoleContext = createContext<{ role: AppRole; switchRole: (r: AppRole) => void }>({
  role: 'personal',
  switchRole: () => {},
});
export const useAppRole = () => useContext(RoleContext);
