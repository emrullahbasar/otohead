import React, { useEffect, useState } from 'react';
import {
  Modal, View, Text, TextInput, Pressable, KeyboardAvoidingView,
} from 'react-native';
import { styles } from '../styles';
import { tokens as t } from '../../../config/tokens';
import { formatPlate } from '../../../utils/plate';

interface Props {
  visible: boolean;
  currentPlate?: string;
  onClose: () => void;
  // Hata metni döndürürse pencere açık kalır ve hata alanın altında görünür.
  onSave: (plate: string) => Promise<string | null>;
}

export const PlateEditModal = ({ visible, currentPlate, onClose, onSave }: Props) => {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setValue(currentPlate ? formatPlate(currentPlate) : '');
      setError('');
    }
  }, [visible, currentPlate]);

  const submit = async (plate: string) => {
    if (busy) return;
    setBusy(true);
    const err = await onSave(plate);
    setBusy(false);
    if (err) setError(err);
    else onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        // Android'de de 'padding': uygulama kenardan kenara (edge-to-edge)
        // çizildiği için pencere klavyeyle kendiliğinden küçülmüyor; boşluk
        // bırakılmazsa kutu klavyenin altında kalıyordu.
        behavior="padding"
      >
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Kapat" />
        <View style={styles.modalBox}>
          <Text style={styles.modalTitle}>{currentPlate ? 'Plakayı Düzenle' : 'Plaka Ekle'}</Text>
          <TextInput
            style={[styles.input, error !== '' && styles.inputError, { fontSize: 18, fontWeight: '700', textAlign: 'center' }]}
            placeholder="34 ABC 123"
            placeholderTextColor={t.color.text.muted}
            value={value}
            onChangeText={text => { setValue(text.toLocaleUpperCase('tr-TR')); if (error) setError(''); }}
            maxLength={12}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => submit(value)}
          />
          {error !== '' ? (
            <Text style={styles.fieldError} accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Text>
          ) : (
            <Text style={styles.fieldHint}>
              Plaka isteğe bağlıdır. Aramada ve servis kayıtlarının aracınızla eşleşmesinde kullanılır; yalnızca telefonunuzda saklanır.
            </Text>
          )}
          <Pressable style={[styles.button, busy && { opacity: 0.6 }]} onPress={() => submit(value)} disabled={busy}>
            <Text style={styles.buttonText}>Kaydet</Text>
          </Pressable>
          {currentPlate ? (
            <Pressable style={styles.cancelButton} onPress={() => submit('')} disabled={busy}>
              <Text style={[styles.cancelText, { color: t.color.danger.default }]}>Plakayı Kaldır</Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.cancelButton} onPress={onClose} disabled={busy}>
            <Text style={styles.cancelText}>İptal</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};
