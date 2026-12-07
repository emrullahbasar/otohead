import React, { useState } from 'react';
import {
  View, Text, Pressable, ActivityIndicator, StyleSheet, Alert, Linking,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import TextRecognition, { TextRecognitionResult } from '@react-native-ml-kit/text-recognition';
import { tokens } from '../../config/tokens';
import { CameraIcon, ChevronRightIcon } from '../../components/icons';
import { FuelForm } from '../../hooks/useFuelForm';
import { buildRows, parseFuelReceipt, OcrWord, ReceiptData } from '../../utils/receiptParser';

const t = tokens;

interface Props {
  onDataExtracted: (data: Partial<Pick<FuelForm, 'pricePerLiter' | 'totalLiters' | 'currentKm' | 'station' | 'date'>>) => void;
}

// ML Kit çıktısını kelime + konum listesine çevirir. Eğim açısı kelimenin
// köşe noktalarından hesaplanır (fiş hafif eğik çekilmişse satırlar bozulmasın).
function toWords(result: TextRecognitionResult): OcrWord[] {
  const words: OcrWord[] = [];
  for (const block of result.blocks) {
    for (const line of block.lines) {
      for (const element of line.elements) {
        if (!element.frame) continue;
        const corners = element.cornerPoints ?? line.cornerPoints;
        const angle = corners
          ? Math.atan2(corners[1].y - corners[0].y, corners[1].x - corners[0].x)
          : undefined;
        words.push({
          text:   element.text,
          top:    element.frame.top,
          left:   element.frame.left,
          width:  element.frame.width,
          height: element.frame.height,
          angle,
        });
      }
    }
  }
  return words;
}

// İki farklı yöntemle okur ve birleştirir: (1) kelimeleri konumlarına göre satırlara
// dizerek (bölünmüş bloklara dayanıklı), (2) ML Kit'in kendi satır metinleriyle.
// Aynı alan ikisinde de varsa (1) tercih edilir; eksik kalanlar (2)'den tamamlanır.
function extractFromResult(result: TextRecognitionResult): ReceiptData {
  const byPosition = parseFuelReceipt(buildRows(toWords(result)));
  const byLines = parseFuelReceipt(result.blocks.flatMap(b => b.lines.map(l => l.text)));
  return {
    date:          byPosition.date          ?? byLines.date,
    pricePerLiter: byPosition.pricePerLiter ?? byLines.pricePerLiter,
    totalLiters:   byPosition.totalLiters   ?? byLines.totalLiters,
    totalAmount:   byPosition.totalAmount   ?? byLines.totalAmount,
    currentKm:     byPosition.currentKm     ?? byLines.currentKm,
    station:       byPosition.station       ?? byLines.station,
    fuelType:      byPosition.fuelType      ?? byLines.fuelType,
  };
}

export default function FuelReceiptScanner({ onDataExtracted }: Props) {
  const [scanning, setScanning] = useState(false);

  const handleScan = async (fromCamera: boolean) => {
    if (fromCamera) {
      // Kamera her zaman gerçek bir izin ister (manifestte de bildirilir).
      const { status, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'İzin Gerekli',
          'Kamera kullanmak için izin vermeniz gerekiyor. Ayarlar > OtoHead > Kamera',
          canAskAgain ? undefined : [
            { text: 'Vazgeç', style: 'cancel' },
            { text: 'Ayarları Aç', onPress: () => Linking.openSettings() },
          ],
        );
        return;
      }
    }
    // Galeri: sistemin foto seçicisi (Android Photo Picker / iOS PHPicker) hiçbir
    // çalışma zamanı izni gerektirmez — uygulamanın kendi klasörüne erişimi
    // yoktur, kullanıcı seçtiği TEK fotoğrafı paylaşır. Eskiden burada gereksiz
    // yere requestMediaLibraryPermissionsAsync() çağrılıyordu (READ_MEDIA_IMAGES
    // izni Play Store'da fazladan beyan gerektiriyordu); launchImageLibraryAsync
    // gerekirse kendi izin akışını zaten iç mekanizmasıyla yönetir.

    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: 'images',
      quality: 1,
      allowsEditing: !fromCamera,
    };

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

    if (result.canceled) return;

    setScanning(true);
    try {
      const uri = result.assets[0].uri;
      const recognized = await TextRecognition.recognize(uri);
      const extracted = extractFromResult(recognized);

      const hasData = extracted.pricePerLiter || extracted.totalLiters || extracted.totalAmount;
      if (!hasData) {
        Alert.alert(
          'Fiş Okunamadı',
          'Fişi daha iyi ışıkta, düz bir zemine koyarak tekrar deneyin.',
          [{ text: 'Tamam' }],
        );
        return;
      }

      // Okuyucu "45.49" biçiminde döner; form ve uyarı Türkçe biçimi kullanır
      // ("45,49", "1.845,07", "87.800").
      const dec = (v?: string) => (v ? v.replace('.', ',') : v);
      const money = (v?: string) => (v ? Number(v).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v);
      const km = (v?: string) => (v ? Number(v).toLocaleString('tr-TR') : v);

      onDataExtracted({
        pricePerLiter: dec(extracted.pricePerLiter),
        totalLiters:   dec(extracted.totalLiters),
        currentKm:     extracted.currentKm,
        station:       extracted.station,
        date:          extracted.date,
      });

      const summary = [
        extracted.date          && `Tarih: ${extracted.date}`,
        extracted.totalLiters   && `Litre: ${dec(extracted.totalLiters)}`,
        extracted.pricePerLiter && `Litre fiyatı: ${dec(extracted.pricePerLiter)} ₺`,
        extracted.totalAmount   && `Toplam tutar: ${money(extracted.totalAmount)} ₺`,
        extracted.fuelType      && `Yakıt: ${extracted.fuelType}`,
        extracted.station       && `İstasyon: ${extracted.station}`,
        extracted.currentKm     && `Kilometre: ${km(extracted.currentKm)}`,
      ].filter(Boolean);

      const missing = [
        !extracted.date          && 'Tarih',
        !extracted.pricePerLiter && 'Litre fiyatı',
        !extracted.totalLiters   && 'Litre',
      ].filter(Boolean);

      Alert.alert(
        'Fiş okundu',
        `${summary.join('\n')}${missing.length ? `\n\nOkunamayan: ${missing.join(', ')}` : ''}\n\nLütfen bilgileri kontrol edin.`,
        [{ text: 'Tamam' }],
      );
    } catch {
      Alert.alert('Hata', 'Fiş taranırken bir sorun oluştu.');
    } finally {
      setScanning(false);
    }
  };

  const handlePress = () => {
    Alert.alert(
      'Fiş Tara',
      'Fişi nasıl eklemek istersiniz?',
      [
        { text: 'Kamera', onPress: () => handleScan(true) },
        { text: 'Galeriden Seç', onPress: () => handleScan(false) },
        { text: 'İptal', style: 'cancel' },
      ],
    );
  };

  return (
    <Pressable
      style={({ pressed }) => [sc.banner, pressed && sc.bannerPressed]}
      onPress={handlePress}
      disabled={scanning}
    >
      {scanning ? (
        <View style={sc.row}>
          <ActivityIndicator color={t.color.bg.surface} size="small" />
          <Text style={[sc.bannerTitle, { marginLeft: t.spacing.sm }]}>Fiş taranıyor...</Text>
        </View>
      ) : (
        <View style={sc.row}>
          <View style={sc.iconWrap}>
            <CameraIcon size={22} color="#F4F1E8" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={sc.bannerTitle}>Fişi okut</Text>
            <Text style={sc.bannerSub}>Fotoğraf çekin ya da galeriden seçin; alanlar kendiliğinden dolar</Text>
          </View>
          <ChevronRightIcon color="rgba(244,241,232,0.7)" />
        </View>
      )}
    </Pressable>
  );
}

const sc = StyleSheet.create({
  banner: {
    backgroundColor: t.color.brand.primary,
    borderRadius: 20,
    padding: t.spacing.base,
    minHeight: 64,
    justifyContent: 'center',
    marginBottom: t.spacing.base,
  },
  bannerPressed: {
    opacity: 0.85,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 20,
  },
  bannerTitle: {
    ...t.typography.h3,
    color: t.color.text.inverse,
  },
  bannerSub: {
    ...t.typography.caption,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 2,
  },
  arrow: {
    fontSize: 20,
    color: 'rgba(255,255,255,0.6)',
  },
});