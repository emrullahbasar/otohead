import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '../config/tokens';

const t = tokens;

interface Props {
  title:    string;
  subtitle: string;
  right?:   React.ReactNode;
}

// Ana sekmelerin (Ana Sayfa, Yakıt Takip, Araç Yönetimi, Danışmanlık) ortak
// başlığı — hepsi aynı tasarımı kullansın diye tek yerde tutulur. Marka
// rengiyle boyanmış başlık + altında ince bir vurgu çizgisi, eski sade
// siyah-beyaz başlıklara göre biraz daha canlı ama hâlâ sade.
export function ScreenHeader({ title, subtitle, right }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 20 }]}>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{title}</Text>
          {/* Alt başlık her zaman tek satır: küçük ekranda alt satıra inip
              başlık bloğunu kaydırmak yerine yazı hafifçe küçülür. */}
          <Text style={s.subtitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
            {subtitle}
          </Text>
        </View>
        {right}
      </View>
      <View style={s.accent} />
    </View>
  );
}

const s = StyleSheet.create({
  header: {
    backgroundColor: t.color.bg.surface,
    paddingHorizontal: t.spacing.base,
    paddingBottom: t.spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: t.color.border.divider,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
  },
  title: {
    ...t.typography.h1,
    color: t.color.brand.primary,
  },
  subtitle: {
    ...t.typography.bodySm,
    color: t.color.text.muted,
    marginTop: 4,
  },
  accent: {
    height: 3,
    width: 40,
    borderRadius: 2,
    backgroundColor: t.color.brand.primary,
    marginTop: t.spacing.md,
  },
});
