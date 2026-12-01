import React from 'react';
import { View, Text, Image, StyleSheet, ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '../config/tokens';

const t = tokens;

interface Props {
  title:    string;
  subtitle: string;
  right?:   React.ReactNode;
  centered?:  boolean;
  titleIcon?: ImageSourcePropType;
}

// Sekmelerin ortak büyük başlığı (iOS "büyük başlık" düzeni): üstte küçük,
// sönük bir açıklama satırı, altında iri ve kalın başlık. Ekran zemininin
// üstünde durur; ayrı beyaz şerit ve çizgi yok. Ana Sayfa ve Yakıt Takip aynı
// ölçüleri kendi başlıklarında kullanır.
export function ScreenHeader({ title, subtitle, right, centered, titleIcon }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 14 }]}>
      <View style={s.row}>
        <View style={[{ flex: 1 }, centered && s.centered]}>
          <Text
            style={[s.subtitle, centered && { textAlign: 'center' }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {subtitle}
          </Text>
          {titleIcon ? (
            <View style={s.titleRow}>
              <Text style={s.title} accessibilityRole="header">{title}</Text>
              <Image source={titleIcon} style={s.titleIcon} resizeMode="contain" />
            </View>
          ) : (
            <Text style={s.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {title}
            </Text>
          )}
        </View>
        {right}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  header: {
    backgroundColor: t.color.bg.base,
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: t.spacing.md,
  },
  centered: {
    alignItems: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: '#0D1520',
  },
  titleIcon: {
    width: 24,
    height: 25,
    marginBottom: 6,
    tintColor: t.color.brand.primary,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#5E6878',
    marginBottom: 2,
  },
});
