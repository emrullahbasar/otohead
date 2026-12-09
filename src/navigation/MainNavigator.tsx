import React, { useCallback, useEffect, useState } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MainTabParamList } from './types';
import { FloatingTabBar, StatusBarShield, TabSpec } from './FloatingTabBar';
import { HomeIcon, FuelIcon, CarIcon, ChatIcon } from '../components/icons';
import { findMostUrgentMaintenance } from '../services/kmAlerts';
import { findDanismanlikAlerts } from '../services/danismanlikAlerts';
import { getConfig, setConfig } from '../services/database';

// "Görüldü" takip anahtarları — rozet, kullanıcı ilgili sekmeye girip durumu
// gördüğünde söner (bakımın kendisi düzelmiş olmasa bile). Kayıtlarım
// düğmesindeki "okunmadı" noktasından (unread_suggestion_reply/unread_evaluation_reply)
// BİLEREK ayrı tutuldu — o, yalnızca ilgili kayıt açılınca söner; bu rozet ise
// sekmeye girince söner.
const SEEN_MAINTENANCE_KEY  = 'seenMaintenanceAlertKey';
const SEEN_DANISMANLIK_KEYS = {
  suggestion: 'tabSeenSuggestion',
  evaluation: 'tabSeenEvaluation',
  sell:       'tabSeenSell',
} as const;

import HomeScreen        from '../screens/HomeScreen/HomeScreen';
import FuelScreen        from '../screens/FuelScreen/FuelScreen';
import MaintenanceScreen from '../screens/ManintenanceScreen/MaintenanceScreen';
import ProPaywallHost from '../components/ProPaywallHost';
import { linkAccount } from '../services/subscriptions';
import SuggestionsScreen from '../screens/SuggestionsScreen/SuggestionsScreen';

const Tab = createBottomTabNavigator<MainTabParamList>();

const TAB_SPECS: Record<keyof MainTabParamList, TabSpec> = {
  'Ana Sayfa':     { label: 'Ana Sayfa',     Icon: HomeIcon },
  'Yakıt':         { label: 'Yakıt Takip',   Icon: FuelIcon },
  'Araç Yönetimi': { label: 'Araç Yönetimi', Icon: CarIcon },
  'Araç Öneri':    { label: 'Danışmanlık',   Icon: ChatIcon },
};

function MainNavigatorInner() {
  // İki sekme rozeti de aynı desenle çalışır: bir "acil durum" varsa VE
  // kullanıcı onu daha önce görmediyse (bkz. SEEN_*_KEY) kırmızı nokta yanar.
  // useFocusEffect burada çalışmaz (bu bileşen bir ekran değil, navigator'ın
  // kendisi) — bunun yerine her sekme değişiminde (screenListeners.focus)
  // tazelenir; ilgili sekmeye girildiğinde ise (Tab.Screen'in kendi
  // listeners.focus'u) "görüldü" olarak işaretlenip söner.
  const [hasMaintenanceAlert,  setHasMaintenanceAlert]  = useState(false);
  const [hasDanismanlikAlert, setHasDanismanlikAlert]   = useState(false);

  const refreshMaintenanceAlert = useCallback(() => {
    findMostUrgentMaintenance().then(async alert => {
      if (!alert) { setHasMaintenanceAlert(false); return; }
      const seenKey = await getConfig(SEEN_MAINTENANCE_KEY);
      setHasMaintenanceAlert(seenKey !== alert.key);
    }).catch(() => {});
  }, []);

  const markMaintenanceSeen = useCallback(() => {
    findMostUrgentMaintenance().then(alert => {
      if (alert) setConfig(SEEN_MAINTENANCE_KEY, alert.key).catch(() => {});
      setHasMaintenanceAlert(false);
    }).catch(() => {});
  }, []);

  const refreshDanismanlikAlert = useCallback(() => {
    findDanismanlikAlerts().then(async alerts => {
      let unseen = false;
      for (const a of alerts) {
        const seen = await getConfig(SEEN_DANISMANLIK_KEYS[a.target]);
        if (seen !== a.signature) { unseen = true; break; }
      }
      setHasDanismanlikAlert(unseen);
    }).catch(() => {});
  }, []);

  const markDanismanlikSeen = useCallback(() => {
    findDanismanlikAlerts().then(alerts => {
      alerts.forEach(a => {
        setConfig(SEEN_DANISMANLIK_KEYS[a.target], a.signature).catch(() => {});
      });
      setHasDanismanlikAlert(false);
    }).catch(() => {});
  }, []);

  const refreshAll = useCallback(() => {
    refreshMaintenanceAlert();
    refreshDanismanlikAlert();
  }, [refreshMaintenanceAlert, refreshDanismanlikAlert]);

  useEffect(() => { refreshAll(); }, [refreshAll]);

  return (
    <Tab.Navigator
      screenListeners={{ focus: refreshAll }}
      screenOptions={{ headerShown: false }}
      screenLayout={({ children }) => <StatusBarShield>{children}</StatusBarShield>}
      tabBar={props => (
        <FloatingTabBar
          {...props}
          specs={TAB_SPECS}
          badges={{ 'Araç Yönetimi': hasMaintenanceAlert, 'Araç Öneri': hasDanismanlikAlert }}
        />
      )}
    >
      <Tab.Screen name="Ana Sayfa"     component={HomeScreen} />
      <Tab.Screen name="Yakıt"         component={FuelScreen} />
      <Tab.Screen
        name="Araç Yönetimi"
        component={MaintenanceScreen}
        listeners={{ focus: markMaintenanceSeen }}
      />
      <Tab.Screen
        name="Araç Öneri"
        component={SuggestionsScreen}
        listeners={{ focus: markDanismanlikSeen }}
      />
    </Tab.Navigator>
  );
}

export default function MainNavigator() {
  // Bireysel modda abonelik kimliği anonimdir (işletme hesabına bağlı kalmasın).
  React.useEffect(() => { linkAccount(null).catch(() => {}); }, []);
  return (
    <>
      <MainNavigatorInner />
      <ProPaywallHost />
    </>
  );
}
