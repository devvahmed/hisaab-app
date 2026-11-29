import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  TouchableWithoutFeedback,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';

interface VoiceDrawerProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function VoiceDrawer({ visible, onClose, onConfirm }: VoiceDrawerProps) {
  const { t } = useLanguage();

  return (
    <Modal
      transparent
      animationType="slide"
      visible={visible}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={styles.sheet}>
              {/* Top Handle */}
              <View style={styles.handle} />

              {/* Header */}
              <View style={styles.header}>
                <View style={styles.listeningBadge}>
                  <View style={styles.redDot} />
                  <Text style={styles.listeningTitle}>{t.listeningTitle}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close Voice Drawer"
                  style={styles.closeBtn}
                  onPress={onClose}
                >
                  <Ionicons name="close" size={20} color={Colors.textSecondary} />
                </Pressable>
              </View>

              {/* Voice Waveform Bars Simulator */}
              <View style={styles.waveformContainer}>
                {[14, 28, 10, 24, 34, 18, 30, 16, 26, 12].map((height, i) => (
                  <View
                    key={i}
                    style={[
                      styles.waveformBar,
                      {
                        height,
                        backgroundColor: i % 2 === 0 ? Colors.primary : '#34D399',
                      },
                    ]}
                  />
                ))}
              </View>

              {/* Live Transcribed Recognition Card */}
              <View style={styles.transcribedCard}>
                <Text style={styles.detectedLabel}>{t.detectedTitle}</Text>
                <Text style={styles.detectedText}>{t.detectedSample}</Text>
                <View style={styles.tagsRow}>
                  <View style={styles.tagPillPrimary}>
                    <Text style={styles.tagTextPrimary}>
                      {t.customerLabel} Tariq Mehmood
                    </Text>
                  </View>
                  <View style={styles.tagPillAlert}>
                    <Text style={styles.tagTextAlert}>
                      {t.creditLabel} Rs 1,500
                    </Text>
                  </View>
                </View>
              </View>

              {/* Confirm CTA Button (56px min touch target) */}
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.confirmBtn,
                  pressed && styles.btnPressed,
                ]}
                onPress={onConfirm}
              >
                <Ionicons
                  name="checkmark-circle-outline"
                  size={22}
                  color={Colors.white}
                />
                <Text style={styles.confirmBtnText}>{t.confirmEntryBtn}</Text>
              </Pressable>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    padding: Layout.spacing.md,
    paddingBottom: 24,
  },
  sheet: {
    backgroundColor: Colors.white,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    borderRadius: 24,
    padding: 20,
    gap: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 10,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  listeningBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  redDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.alertRed,
  },
  listeningTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.text,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveformContainer: {
    height: 54,
    backgroundColor: Colors.surface,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  waveformBar: {
    width: 5,
    borderRadius: 3,
  },
  transcribedCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  detectedLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  detectedText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    lineHeight: 22,
  },
  tagsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  tagPillPrimary: {
    backgroundColor: Colors.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Layout.borderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tagTextPrimary: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  tagPillAlert: {
    backgroundColor: Colors.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Layout.borderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tagTextAlert: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.alertRed,
  },
  confirmBtn: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  confirmBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '700',
  },
});
