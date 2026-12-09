// Yüzen alt menü: lacivert bir kapsül, seçili sekme içinde kırık beyaz bir
// "hap" olarak öne çıkar. React Navigation'ın kendi çubuğu yerine `tabBar`
// ile çizilir; arka planı ekran zeminiyle aynı olduğu için içerik çubuğun
// altına girmez (her ekrana ayrıca alt boşluk eklemek gerekmez).
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '../config/tokens';
import { IconProps } from '../components/icons';

const t = tokens;
export const TAB_NAVY = '#0B2550';
export const TAB_CREAM = '#F4F1E8';
const INACTIVE = 'rgba(244,241,232,0.72)';

// Sekme ekranlarını sarar: kaydırılan içerik saydam durum çubuğunun altına
// girip saatin/simgelerin üstünde görünmesin diye üstte zemin renginde bir
// şerit çizer (Tab.Navigator screenLayout ile kullanılır).
export function StatusBarShield({ children, background = t.color.bg.base }: { children: React.ReactNode; background?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1 }}>
      {children}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: background }} />
    </View>
  );
}

export interface TabSpec {
  label: string;
  Icon: (p: IconProps) => React.ReactElement;
  // Sekme yerine bir eylem (ör. işletmede "Kabul": kamerayı açar). Ortada,
  // kırık beyaz yuvarlak bir düğme olarak çizilir.
  action?: () => void;
  accessibilityLabel?: string;
}

interface Props extends BottomTabBarProps {
  specs: Record<string, TabSpec>;
  badges?: Record<string, boolean>;
  background?: string;
}

export function FloatingTabBar({ state, navigation, specs, badges = {}, background = t.color.bg.base }: Props) {
  const insets = useSafeAreaInsets();
  const [keyboard, setKeyboard] = useState(false);

  // Android'de klavye açılınca çubuk klavyenin üstüne itilip form alanlarını
  // kapatıyordu (tabBarHideOnKeyboard özel çubukta çalışmaz).
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const a = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  if (keyboard) return null;

  return (
    <View style={[s.wrap, { backgroundColor: background, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={s.bar}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const spec = specs[route.name];
          if (!spec) return null;
          const { Icon } = spec;
          if (spec.action) {
            return (
              <Pressable
                key={route.key}
                onPress={spec.action}
                accessibilityRole="button"
                accessibilityLabel={spec.accessibilityLabel ?? spec.label}
                style={s.item}
              >
                <View style={s.action}><Icon size={24} color={TAB_NAVY} strokeWidth={2.2} /></View>
                <Text style={[s.label, { color: TAB_CREAM }]} allowFontScaling={false} numberOfLines={1}>{spec.label}</Text>
              </Pressable>
            );
          }
          const onPress = () => {
            const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !e.defaultPrevented) navigation.navigate(route.name as never);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={spec.label}
              style={[s.item, focused && s.itemActive]}
            >
              <View>
                <Icon size={23} color={focused ? TAB_NAVY : INACTIVE} strokeWidth={focused ? 2.1 : 1.9} />
                {badges[route.name] && <View style={s.dot} />}
              </View>
              <Text
                style={[s.label, { color: focused ? TAB_NAVY : INACTIVE }, focused && s.labelActive]}
                allowFontScaling={false}
                numberOfLines={1}
              >
                {spec.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    paddingHorizontal: 14,
    paddingTop: 6,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: TAB_NAVY,
    borderRadius: 34,
    padding: 6,
    minHeight: 68,
    shadowColor: '#0A1E40',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 12,
  },
  item: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: 28,
    paddingHorizontal: 2,
  },
  itemActive: {
    flex: 1.25,
    backgroundColor: TAB_CREAM,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    includeFontPadding: false,
  },
  labelActive: {
    fontWeight: '700',
  },
  action: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: TAB_CREAM,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
  },
  dot: {
    position: 'absolute',
    top: -2,
    right: -5,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: t.color.danger.default,
    borderWidth: 1.5,
    borderColor: TAB_NAVY,
  },
});
