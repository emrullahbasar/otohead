import React from 'react';
import { View, Text } from 'react-native';
import { styles } from '../styles';
import { formatPlate } from '../../../utils/plate';

// Gerçek plakayı andıran küçük rozet (solda mavi "TR" şeridi). Plaka kart ve
// başlıkta takma addan ayrı, hemen tanınır biçimde görünsün diye.
export const PlateBadge = ({ plate }: { plate: string }) => {
  const text = formatPlate(plate);
  return (
    <View style={styles.plateBadge} accessible accessibilityLabel={`Plaka ${text}`}>
      <View style={styles.plateBadgeTr}>
        <Text style={styles.plateBadgeTrText}>TR</Text>
      </View>
      <Text style={styles.plateBadgeText} numberOfLines={1}>{text}</Text>
    </View>
  );
};
