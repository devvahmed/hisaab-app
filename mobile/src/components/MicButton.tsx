import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';

interface MicButtonProps {
  onPress?: () => void;
}

export function MicButton({ onPress }: MicButtonProps) {
  const { t } = useLanguage();

  return (
    <View style={styles.container}>
      {/* Concentric Ambient Waves Container */}
      <View style={styles.rippleContainer}>
        <View style={styles.outerRing} />
        <View style={styles.middleRing} />

        {/* 80px Signature Emerald Voice Button */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.micButtonLabel}
          style={({ pressed }) => [
            styles.micButton,
            pressed && styles.micButtonPressed,
          ]}
          onPress={onPress}
        >
          <Ionicons name="mic" size={36} color={Colors.white} />
        </Pressable>
      </View>

      {/* Action Prompt Caption */}
      <View style={styles.captionCol}>
        <View style={styles.promptPill}>
          <Ionicons name="pulse" size={16} color={Colors.primary} />
          <Text style={styles.promptMainText}>{t.micButtonLabel}</Text>
        </View>
        <Text style={styles.promptSub}>{t.micButtonSub}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Layout.spacing.md,
  },
  rippleContainer: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  outerRing: {
    position: 'absolute',
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: '#D1FAE5',
    opacity: 0.5,
  },
  middleRing: {
    position: 'absolute',
    width: 98,
    height: 98,
    borderRadius: 49,
    backgroundColor: '#A7F3D0',
    opacity: 0.6,
  },
  micButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 8,
  },
  micButtonPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.9,
  },
  captionCol: {
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
  },
  promptPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: Layout.borderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  promptMainText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  promptSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
});
