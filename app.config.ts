import 'dotenv/config';

// Test (geliştirme) sürümü iPhone'da mağaza sürümünün YANINA kurulabilsin diye
// ayrı kimlik ve adla derlenir: eas.json > development > env.APP_VARIANT.
// Android'de google-services.json yalnızca ana paketi tanıdığı için paket adı
// değişmez (emülatör testinde ana uygulamanın yerine geçer).
const IS_DEV = process.env.APP_VARIANT === 'development';

export default {
  expo: {
    name: IS_DEV ? 'OtoHead Dev' : 'OtoHead',
    slug: 'otohead',
    // Ayrı şema: iki uygulama aynı telefondayken linkler doğru olana gitsin.
    scheme: IS_DEV ? 'otohead-dev' : 'otohead',
    version: '1.0.1',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    ios: {
      supportsTablet: false,
      bundleIdentifier: IS_DEV ? 'com.emrullah4.otohead.dev' : 'com.emrullah4.otohead',
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
        NSCameraUsageDescription: 'Yakıt fişini ve araç plakasını okumak, servis fotoğrafı çekmek için kamera kullanılır.',
        NSPhotoLibraryUsageDescription: 'Yakıt fişi, servis fotoğrafı veya işletme logosu seçmek için galeri kullanılır.',
      },
    },
    android: {
      package: 'com.emrullah4.otohead',
      // Repoda tutulmaz (.gitignore); EAS derlemesinde GOOGLE_SERVICES_JSON dosya değişkeni olarak gelir.
      googleServicesFile: process.env.GOOGLE_SERVICES_JSON ?? './google-services.json',
      allowBackup: false,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#062651',
      },
      predictiveBackGestureEnabled: false,
      permissions: [
        'android.permission.CAMERA',
      ],
      // Expo'nun varsayılan şablon manifest'i SYSTEM_ALERT_WINDOW'u otomatik
      // ekliyor ama uygulamada hiçbir overlay/floating-window özelliği yok (SEC-015).
      // Depolama/foto izinleri de expo-image-picker kütüphanesinin kendi
      // manifestinden geliyordu (READ/WRITE_EXTERNAL_STORAGE, READ_MEDIA_IMAGES) —
      // uygulama yalnızca sistemin foto seçicisini (Android Photo Picker / iOS
      // PHPicker) kullanıyor, bunların hiçbiri bu akış için gerekli değil ve
      // Play Store'da gereksiz "Fotoğraf/Video" izni + Data Safety beyanı istetiyordu.
      blockedPermissions: [
        'android.permission.SYSTEM_ALERT_WINDOW',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VISUAL_USER_SELECTED',
      ],
    },
    web: {
      favicon: './assets/favicon.png',
    },
    plugins: [
      './plugins/withOptionalCamera',
      '@react-native-community/datetimepicker',
      'expo-sqlite',
      'expo-notifications',
      [
        'expo-splash-screen',
        {
          image: './assets/splash-icon.png',
          // Varsayılan 100 (logo çok küçük görünüyordu). 240: logonun yazısı
          // Android 12+ açılış ikonunun 192dp'lik görünür dairesine sığan en
          // büyük boyut. RoleSelect.tsx'teki SPLASH_W ile aynı tutulmalı.
          imageWidth: 240,
          resizeMode: 'contain',
          backgroundColor: '#062651',
        },
      ],
      [
        'expo-image-picker',
        {
          cameraPermission: 'Yakıt fişini ve araç plakasını okumak, servis fotoğrafı çekmek için kamera kullanılır.',
          microphonePermission: false,
          photosPermission: 'Yakıt fişi, servis fotoğrafı veya işletme logosu seçmek için galeri kullanılır.',
        },
      ],
      // AdMob (react-native-google-mobile-ads@16.3.4 — 17.x RN 0.81 ile, 16.4+ (Ads SDK 25.4) Kotlin 2.1 ile derlenmiyor).
      // Reklam gösterimi src/config/monetization.ts > ADS_ENABLED ile açılır;
      // rıza (UMP) alınmadan SDK başlatılmaz, ölçüm de rızaya kadar bekler.
      [
        'react-native-google-mobile-ads',
        {
          androidAppId: 'ca-app-pub-4015398746296658~1421699667',
          iosAppId: 'ca-app-pub-4015398746296658~2072757154',
          delayAppMeasurementInit: true,
          userTrackingUsageDescription: 'Bu izin, size daha ilgili reklamlar göstermek için kullanılır. İzin vermeseniz de uygulamanın tüm özellikleri çalışır.',
          skAdNetworkItems: ['cstr6suwn9.skadnetwork'],
        },
      ],
      [
        'expo-build-properties',
        {
          ios: {
            deploymentTarget: '16.0',
          },
          android: {
            minSdkVersion: 24,
            // R8/ProGuard: release build'de kullanılmayan kodu/kaynakları
            // kırpar ve obfuscate eder — APK/AAB boyutunu düşürür. Kullanıcı
            // kararıyla bir sonraki production build'e ertelenmişti, şimdi
            // bu build o "sonraki" — bkz. sohbet geçmişi standing hatırlatma.
            enableProguardInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
          },
        },
      ],
    ],
    extra: {
      eas: {
        projectId: 'f818d42e-093d-4891-bb05-9527743cc774',
      },
    },
  },
};
