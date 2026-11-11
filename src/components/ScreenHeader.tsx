import React from 'react';
import { View, Text, Image, StyleSheet, ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tokens } from '../config/tokens';

const t = tokens;

interface Props {
  title:    string;
  subtitle: string;
  right?:   React.ReactNode;
  // Yalnızca Ana Sayfa kullanır: başlık bloğu ortalanır ve başlığın yanına
  // marka simgesi (logodaki kafa silueti) konur.
  centered?:  boolean;
  titleIcon?: ImageSourcePropType;
}

// Ana sekmelerin (Ana Sayfa, Yakıt Takip, Araç Yönetimi, Danışmanlık) ortak
// başlığı — hepsi aynı tasarımı kullansın diye tek yerde tutulur. Marka
// rengiyle boyanmış başlık + altında ince bir vurgu çizgisi, eski sade
// siyah-beyaz başlıklara göre biraz daha canlı ama hâlâ sade.
export function ScreenHeader({ title, subtitle, right, centered, titleIcon }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 20 }]}>
      <View style={s.row}>
        <View style={[{ flex: 1 }, centered && s.centered]}>
          <View style={s.titleRow}>
            <Text style={s.title}>{title}</Text>
            {titleIcon && <Image source={titleIcon} style={s.titleIcon} resizeMode="contain" />}
          </View>
          {/* Alt başlık her zaman tek satır: küçük ekranda alt satıra inip
              başlık bloğunu kaydırmak yerine yazı hafifçe küçülür. */}
          <Text
            style={[s.subtitle, centered && { textAlign: 'center' }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {subtitle}
          </Text>
        </View>
        {right}
      </View>
      <View style={[s.accent, centered && { alignSelf: 'center' }]} />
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
  centered: {
    alignItems: 'center',
  },
  // Alttan hizalı: siluetin tabanı yazının taban çizgisine (harflerin oturduğu
  // çizgiye) denk gelsin diye simgeye, satır yüksekliğinin taban çizgisi
  // altında kalan payı kadar alt boşluk verilir.
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  title: {
    ...t.typography.h1,
    color: t.color.brand.primary,
  },
  // Siluet görseli krem zemini saydamlaştırılmış lacivert bir şekil; marka
  // rengine boyanır ki başlıkla birebir aynı tonda görünsün.
  titleIcon: {
    width: 21,
    height: 22,
    marginBottom: 5,
    tintColor: t.color.brand.primary,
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
