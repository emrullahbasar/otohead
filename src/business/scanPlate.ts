import { Alert, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import { extractPlate } from '../utils/plate';

// Kamerayla plakayı okur. Tanıma telefonda (ML Kit) yapılır, internet
// gerekmez. Okunamazsa kullanıcıya söyler ve null döner; okunan plaka her
// zaman ekranda düzenlenebilir alana yazılır (yanlış okumayı usta düzeltir).
export type ScanResult = { status: 'ok'; plate: string } | { status: 'cancel' } | { status: 'fail' };

export async function scanPlate(): Promise<string | null> {
  const r = await scanPlateResult();
  return r.status === 'ok' ? r.plate : null;
}

// "+ Kabul" akışı vazgeçme ile okunamamayı ayırt etmek ister: vazgeçince
// hiçbir yere gitmez, okunamayınca plakayı elle yazmak için forma geçer.
export async function scanPlateResult(): Promise<ScanResult> {
  const { status, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();
  if (status !== 'granted') {
    Alert.alert(
      'Kamera İzni Gerekli',
      'Plakayı okumak için kamera izni vermeniz gerekiyor.',
      canAskAgain ? undefined : [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Ayarları Aç', onPress: () => Linking.openSettings() },
      ],
    );
    return { status: 'cancel' };
  }
  const result = await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 1 });
  if (result.canceled) return { status: 'cancel' };
  try {
    const recognized = await TextRecognition.recognize(result.assets[0].uri);
    const lines = recognized.blocks.flatMap(b => b.lines.map(l => l.text));
    const plate = extractPlate(lines);
    if (!plate) {
      Alert.alert('Plaka Okunamadı', 'Plakayı çerçeveye ortalayıp, yansıma olmadan yakından tekrar deneyin ya da elle yazın.');
      return { status: 'fail' };
    }
    return { status: 'ok', plate };
  } catch {
    Alert.alert('Plaka Okunamadı', 'Fotoğraf işlenemedi. Lütfen tekrar deneyin ya da plakayı elle yazın.');
    return { status: 'fail' };
  }
}

// İş fotoğrafı: kamera ya da galeri. Boyut küçültülür (rapor hızlı açılsın,
// buluta geçince yükleme kotası şişmesin).
export async function pickPhoto(fromCamera: boolean): Promise<string | null> {
  if (fromCamera) {
    const { status, canAskAgain } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert(
        'Kamera İzni Gerekli',
        'Fotoğraf çekmek için kamera izni vermeniz gerekiyor.',
        canAskAgain ? undefined : [
          { text: 'Vazgeç', style: 'cancel' },
          { text: 'Ayarları Aç', onPress: () => Linking.openSettings() },
        ],
      );
      return null;
    }
  }
  // iOS galerisi HEIC verebilir; Chrome/Android tarayıcıları HEIC gösteremediği
  // için rapordaki logo/fotoğraf kırık çıkıyordu. "Compatible" seçici JPEG'e çevirir.
  const opts: ImagePicker.ImagePickerOptions = {
    mediaTypes: 'images', quality: 0.6,
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  };
  const r = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  return r.canceled ? null : r.assets[0].uri;
}
