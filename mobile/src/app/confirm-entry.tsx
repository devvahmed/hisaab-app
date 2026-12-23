import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { showAlert } from '@/utils/platformAlert';

export default function ConfirmEntryScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { transcript } = useLocalSearchParams<{ transcript?: string }>();
  const displayTranscript =
    (Array.isArray(transcript) ? transcript[0] : transcript) ||
    '“علی کو ۲۰ ہزار کا فون دیا، ۵ ہزار نقد...”';

  const handleConfirm = () => {
    showAlert(
      t.entrySavedTitle,
      t.entryConfirmedSuccess,
      [
        {
          text: 'OK',
          onPress: () =>
            router.push({ pathname: '/customer-detail', params: { id: 'ali-raza' } } as never),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.btnPressed,
          ]}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </Pressable>

        <View style={styles.stepBadge}>
          <View style={styles.pulseDot} />
          <Text style={styles.stepBadgeText}>{t.step2Badge}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel entry"
          style={({ pressed }) => [
            styles.iconButton,
            pressed && styles.btnPressed,
          ]}
          onPress={() => router.push('/')}
        >
          <Ionicons name="close" size={22} color={Colors.textSecondary} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Micro Audio Transcript Pill */}
        <View style={styles.audioPill}>
          <View style={styles.audioLeft}>
            <Ionicons name="pulse" size={18} color={Colors.primary} />
            <Text style={styles.audioText} numberOfLines={1}>
              {displayTranscript}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            style={styles.replayBtn}
            onPress={() => showAlert('Play Audio', 'آواز چلائی جا رہی ہے...')}
          >
            <Ionicons name="reload" size={14} color={Colors.primary} />
            <Text style={styles.replayText}>سنیں</Text>
          </Pressable>
        </View>

        {/* Screen Heading */}
        <View style={styles.headingCol}>
          <View style={styles.aiBadge}>
            <Ionicons name="sparkles" size={14} color={Colors.primary} />
            <Text style={styles.aiBadgeText}>AI Parsed • خودکار اندراج</Text>
          </View>
          <Text style={styles.mainTitle}>{t.confirmEntryHeading}</Text>
          <Text style={styles.subTitle}>{t.checkBreakdownSubtitle}</Text>
        </View>

        {/* Parsed Summary Bento Card */}
        <View style={styles.bentoCard}>
          <View style={styles.bentoHeader}>
            <View style={styles.bentoTitleGroup}>
              <View style={styles.receiptIconCircle}>
                <Ionicons name="receipt-outline" size={16} color={Colors.primary} />
              </View>
              <Text style={styles.bentoTitle}>{t.voiceBreakdownCardTitle}</Text>
            </View>
          </View>

          {/* Row 1: Customer */}
          <View style={styles.bentoRow}>
            <View style={styles.rowLeft}>
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarLetter}>ع</Text>
              </View>
              <View>
                <Text style={styles.rowLabel}>{t.customerLabel}</Text>
                <Text style={styles.rowValueBold}>علی خان • Ali Khan</Text>
              </View>
            </View>
            <Pressable
              style={styles.editBtn}
              onPress={() => showAlert('Edit', 'گاہک تبدیل کریں')}
            >
              <Ionicons name="pencil" size={16} color={Colors.textSecondary} />
            </Pressable>
          </View>

          {/* Row 2: Item */}
          <View style={styles.bentoRow}>
            <View style={styles.rowLeft}>
              <View style={styles.iconCircle}>
                <Ionicons name="phone-portrait-outline" size={18} color={Colors.textSecondary} />
              </View>
              <View>
                <Text style={styles.rowLabel}>{t.itemLabel}</Text>
                <View style={styles.itemTagRow}>
                  <Text style={styles.rowValueBold}>موبائل فون • Phone</Text>
                  <View style={styles.categoryPill}>
                    <Text style={styles.categoryPillText}>الیکٹرانکس</Text>
                  </View>
                </View>
              </View>
            </View>
            <Pressable
              style={styles.editBtn}
              onPress={() => showAlert('Edit', 'سامان تبدیل کریں')}
            >
              <Ionicons name="pencil" size={16} color={Colors.textSecondary} />
            </Pressable>
          </View>

          {/* Row 3: Total Amount (High Impact Highlight) */}
          <View style={styles.highlightRow}>
            <View>
              <Text style={styles.highlightLabel}>{t.totalAmountLabel}</Text>
              <Text style={styles.highlightAmount}>Rs 20,000</Text>
            </View>
            <Pressable
              style={styles.editBtnWhite}
              onPress={() => showAlert('Edit', 'رقم تبدیل کریں')}
            >
              <Ionicons name="pencil" size={16} color={Colors.primary} />
            </Pressable>
          </View>

          {/* Row 4: Advance Paid */}
          <View style={styles.bentoRow}>
            <View style={styles.rowLeft}>
              <View>
                <View style={styles.advanceTitleRow}>
                  <Text style={styles.rowLabel}>{t.advancePaidRowLabel}</Text>
                  <View style={styles.cashPill}>
                    <View style={styles.greenMiniDot} />
                    <Text style={styles.cashPillText}>{t.cashReceivedPill}</Text>
                  </View>
                </View>
                <Text style={styles.rowValueBold}>Rs 5,000</Text>
              </View>
            </View>
            <Pressable
              style={styles.editBtn}
              onPress={() => showAlert('Edit', 'ایڈوانس تبدیل کریں')}
            >
              <Ionicons name="pencil" size={16} color={Colors.textSecondary} />
            </Pressable>
          </View>

          {/* Row 5: Installments Plan */}
          <View style={styles.bentoRow}>
            <View style={styles.rowLeft}>
              <View>
                <Text style={styles.rowLabel}>{t.installmentsPlanRowLabel}</Text>
                <Text style={styles.rowValueBold}>
                  5 × Rs 3,000 {t.monthlyInstallmentSuffix}
                </Text>
                <Text style={styles.remainingBalanceText}>
                  {t.remainingBalanceLabel}: Rs 15,000
                </Text>
              </View>
            </View>
            <Pressable
              style={styles.editBtn}
              onPress={() => showAlert('Edit', 'اقساط تبدیل کریں')}
            >
              <Ionicons name="pencil" size={16} color={Colors.textSecondary} />
            </Pressable>
          </View>

          {/* Row 6: Needs Confirmation Field */}
          <View style={styles.confirmBox}>
            <View style={styles.confirmBoxBar} />
            <View style={styles.confirmBoxContent}>
              <View style={styles.confirmBoxHeader}>
                <Ionicons name="help-circle" size={16} color={Colors.primary} />
                <Text style={styles.confirmBoxAlertText}>{t.pleaseConfirmBadge}</Text>
              </View>
              <Text style={styles.rowLabel}>{t.firstDueDateLabel}</Text>
              <View style={styles.dateRow}>
                <Text style={styles.dateValue}>{t.firstDueDateValue}</Text>
                <View style={styles.nextMonthPill}>
                  <Text style={styles.nextMonthText}>{t.nextMonthBadge}</Text>
                </View>
              </View>
            </View>
            <Pressable
              style={styles.calendarBtn}
              onPress={() => showAlert('Calendar', 'تاریخ کا انتخاب کریں')}
            >
              <Ionicons name="calendar" size={18} color={Colors.white} />
            </Pressable>
          </View>
        </View>

        {/* Customer Balance Preview Pill */}
        <View style={styles.balancePreviewPill}>
          <View style={styles.walletCircle}>
            <Ionicons name="wallet-outline" size={18} color={Colors.primary} />
          </View>
          <View style={styles.previewInfo}>
            <Text style={styles.previewLabel}>{t.updatedLedgerPreview}</Text>
            <Text style={styles.previewValue}>
              {t.newBalanceLabel} <Text style={styles.previewAmount}>Rs 15,000</Text>
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
        </View>

        {/* Bottom Actions */}
        <View style={styles.actionsCol}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.confirmActionBtn}
            style={({ pressed }) => [
              styles.confirmBtn,
              pressed && styles.btnPressed,
            ]}
            onPress={handleConfirm}
          >
            <Ionicons name="checkmark-circle" size={22} color={Colors.white} />
            <Text style={styles.confirmBtnText}>{t.confirmActionBtn}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.recordAgainBtn}
            style={({ pressed }) => [
              styles.recordAgainBtn,
              pressed && styles.btnPressed,
            ]}
            onPress={() => router.push('/voice-recording')}
          >
            <Ionicons name="mic" size={18} color={Colors.primary} />
            <Text style={styles.recordAgainText}>{t.recordAgainBtn}</Text>
          </Pressable>

          <Text style={styles.stampText}>🔒 {t.encryptedBackUpStamp}</Text>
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
  topBar: {
    height: 60,
    paddingHorizontal: Layout.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  stepBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.secondaryContainer,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Layout.borderRadius.full,
  },
  pulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  stepBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Layout.spacing.md,
    gap: 16,
    paddingBottom: Layout.spacing.xl + 20,
  },
  audioPill: {
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  audioLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  audioText: {
    fontSize: 13,
    color: Colors.text,
    fontWeight: '600',
    flex: 1,
  },
  replayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.white,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Layout.borderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  replayText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  headingCol: {
    alignItems: 'center',
    gap: 4,
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.secondaryContainer,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Layout.borderRadius.full,
    marginBottom: 2,
  },
  aiBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  mainTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.text,
  },
  subTitle: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  bentoCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  bentoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 4,
  },
  bentoTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  receiptIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  bentoRow: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.white,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  rowLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  rowValueBold: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
  },
  itemTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  categoryPill: {
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Layout.borderRadius.full,
  },
  categoryPillText: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  editBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  highlightRow: {
    backgroundColor: Colors.secondaryContainer,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  highlightLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  highlightAmount: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: -0.5,
  },
  editBtnWhite: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  advanceTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  cashPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.white,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Layout.borderRadius.full,
  },
  greenMiniDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.primary,
  },
  cashPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
  },
  remainingBalanceText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.alertRed,
    marginTop: 2,
  },
  confirmBox: {
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  confirmBoxBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: Colors.primary,
  },
  confirmBoxContent: {
    paddingLeft: 6,
    gap: 2,
  },
  confirmBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  confirmBoxAlertText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  nextMonthPill: {
    backgroundColor: Colors.white,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Layout.borderRadius.full,
  },
  nextMonthText: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.primary,
  },
  calendarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  balancePreviewPill: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  walletCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.secondaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewInfo: {
    flex: 1,
    gap: 2,
  },
  previewLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  previewValue: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  previewAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.alertRed,
  },
  actionsCol: {
    gap: 10,
    paddingTop: 4,
  },
  confirmBtn: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },
  confirmBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  recordAgainBtn: {
    minHeight: 48,
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  recordAgainText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
  },
  stampText: {
    textAlign: 'center',
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 4,
  },
});

