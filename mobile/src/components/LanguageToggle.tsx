import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { Language } from '@/i18n/translations';

const OPTIONS: { key: Language; label: string }[] = [
  { key: 'ur', label: 'اردو' },
  { key: 'roman', label: 'Roman' },
  { key: 'en', label: 'English' },
];

export function LanguageToggle() {
  const { language, setLanguage } = useLanguage();

  return (
    <View style={styles.container}>
      {OPTIONS.map((opt) => {
        const isActive = language === opt.key;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="button"
            accessibilityLabel={`Switch language to ${opt.label}`}
            style={({ pressed }) => [
              styles.optionBtn,
              isActive && styles.optionBtnActive,
              pressed && styles.btnPressed,
            ]}
            onPress={() => setLanguage(opt.key)}
          >
            <Text
              style={[
                styles.optionText,
                isActive ? styles.optionTextActive : styles.optionTextInactive,
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceAlt,
    borderRadius: Layout.borderRadius.full,
    padding: 2.5,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    gap: 2,
  },
  optionBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Layout.borderRadius.full,
    minHeight: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionBtnActive: {
    backgroundColor: Colors.white,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  btnPressed: {
    opacity: 0.85,
  },
  optionText: {
    fontSize: 11,
  },
  optionTextActive: {
    fontWeight: '700',
    color: Colors.primary,
  },
  optionTextInactive: {
    fontWeight: '600',
    color: Colors.textSecondary,
  },
});
