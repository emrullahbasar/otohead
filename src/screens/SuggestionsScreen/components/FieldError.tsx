import React from 'react';
import { Text } from 'react-native';
import { styles } from '../styles';

// Alanın hemen altında görünen satır içi hata metni. Ekran okuyucu hatayı
// hemen duyursun diye "alert" rolüyle ve canlı bölge olarak işaretlenir.
export function FieldError({ show, message }: { show: boolean; message: string }) {
  if (!show || !message) return null;
  return (
    <Text style={styles.fieldError} accessibilityRole="alert" accessibilityLiveRegion="polite">
      {message}
    </Text>
  );
}
