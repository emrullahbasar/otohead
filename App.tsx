import 'react-native-gesture-handler';
import './src/utils/alertFix';
import { enableScreens } from 'react-native-screens';
enableScreens(true);

import React, { useEffect, useRef, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { initTables, getClientSecret } from './src/services/database';
import { syncPushToken } from './src/services/suggestionApi';
import { requestPermission } from './src/notifications';
import MainNavigator from './src/navigation/MainNavigator';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef } from './src/navigation/navigationRef';
import NotificationRouter from './src/notifications/NotificationRouter';
import { Modal } from 'react-native';
import Onboarding from './src/screens/Onboarding/Onboarding';
import { shouldShowOnboarding, markOnboardingDone } from './src/services/onboarding';
import RoleSelect from './src/screens/Welcome/RoleSelect';
import BusinessApp from './src/business/BusinessApp';
import { BUSINESS_ENABLED } from './src/business/flags';
import { AppRole, getAppRole, RoleContext, saveAppRole } from './src/services/appRole';

// Veritabanı/navigasyon hazır olsa bile logo ekranda en az bu kadar kalsın
// (Sahibinden/Trendyol gibi marka anı hissi versin) — hızlı cihazlarda
// splash'in göz açıp kapayana kadar kaybolmasını engeller.
const MIN_SPLASH_MS = 2000;

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [dbReady, setDbReady] = useState(false);
  const [navReady, setNavReady] = useState(false);
  // null = henüz bilinmiyor. Tanıtım gösterilecekse bildirim izni onun son
  // adımında (nedeni açıklanarak) istenir; gösterilmeyecekse eskisi gibi
  // ilk ekran çizildikten sonra.
  const [showOnboarding, setShowOnboarding] = useState<boolean | null>(null);
  // Tanıtım bu açılışta gösterildiyse izin orada soruldu (ya da kullanıcı
  // "Şimdi Değil" dedi) — kapandıktan sonra aynı oturumda tekrar sorulmasın.
  const onboardingShownRef = useRef(false);
  // Uygulama rolü: Bireysel ya da İşletme. Yeni kullanıcıya ilk açılışta bir
  // kez sorulur (RoleSelect); mevcut kullanıcılar Bireysel devam eder.
  const [role, setRole] = useState<AppRole>('personal');
  const [showRoleSelect, setShowRoleSelect] = useState(false);
  // Telefonun kendi açılış ekranı kalktı mı (rol seçimi animasyonu bunu bekler).
  const [splashHidden, setSplashHidden] = useState(false);
  const startedAtRef = useRef(Date.now());

  // Ekranlar veritabanı tabloları oluşmadan çizilirse (yeni kurulumda) ilk
  // sorgular hata verip sessizce boş kalıyordu — tablolar hazır olana kadar bekle.
  useEffect(() => {
    initTables()
      .catch(() => {})
      .then(async () => {
        const [saved, show] = await Promise.all([
          getAppRole().catch(() => null),
          shouldShowOnboarding().catch(() => false),
        ]);
        // İşletme modu kapalıyken (mağaza sürümü) herkes Bireysel.
        const effective: AppRole | null = !BUSINESS_ENABLED ? 'personal' : saved;
        if (effective) {
          setRole(effective);
          const showPersonal = effective === 'personal' && !!show;
          onboardingShownRef.current = showPersonal;
          setShowOnboarding(showPersonal);
        } else if (!show) {
          // Daha önce kullanılmış cihaz: rol sorulmaz, Bireysel devam eder.
          saveAppRole('personal').catch(() => {});
          setShowOnboarding(false);
        } else {
          // Yeni kurulum: önce rol seçimi, tanıtım seçimden sonra.
          onboardingShownRef.current = true;
          setShowOnboarding(false);
          setShowRoleSelect(true);
        }
      })
      .catch(() => setShowOnboarding(false))
      .finally(() => setDbReady(true));
  }, []);

  const syncPushAfterPermission = () => {
    getClientSecret()
      .then(secret => (secret ? syncPushToken() : undefined))
      .catch(() => {});
  };

  const chooseRole = (r: AppRole) => {
    saveAppRole(r).catch(() => {});
    setRole(r);
    setShowRoleSelect(false);
    if (r === 'personal') setShowOnboarding(true);
    // İşletme kendi tanıtımını BusinessApp içinde gösterir; bireysel tanıtım
    // (bildirim izni dahil) ileride Bireysel moda geçilirse "Nasıl Kullanılır?"tan izlenir.
    else markOnboardingDone();
  };

  const switchRole = (r: AppRole) => {
    saveAppRole(r).catch(() => {});
    setRole(r);
  };

  const finishOnboarding = () => {
    markOnboardingDone();
    setShowOnboarding(false);
    syncPushAfterPermission();
  };

  // Bildirim izni eskiden uygulama ekrana hiçbir şey çizmeden en baştan
  // isteniyordu (bağlamsız, kullanıcı henüz hiçbir şey yapmamışken) — ilk
  // ekran göründükten sonra istemek hem daha doğal hem daha yüksek kabul
  // oranı sağlar (App Store/Play Store da bu sırayı önerir).
  useEffect(() => {
    if (!navReady || showOnboarding !== false || onboardingShownRef.current || role !== 'personal') return;
    // İzin alındıktan sonra, daha önce danışmanlık kullanmış (sunucuda kaydı
    // olan) cihazlarda bildirim adresini tazele — hiç kullanmamış cihaz
    // sunucuda gereksiz kayıt açmasın diye sır yoksa atlanır.
    requestPermission()
      .catch(() => false)
      .then(async () => { if (await getClientSecret()) await syncPushToken(); })
      .catch(() => {});
  }, [navReady, showOnboarding, role]);

  // Uygulama (DB + navigasyon) hazır olduğunda splash'i hemen kapatmak yerine,
  // başlangıçtan bu yana geçen süreyi MIN_SPLASH_MS'e tamamlayıp öyle kapat —
  // yavaş açılışta ekstra bekletmez, hızlı açılışta göz kırpması gibi
  // kaybolmasını engeller.
  useEffect(() => {
    // Rol seçimi ekranında gezinme yok; logo animasyonu splash'in devamı.
    if (!dbReady || (!navReady && !showRoleSelect)) return;
    const elapsed = Date.now() - startedAtRef.current;
    const remaining = Math.max(0, MIN_SPLASH_MS - elapsed);
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {}).finally(() => setSplashHidden(true));
    }, remaining);
    return () => clearTimeout(timer);
  }, [dbReady, navReady, showRoleSelect]);

  if (!dbReady) return null;

  if (showRoleSelect) {
    return (
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <StatusBar style="light" />
          <RoleSelect onSelect={chooseRole} start={splashHidden} />
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  const isBusiness = BUSINESS_ENABLED && role === 'business';

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Uygulama her zaman açık temalı (userInterfaceStyle: light); durum
            çubuğu simgeleri de her zaman koyu olmalı. expo-status-bar kuruluydu
            ama hiç kullanılmıyordu — Android'de simgeler açık zeminde beyaz
            (fiilen görünmez) kalıyordu. */}
        <StatusBar style="dark" />
        <RoleContext.Provider value={{ role, switchRole }}>
          {/* Rol değişince gezinme yığını sıfırdan kurulsun diye key. */}
          <NavigationContainer key={role} ref={navigationRef} onReady={() => setNavReady(true)}>
            {isBusiness ? <BusinessApp /> : <MainNavigator />}
          </NavigationContainer>
        </RoleContext.Provider>
        {navReady && !isBusiness && <NotificationRouter />}
        <Modal
          visible={!!showOnboarding}
          animationType="fade"
          statusBarTranslucent
          onRequestClose={finishOnboarding}
        >
          <Onboarding onDone={finishOnboarding} />
        </Modal>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}