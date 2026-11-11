import 'react-native-gesture-handler';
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

// Veritabanı/navigasyon hazır olsa bile logo ekranda en az bu kadar kalsın
// (Sahibinden/Trendyol gibi marka anı hissi versin) — hızlı cihazlarda
// splash'in göz açıp kapayana kadar kaybolmasını engeller.
const MIN_SPLASH_MS = 2000;

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const [dbReady, setDbReady] = useState(false);
  const [navReady, setNavReady] = useState(false);
  const startedAtRef = useRef(Date.now());

  // Ekranlar veritabanı tabloları oluşmadan çizilirse (yeni kurulumda) ilk
  // sorgular hata verip sessizce boş kalıyordu — tablolar hazır olana kadar bekle.
  useEffect(() => {
    initTables()
      .catch(() => {})
      .finally(() => setDbReady(true));
  }, []);

  // Bildirim izni eskiden uygulama ekrana hiçbir şey çizmeden en baştan
  // isteniyordu (bağlamsız, kullanıcı henüz hiçbir şey yapmamışken) — ilk
  // ekran göründükten sonra istemek hem daha doğal hem daha yüksek kabul
  // oranı sağlar (App Store/Play Store da bu sırayı önerir).
  useEffect(() => {
    if (!navReady) return;
    // İzin alındıktan sonra, daha önce danışmanlık kullanmış (sunucuda kaydı
    // olan) cihazlarda bildirim adresini tazele — hiç kullanmamış cihaz
    // sunucuda gereksiz kayıt açmasın diye sır yoksa atlanır.
    requestPermission()
      .catch(() => false)
      .then(async () => { if (await getClientSecret()) await syncPushToken(); })
      .catch(() => {});
  }, [navReady]);

  // Uygulama (DB + navigasyon) hazır olduğunda splash'i hemen kapatmak yerine,
  // başlangıçtan bu yana geçen süreyi MIN_SPLASH_MS'e tamamlayıp öyle kapat —
  // yavaş açılışta ekstra bekletmez, hızlı açılışta göz kırpması gibi
  // kaybolmasını engeller.
  useEffect(() => {
    if (!dbReady || !navReady) return;
    const elapsed = Date.now() - startedAtRef.current;
    const remaining = Math.max(0, MIN_SPLASH_MS - elapsed);
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, remaining);
    return () => clearTimeout(timer);
  }, [dbReady, navReady]);

  if (!dbReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Uygulama her zaman açık temalı (userInterfaceStyle: light); durum
            çubuğu simgeleri de her zaman koyu olmalı. expo-status-bar kuruluydu
            ama hiç kullanılmıyordu — Android'de simgeler açık zeminde beyaz
            (fiilen görünmez) kalıyordu. */}
        <StatusBar style="dark" />
        <NavigationContainer ref={navigationRef} onReady={() => setNavReady(true)}>
          <MainNavigator />
        </NavigationContainer>
        {navReady && <NotificationRouter />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}