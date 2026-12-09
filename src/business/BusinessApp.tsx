// İşletme modunun tamamı: kendi alt menüsü (Bugün / Araçlar / + Kabul /
// Garantiler / İşletme) ve ayrıntı ekranları. Rol "İşletme" seçildiğinde
// uygulamanın kökünde bireysel menünün yerine bu çizilir.
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { User } from 'firebase/auth';
import { authErrorText, currentUser, deleteAccount, fetchAll, getLocalOwner, isActiveDevice, onUserChange, setLocalOwner, signOut, refreshEmailVerified, resendVerification } from './cloud';
import { flush } from './sync';
import AuthScreen from './screens/AuthScreen';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator, NativeStackScreenProps } from '@react-navigation/native-stack';
import { StackActions, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BizJob, BizVehicle, BusinessProfile } from './types';
import { enqueueAllLocal, findVehicleByPlate, getJob, getProfile, getVehicle, restoreLocal, wipeLocalBusiness } from './repo';
import { getConfig, setConfig } from '../services/database';
import { useAppRole } from '../services/appRole';
import { scanPlateResult } from './scanPlate';
import BusinessOnboarding from './BusinessOnboarding';
import SetupScreen from './screens/SetupScreen';
import ChecklistEditorScreen from './screens/ChecklistEditorScreen';
import TodayScreen from './screens/TodayScreen';
import VehiclesScreen from './screens/VehiclesScreen';
import WarrantiesScreen from './screens/WarrantiesScreen';
import BusinessSettingsScreen from './screens/BusinessSettingsScreen';
import VehicleFormScreen from './screens/VehicleFormScreen';
import VehicleScreen from './screens/VehicleScreen';
import JobFormScreen from './screens/JobFormScreen';
import JobScreen from './screens/JobScreen';
import { ScreenHeader } from '../components/ScreenHeader';
import { CarIcon, ShieldIcon, StoreIcon, TodayIcon } from './Icons';
import { DocumentIcon, ScanIcon } from '../components/icons';
import { FloatingTabBar, StatusBarShield } from '../navigation/FloatingTabBar';
import { s, t } from './ui';
import { getChecklist } from './checklist';
import Paywall from '../components/Paywall';
import { useEntitlement } from '../hooks/useEntitlement';
import { linkAccount, openManageSubscriptions } from '../services/subscriptions';

type StackParams = {
  Tabs: undefined;
  VehicleForm: { vehicleId?: string; plate?: string };
  Vehicle: { id: string };
  JobForm: { vehicleId: string; jobId?: string };
  Job: { id: string };
  Profile: undefined;
  Checklist: undefined;
};
type TabParams = { Bugün: undefined; Araçlar: undefined; Kabul: undefined; Garantiler: undefined; İşletme: undefined };

const Stack = createNativeStackNavigator<StackParams>();
const Tab = createBottomTabNavigator<TabParams>();
const GUIDE_KEY = 'bizOnboardingDone';

// Profil ve tanıtımı ekranlar arasında paylaşmak için.
const BizContext = React.createContext<{
  profile: BusinessProfile;
  setProfile: (p: BusinessProfile) => void;
  openGuide: () => void;
  email: string;
  logout: () => void;
  removeAccount: (password: string) => Promise<string | null>;
  subscribed: boolean | null;
  // Yeni kayıt açan işlemler (araç kabul, yeni iş) abonelik ister; abonelik
  // yoksa işlem yerine abonelik ekranı açılır. Geçmiş kayıtlar ve raporlar
  // her durumda açık kalır (salt okunur).
  requireSub: (fn: () => void) => void;
  openPaywall: () => void;
  emailVerified: boolean;
  resendVerification: () => void;
  checkVerified: () => void;
}>(null as any);
const useBiz = () => React.useContext(BizContext);

export default function BusinessApp() {
  const [profile, setProfile] = useState<BusinessProfile | null | undefined>(undefined);
  const [showGuide, setShowGuide] = useState(false);
  // undefined: oturum kontrol ediliyor; null: giriş yok.
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [syncing, setSyncing] = useState(false);
  const subscribed = useEntitlement('business');
  // E-posta doğrulaması engelleyici değil; doğrulanana kadar hatırlatılır.
  const [emailVerified, setEmailVerified] = useState(true);
  useEffect(() => { setEmailVerified(user ? !!user.emailVerified : true); }, [user]);
  const checkVerified = useCallback(() => { refreshEmailVerified().then(setEmailVerified).catch(() => {}); }, []);
  const resendVerificationMail = useCallback(() => {
    resendVerification()
      .then(() => Alert.alert('Doğrulama e-postası gönderildi', 'Gelen kutunuzdaki bağlantıya dokunun. Birkaç dakika içinde gelmezse gereksiz (spam) klasörünü kontrol edin.'))
      .catch(() => Alert.alert('Gönderilemedi', 'Kısa süre içinde çok fazla deneme yapıldı ya da internet bağlantısı yok. Biraz sonra tekrar deneyin.'));
  }, []);
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active' && user && !emailVerified) checkVerified(); });
    return () => sub.remove();
  }, [user, emailVerified, checkVerified]);
  const [paywall, setPaywall] = useState(false);
  const paywallShown = React.useRef(false);
  // Bilinmiyorken (ilk saniye) engelleme; yalnızca kesin "abonelik yok"ta ekran açılır.
  const requireSub = useCallback((fn: () => void) => {
    if (subscribed === false) setPaywall(true); else fn();
  }, [subscribed]);

  // Abonelik işletme hesabına bağlıdır (telefon değişse de gelir).
  useEffect(() => { linkAccount(user ? user.uid : null).catch(() => {}); }, [user]);
  // Abonelik yoksa işletme ekranına girişte bir kez abonelik ekranı gösterilir.
  useEffect(() => {
    if (user && profile && subscribed === false && !paywallShown.current) {
      paywallShown.current = true;
      setPaywall(true);
    }
  }, [user, profile, subscribed]);

  useEffect(() => {
    // İşletme moduna ilk girişte tanıtım bir kez gösterilir.
    getConfig(GUIDE_KEY).then(v => { if (!v) setShowGuide(true); }).catch(() => {});
    let first = true;
    const unsub = onUserChange(async u => {
      if (u && first) {
        // Uygulama açılışında: hesap başka bir telefonda açıldıysa bu telefondan çık.
        if (!(await isActiveDevice())) {
          await flush().catch(() => 0);
          await signOut().catch(() => {});
          await wipeLocalBusiness().catch(() => {});
          Alert.alert('Oturum kapatıldı', 'Hesabınız başka bir telefonda açıldığı için bu telefondaki oturum kapatıldı.');
          first = false;
          setUser(null); setProfile(null);
          return;
        }
        flush().catch(() => {});
      }
      // Sonraki girişler afterAuth'ta (veri indirildikten sonra) işlenir; burada
      // yalnızca açılıştaki oturum ve çıkış ele alınır — yoksa veri gelmeden
      // boş 'İşletme Kaydı' ekranı bir an görünürdü.
      if (!first && u) return;
      first = false;
      setUser(u);
      if (u) getProfile().then(setProfile).catch(() => setProfile(null));
    });
    return unsub;
  }, []);

  // Uygulama öne geldiğinde: bekleyen kayıtları gönder, hesap başka telefonda
  // açıldıysa bu telefondan çık.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async st => {
      if (st !== 'active' || !currentUser()) return;
      flush().catch(() => {});
      if (!(await isActiveDevice())) {
        await signOut().catch(() => {});
        await wipeLocalBusiness().catch(() => {});
        setProfile(null); setUser(null);
        Alert.alert('Oturum kapatıldı', 'Hesabınız başka bir telefonda açıldığı için bu telefondaki oturum kapatıldı.');
      }
    });
    return () => sub.remove();
  }, []);

  // Giriş/kayıt sonrası: hesabın verisini telefona getir ya da telefondakini hesaba yükle.
  const afterAuth = async (isNew: boolean) => {
    const u = currentUser();
    if (!u) return;
    setSyncing(true);
    try {
      const owner = await getLocalOwner();
      if (isNew) {
        // Yeni hesap: bu telefonda daha önce hesapsız girilmiş veri varsa onu hesaba yükle.
        if (owner && owner !== u.uid) await wipeLocalBusiness();
        else await enqueueAllLocal();
      } else if (owner !== u.uid || !(await getProfile())) {
        // Var olan hesap, bu telefonda başka (ya da hiç) sahip yok → buluttan indir.
        const data = await fetchAll();
        await wipeLocalBusiness();
        await restoreLocal(data);
      }
      await setLocalOwner(u.uid);
      await flush().catch(() => 0);
      setProfile(await getProfile());
      setUser(u);
    } catch {
      Alert.alert('Veriler yüklenemedi', 'İnternet bağlantınızı kontrol edip tekrar giriş yapın.');
      await signOut().catch(() => {});
      setUser(null);
    } finally {
      setSyncing(false);
    }
  };

  const logout = async () => {
    const left = await flush().catch(() => 1);
    const doIt = async () => {
      await signOut().catch(() => {});
      await wipeLocalBusiness().catch(() => {});
      setProfile(null);
      setUser(null);
    };
    if (left > 0) {
      Alert.alert(
        'Gönderilmemiş kayıtlar var',
        'Bazı değişiklikler internet olmadığı için henüz hesabınıza kaydedilmedi. Şimdi çıkarsanız bu değişiklikler kaybolur.',
        [{ text: 'Vazgeç', style: 'cancel' }, { text: 'Yine de Çık', style: 'destructive', onPress: doIt }],
      );
    } else {
      await doIt();
    }
  };

  // Hesabı kalıcı olarak sil. Hata varsa kullanıcıya gösterilecek metni döndürür.
  const removeAccount = async (password: string): Promise<string | null> => {
    try {
      await deleteAccount(password);
    } catch (e) {
      const code = (e as { code?: string })?.code || '';
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') return 'Şifre hatalı.';
      return authErrorText(e);
    }
    await wipeLocalBusiness().catch(() => {});
    await signOut().catch(() => {});
    setProfile(null);
    setUser(null);
    Alert.alert('Hesabınız silindi', 'İşletme hesabınız ve tüm kayıtlarınız kalıcı olarak silindi.');
    return null;
  };

  const closeGuide = () => {
    setShowGuide(false);
    setConfig(GUIDE_KEY, new Date().toISOString()).catch(() => {});
  };

  const guide = (
    <Modal visible={showGuide} animationType="slide" statusBarTranslucent onRequestClose={closeGuide}>
      <BusinessOnboarding onDone={closeGuide} />
    </Modal>
  );

  if (user === undefined || syncing || (user && profile === undefined)) {
    return (
      <View style={[s.screen, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={t.color.brand.primary} />
        {syncing ? <Text style={[s.muted, { marginTop: t.spacing.md }]}>Hesabınız hazırlanıyor…</Text> : null}
      </View>
    );
  }

  if (!user) {
    return (
      <>
        {guide}
        <AuthScreen
          header={<ScreenHeader title="İşletme Hesabı" subtitle="Kayıtlarınız hesabınızda güvende" />}
          onDone={afterAuth}
        />
      </>
    );
  }

  // İşletme bilgileri girilmeden ana ekrana geçilmez (rapor bunlarsız olmaz).
  if (!profile) {
    return (
      <>
        {guide}
        <SetupScreen
          header={<ScreenHeader title="İşletme Kaydı" subtitle="Bilgileriniz müşteriye giden raporda görünür" />}
          onSaved={setProfile}
        />
      </>
    );
  }

  return (
    <BizContext.Provider value={{
      profile, setProfile, openGuide: () => setShowGuide(true), email: user.email ?? '', logout, removeAccount,
      subscribed, requireSub, openPaywall: () => setPaywall(true),
      emailVerified, resendVerification: resendVerificationMail, checkVerified,
    }}>
      {guide}
      <Paywall visible={paywall && !showGuide} entitlement="business" onClose={() => setPaywall(false)} />
      <Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="Tabs" component={BusinessTabs} />
        <Stack.Screen name="VehicleForm" component={VehicleFormRoute} />
        <Stack.Screen name="Vehicle" component={VehicleRoute} />
        <Stack.Screen name="JobForm" component={JobFormRoute} />
        <Stack.Screen name="Job" component={JobRoute} />
        <Stack.Screen name="Profile" component={ProfileRoute} />
        <Stack.Screen name="Checklist" component={ChecklistRoute} />
      </Stack.Navigator>
    </BizContext.Provider>
  );
}

// ── "+ Kabul": kamera açılır → plaka okunur → kayıtlıysa araç, değilse yeni kayıt.
function useIntake() {
  const nav = useNavigation<any>();
  const { requireSub } = useBiz();
  const run = useCallback(async () => {
    const r = await scanPlateResult();
    if (r.status === 'cancel') return;
    if (r.status === 'fail') { nav.navigate('VehicleForm', {}); return; }
    const existing = await findVehicleByPlate(r.plate);
    if (existing) nav.navigate('Vehicle', { id: existing.id });
    else nav.navigate('VehicleForm', { plate: r.plate });
  }, [nav]);
  return useCallback(() => requireSub(() => { run(); }), [requireSub, run]);
}

function BusinessTabs() {
  const intake = useIntake();
  return (
    <Tab.Navigator
      screenOptions={{ headerShown: false }}
      screenLayout={({ children }) => <StatusBarShield>{children}</StatusBarShield>}
      tabBar={props => (
        <FloatingTabBar
          {...props}
          specs={{
            Bugün: { label: 'Bugün', Icon: TodayIcon },
            Araçlar: { label: 'Kayıtlar', Icon: DocumentIcon },
            Kabul: { label: 'Kabul', Icon: ScanIcon, action: intake, accessibilityLabel: 'Yeni araç kabul, plakayı okut' },
            Garantiler: { label: 'Garantiler', Icon: ShieldIcon },
            İşletme: { label: 'İşletme', Icon: StoreIcon },
          }}
        />
      )}
    >
      <Tab.Screen name="Bugün" component={TodayTab} />
      <Tab.Screen name="Araçlar" component={VehiclesTab} />
      <Tab.Screen name="Kabul" component={EmptyScreen} listeners={{ tabPress: e => e.preventDefault() }} />
      <Tab.Screen name="Garantiler" component={WarrantiesTab} />
      <Tab.Screen name="İşletme" component={SettingsTab} />
    </Tab.Navigator>
  );
}

function EmptyScreen() { return null; }

// ── Sekmeler
function TodayTab() {
  const { profile } = useBiz();
  const nav = useNavigation<any>();
  const intake = useIntake();
  const { subscribed, openPaywall, email, emailVerified, resendVerification: resendMail, checkVerified } = useBiz();
  return <TodayScreen profile={profile} onIntake={intake} onOpenJob={id => nav.navigate('Job', { id })}
    locked={subscribed === false} onSubscribe={openPaywall}
    unverifiedEmail={emailVerified ? undefined : email} onResendVerification={resendMail} onCheckVerified={checkVerified} />;
}

function VehiclesTab() {
  const nav = useNavigation<any>();
  const { requireSub } = useBiz();
  return (
    <VehiclesScreen
      header={<ScreenHeader title="Kayıtlar" subtitle="Geçmiş tüm kayıtlara erişim" />}
      onOpenVehicle={id => nav.navigate('Vehicle', { id })}
      onNewVehicle={plate => requireSub(() => nav.navigate('VehicleForm', { plate }))}
    />
  );
}

function WarrantiesTab() {
  const nav = useNavigation<any>();
  return (
    <WarrantiesScreen
      header={<ScreenHeader title="Garantiler" subtitle="Verdiğiniz garantiler ve bitiş tarihleri" />}
      onOpenJob={id => nav.navigate('Job', { id })}
    />
  );
}

function SettingsTab() {
  const { profile, openGuide, email, logout, removeAccount, subscribed, openPaywall, emailVerified, resendVerification: resendMail } = useBiz();
  const { switchRole } = useAppRole();
  const nav = useNavigation<any>();
  return (
    <BusinessSettingsScreen
      header={<ScreenHeader title="İşletme" subtitle="Bilgiler ve ayarlar" />}
      profile={profile}
      onEditProfile={() => nav.navigate('Profile')}
      onEditChecklist={() => nav.navigate('Checklist')}
      subscribed={subscribed}
      emailVerified={emailVerified}
      onResendVerification={resendMail}
      onSubscription={() => (subscribed ? openManageSubscriptions() : openPaywall())}
      onGuide={openGuide}
      onSwitchToPersonal={() => switchRole('personal')}
      email={email}
      onLogout={logout}
      onDeleteAccount={removeAccount}
    />
  );
}

// ── Yığın ekranları
function ProfileRoute({ navigation }: NativeStackScreenProps<StackParams, 'Profile'>) {
  const { profile, setProfile } = useBiz();
  return <SetupScreen initial={profile} onBack={navigation.goBack} onSaved={p => { setProfile(p); navigation.goBack(); }} />;
}

function ChecklistRoute({ navigation }: NativeStackScreenProps<StackParams, 'Checklist'>) {
  const { profile, setProfile } = useBiz();
  return <ChecklistEditorScreen profile={profile} onBack={navigation.goBack} onSaved={p => { setProfile(p); navigation.goBack(); }} />;
}

function VehicleFormRoute({ navigation, route }: NativeStackScreenProps<StackParams, 'VehicleForm'>) {
  const { vehicleId, plate } = route.params ?? {};
  const [vehicle, setVehicle] = useState<BizVehicle | null | undefined>(vehicleId ? undefined : null);
  useEffect(() => { if (vehicleId) getVehicle(vehicleId).then(setVehicle); }, [vehicleId]);
  if (vehicle === undefined) return <View style={s.screen} />;
  return (
    <VehicleFormScreen
      initial={vehicle ?? undefined}
      initialPlate={plate}
      onBack={navigation.goBack}
      onOpenExisting={id => navigation.dispatch(StackActions.replace('Vehicle', { id }))}
      onSaved={v => {
        if (vehicle) { navigation.goBack(); return; }
        // Yeni kabul: araç sayfasını açıp hemen iş kaydına geç (geri → araç sayfası).
        navigation.dispatch(StackActions.replace('Vehicle', { id: v.id }));
        navigation.navigate('JobForm', { vehicleId: v.id });
      }}
    />
  );
}

function VehicleRoute({ navigation, route }: NativeStackScreenProps<StackParams, 'Vehicle'>) {
  const { id } = route.params;
  const { requireSub } = useBiz();
  return (
    <VehicleScreen
      vehicleId={id}
      onBack={navigation.goBack}
      onEdit={v => navigation.navigate('VehicleForm', { vehicleId: v.id })}
      onNewJob={() => requireSub(() => navigation.navigate('JobForm', { vehicleId: id }))}
      onOpenJob={jobId => navigation.navigate('Job', { id: jobId })}
    />
  );
}

function JobFormRoute({ navigation, route }: NativeStackScreenProps<StackParams, 'JobForm'>) {
  const { vehicleId, jobId } = route.params;
  const { profile } = useBiz();
  const [vehicle, setVehicle] = useState<BizVehicle | null>(null);
  const [job, setJob] = useState<BizJob | null | undefined>(jobId ? undefined : null);
  useEffect(() => {
    getVehicle(vehicleId).then(setVehicle);
    if (jobId) getJob(jobId).then(setJob);
  }, [vehicleId, jobId]);
  if (!vehicle || job === undefined) return <View style={s.screen} />;
  return (
    <JobFormScreen
      vehicle={vehicle}
      checklist={getChecklist(profile)}
      initial={job ?? undefined}
      onBack={navigation.goBack}
      onSaved={saved => {
        if (job) navigation.goBack();
        else navigation.dispatch(StackActions.replace('Job', { id: saved.id }));
      }}
    />
  );
}

function JobRoute({ navigation, route }: NativeStackScreenProps<StackParams, 'Job'>) {
  const { profile } = useBiz();
  return (
    <JobScreen
      jobId={route.params.id}
      profile={profile}
      onBack={navigation.goBack}
      onEdit={(job, vehicle) => navigation.navigate('JobForm', { vehicleId: vehicle.id, jobId: job.id })}
      onDeleted={navigation.goBack}
    />
  );
}

const tabSt = StyleSheet.create({
  bar: {
    backgroundColor: t.color.bg.surface,
    borderTopWidth: 1,
    borderTopColor: t.color.border.divider,
    paddingTop: 6,
  },
  fabWrap: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' },
  fab: {
    width: 54, height: 54, borderRadius: 27, marginTop: -18,
    backgroundColor: t.color.brand.primary, alignItems: 'center', justifyContent: 'center',
    borderWidth: 4, borderColor: t.color.bg.surface,
    ...t.elevation.md,
  },
  fabLabel: { fontSize: 11, fontWeight: '600', color: t.color.brand.primary, marginTop: 2 },
});
