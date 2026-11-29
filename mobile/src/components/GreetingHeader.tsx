import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { LanguageToggle } from './LanguageToggle';

export function GreetingHeader() {
  const { language, t } = useLanguage();
  const { session } = useAuth();

  const customOwner = session?.user?.name;
  const customStore = session?.user?.storeName;

  const greetingText = customOwner
    ? language === 'ur'
      ? `السلام علیکم، ${customOwner} 👋`
      : language === 'roman'
      ? `Assalam-o-Alaikum, ${customOwner} 👋`
      : `Welcome, ${customOwner} 👋`
    : t.greeting;

  const storeText = customStore || t.storeName;

  return (
    <View style={styles.container}>
      {/* Line 1: Full-Width Welcoming Greeting (Never breaks words) */}
      <View style={styles.greetingRow}>
        <Text style={styles.greetingText}>{greetingText}</Text>
      </View>

      {/* Line 2: Store Identity on Left, Clean Language Toggle on Right */}
      <View style={styles.metaRow}>
        <View style={styles.storeBadge}>
          <Ionicons name="storefront" size={14} color={Colors.primary} />
          <Text style={styles.storeNameText} numberOfLines={1}>
            {storeText}
          </Text>
        </View>

        <LanguageToggle />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 4,
    gap: 8,
  },
  greetingRow: {
    width: '100%',
  },
  greetingText: {
    fontSize: 21,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.4,
    lineHeight: 28,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  storeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.secondaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Layout.borderRadius.full,
    flexShrink: 1,
  },
  storeNameText: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '700',
    flexShrink: 1,
  },
});
