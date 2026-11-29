import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';

export function VoiceTip() {
  const { t } = useLanguage();

  return (
    <View style={styles.container}>
      <Ionicons name="bulb-outline" size={22} color={Colors.primary} />
      <Text style={styles.text}>
        {t.voiceTipPrefix}
        <Text style={styles.boldText}>{t.voiceTipExample}</Text>
        {t.voiceTipSuffix}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  text: {
    flex: 1,
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  boldText: {
    fontWeight: '700',
    color: Colors.text,
  },
});
