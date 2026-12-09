// Android, uyarı (Alert) düğmelerini büyük harfe çevirirken Türkçe kuralı
// uygulamıyor: "Sil" → "SIL", "İptal Et" → "IPTAL ET". Düğme metinlerini önceden
// Türkçe kurala göre büyütürsek Android'in ikinci büyütmesi metni bozmaz.
// iOS düğmeleri büyük harf kullanmadığı için orada hiçbir şey değişmez.
import { Alert, Platform } from 'react-native';

if (Platform.OS === 'android') {
  const original = Alert.alert;
  Alert.alert = (title, message, buttons, options) =>
    original(
      title,
      message,
      buttons?.map(b => (b.text ? { ...b, text: b.text.toLocaleUpperCase('tr-TR') } : b)),
      options,
    );
}
