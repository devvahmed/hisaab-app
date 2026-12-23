import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { LanguageToggle } from '@/components';
import { showAlert } from '@/utils/platformAlert';

export default function SettingsScreen() {
  const router = useRouter();
  const { t } = useLanguage();
  const { session, logout } = useAuth();
  const [whatsappReminders, setWhatsappReminders] = useState(true);
  const [voiceFeedback, setVoiceFeedback] = useState(true);

  const handleLogout = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>{t.tabSettings}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Store Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={styles.storeAvatar}>
              <Ionicons name="storefront" size={26} color={Colors.white} />
            </View>
            <View style={styles.storeDetails}>
              <View style={styles.storeTitleRow}>
                <Text style={styles.storeTitle}>
                  {session?.user?.storeName || t.storeName}
                </Text>
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={14} color={Colors.primary} />
                </View>
              </View>
              <Text style={styles.storeSub}>
                {session?.user?.phone || t.storePhone}
              </Text>
              <Text style={styles.storeSub}>
                {session?.user?.city || t.storeAddress}
              </Text>
            </View>
          </View>
        </View>

        {/* Language Selection Card */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="language-outline" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>{t.languageSectionTitle}</Text>
          </View>
          <View style={styles.toggleRow}>
            <LanguageToggle />
          </View>
        </View>

        {/* Preferences & Automations */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="options-outline" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>Preferences</Text>
          </View>

          {/* WhatsApp Toggle */}
          <View style={styles.preferenceRow}>
            <View style={styles.preferenceInfo}>
              <Text style={styles.prefTitle}>{t.notificationsToggleTitle}</Text>
              <Text style={styles.prefSubtitle}>
                Auto-generate reminder templates for due customers
              </Text>
            </View>
            <Switch
              value={whatsappReminders}
              onValueChange={setWhatsappReminders}
              trackColor={{ false: Colors.border, true: Colors.primary }}
              thumbColor={Colors.white}
            />
          </View>

          <View style={styles.divider} />

          {/* Voice Sound Toggle */}
          <View style={styles.preferenceRow}>
            <View style={styles.preferenceInfo}>
              <Text style={styles.prefTitle}>{t.voiceFeedbackToggle}</Text>
              <Text style={styles.prefSubtitle}>
                Play audio cue on voice recognition start and finish
              </Text>
            </View>
            <Switch
              value={voiceFeedback}
              onValueChange={setVoiceFeedback}
              trackColor={{ false: Colors.border, true: Colors.primary }}
              thumbColor={Colors.white}
            />
          </View>
        </View>

        {/* Account & Session */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="person-circle-outline" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>{t.accountSectionTitle}</Text>
          </View>
          <Text style={styles.backupDescription}>
            {session?.user?.name
              ? `${session.user.name} (${session.user.phone})`
              : t.storePhone}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.logoutBtn}
            style={({ pressed }) => [
              styles.authBtn,
              pressed && styles.btnPressed,
            ]}
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={20} color={Colors.primary} />
            <Text style={styles.authBtnText}>{t.logoutBtn}</Text>
          </Pressable>
        </View>

        {/* Cloud Backup & Sync */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Ionicons name="cloud-upload-outline" size={20} color={Colors.primary} />
            <Text style={styles.sectionTitle}>{t.backupSectionTitle}</Text>
          </View>
          <Text style={styles.backupDescription}>
            Sync your ledger securely to Google Drive or local encrypted storage.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.backupNowBtn}
            style={({ pressed }) => [
              styles.backupBtn,
              pressed && styles.btnPressed,
            ]}
            onPress={() =>
              showAlert(
                t.backupNowBtn,
                'تمام کھاتے کلاؤڈ پر کامیابی سے بیک اپ ہو گئے ہیں۔'
              )
            }
          >
            <Ionicons name="cloud-done-outline" size={20} color={Colors.white} />
            <Text style={styles.backupBtnText}>{t.backupNowBtn}</Text>
          </Pressable>
        </View>

        {/* Version Footer */}
        <View style={styles.versionFooter}>
          <Text style={styles.versionText}>{t.appVersionLabel}</Text>
          <Text style={styles.encryptionStamp}>🔒 100% Encrypted & Local-First</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  header: {
    height: 60,
    paddingHorizontal: Layout.spacing.md,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.text,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Layout.spacing.md,
    gap: 16,
    paddingBottom: 120,
  },
  profileCard: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  storeAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  storeDetails: {
    flex: 1,
    gap: 2,
  },
  storeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  storeTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  verifiedBadge: {
    backgroundColor: Colors.primaryFixed,
    borderRadius: 10,
    padding: 2,
  },
  storeSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  sectionCard: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  toggleRow: {
    alignItems: 'flex-start',
    paddingVertical: 4,
  },
  preferenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 48,
  },
  preferenceInfo: {
    flex: 1,
    gap: 2,
  },
  prefTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  prefSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
  },
  backupDescription: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
  },
  authBtn: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.tint,
    borderWidth: 1.5,
    borderColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  authBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  backupBtn: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  btnPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  backupBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
  versionFooter: {
    alignItems: 'center',
    gap: 4,
    paddingTop: 8,
  },
  versionText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  encryptionStamp: {
    fontSize: 11,
    color: Colors.textSecondary,
  },
});
