import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { AuthConfig } from '@/constants/config';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { LanguageToggle } from '@/components';
import { AuthApi } from '@/services/authApi';

type AuthMode = 'new' | 'existing';
type FocusedField = 'phone' | 'shopName' | 'ownerName' | 'city' | null;

interface FormErrors {
  phone?: string;
  shopName?: string;
  ownerName?: string;
  otp?: string;
  save?: string;
}

function normalizePkDigits(input: string): string {
  const digits = input.replace(/[^0-9]/g, '');
  if (digits.startsWith('92') && digits.length >= 12) {
    return digits.slice(2, 12);
  }
  if (digits.startsWith('0')) {
    return digits.slice(1, 11);
  }
  return digits.slice(0, 10);
}

function formatDisplayPkNumber(digits: string): string {
  if (digits.length <= 3) return digits;
  return `${digits.slice(0, 3)} ${digits.slice(3, 10)}`;
}

function toE164PkPhone(digits: string): string | null {
  if (!/^3\d{9}$/.test(digits)) return null;
  return `+92${digits}`;
}

export default function LoginScreen() {
  const { t } = useLanguage();
  const { signIn } = useAuth();
  const router = useRouter();

  const [mode, setMode] = useState<AuthMode>('new');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [city, setCity] = useState<string>(AuthConfig.DEFAULT_CITY);

  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [verifiedTokens, setVerifiedTokens] = useState<{
    accessToken: string;
    refreshToken: string;
  } | null>(null);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '']);
  const [countdown, setCountdown] = useState(0);

  const [focusedField, setFocusedField] = useState<FocusedField>('phone');
  const [focusedOtpIdx, setFocusedOtpIdx] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});

  const phoneInputRef = useRef<any>(null);
  const otpBox0 = useRef<any>(null);
  const otpBox1 = useRef<any>(null);
  const otpBox2 = useRef<any>(null);
  const otpBox3 = useRef<any>(null);
  const otpRefs = [otpBox0, otpBox1, otpBox2, otpBox3];

  useEffect(() => {
    if (!otpSent || countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [otpSent, countdown]);

  const handlePhoneChange = (text: string) => {
    const cleaned = normalizePkDigits(text);
    setPhoneDigits(cleaned);
    if (errors.phone) {
      setErrors((prev) => ({ ...prev, phone: undefined }));
    }
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrors({});
    setOtpSent(false);
    setOtpVerified(false);
    setVerifiedTokens(null);
    setOtpDigits(['', '', '', '']);
    setCountdown(0);
  };

  const validateBeforeOtp = (): boolean => {
    const nextErrors: FormErrors = {};
    if (!toE164PkPhone(phoneDigits)) {
      nextErrors.phone = t.invalidPhoneError;
    }
    if (mode === 'new') {
      if (!shopName.trim()) {
        nextErrors.shopName = t.shopNameRequiredError;
      }
      if (!ownerName.trim()) {
        nextErrors.ownerName = t.ownerNameRequiredError;
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSendCode = async () => {
    if (!validateBeforeOtp()) return;
    const e164Phone = toE164PkPhone(phoneDigits);
    if (!e164Phone) return;

    setLoading(true);
    try {
      const res = await AuthApi.requestOtp(e164Phone);
      if (res.success) {
        setOtpSent(true);
        setOtpVerified(false);
        setVerifiedTokens(null);
        setOtpDigits(['', '', '', '']);
        setCountdown(AuthConfig.OTP_RESEND_SECONDS);
        setErrors({});
        setTimeout(() => {
          otpBox0.current?.focus();
        }, 120);
      } else {
        setErrors({ phone: res.error || t.invalidPhoneError });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0 || loading) return;
    const e164Phone = toE164PkPhone(phoneDigits);
    if (!e164Phone) return;

    setCountdown(AuthConfig.OTP_RESEND_SECONDS);
    setOtpDigits(['', '', '', '']);
    setErrors((prev) => ({ ...prev, otp: undefined }));
    await AuthApi.requestOtp(e164Phone);
    otpBox0.current?.focus();
  };

  const handleChangeNumber = () => {
    setOtpSent(false);
    setOtpVerified(false);
    setVerifiedTokens(null);
    setOtpDigits(['', '', '', '']);
    setCountdown(0);
    setErrors({});
    setTimeout(() => {
      phoneInputRef.current?.focus();
    }, 100);
  };

  const handleOtpChange = (text: string, index: number) => {
    setErrors((prev) => ({ ...prev, otp: undefined, save: undefined }));
    const numeric = text.replace(/[^0-9]/g, '');

    // Support pasting / autofilling full 4-digit OTP into any box
    if (numeric.length > 1) {
      const chars = numeric.slice(0, 4).split('');
      const filled = ['0', '1', '2', '3'].map((_, i) => chars[i] || '');
      setOtpDigits(filled);
      const focusIdx = Math.min(chars.length - 1, 3);
      otpRefs[focusIdx].current?.focus();
      return;
    }

    const digit = numeric.slice(-1);
    const updated = [...otpDigits];
    updated[index] = digit;
    setOtpDigits(updated);

    if (digit && index < 3) {
      otpRefs[index + 1].current?.focus();
    }
  };

  const handleOtpKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs[index - 1].current?.focus();
    }
  };

  const completeShopAndSession = async (
    e164Phone: string,
    tokens: { accessToken: string; refreshToken: string }
  ) => {
    if (mode === 'new') {
      if (!validateBeforeOtp()) return;

      const saveRes = await AuthApi.saveShopProfile({
        phone: e164Phone,
        shopName: shopName.trim(),
        ownerName: ownerName.trim(),
        city: city.trim() || AuthConfig.DEFAULT_CITY,
      });

      if (!saveRes.success || !saveRes.user) {
        // Keep OTP verified & form data intact; retry only shop save next time
        setErrors((prev) => ({ ...prev, save: t.shopSaveError }));
        return;
      }

      await signIn({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: saveRes.user,
      });
    } else {
      const existingUser = AuthApi.getExistingUserProfile(e164Phone);
      await signIn({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        user: existingUser,
      });
    }

    router.replace('/(tabs)');
  };

  const handleVerifyAndStart = async () => {
    const e164Phone = toE164PkPhone(phoneDigits);
    if (!e164Phone) {
      setErrors({ phone: t.invalidPhoneError });
      return;
    }

    setLoading(true);
    try {
      let activeTokens = verifiedTokens;

      // Only verify OTP if not already verified in this attempt
      if (!otpVerified || !activeTokens) {
        const otpCode = otpDigits.join('');
        if (otpCode.length !== 4) {
          setErrors({ otp: t.wrongOtpError });
          return;
        }

        const verifyRes = await AuthApi.verifyOtp(e164Phone, otpCode);
        if (!verifyRes.success || !verifyRes.accessToken || !verifyRes.refreshToken) {
          setErrors({ otp: t.wrongOtpError });
          return;
        }

        activeTokens = {
          accessToken: verifyRes.accessToken,
          refreshToken: verifyRes.refreshToken,
        };
        setVerifiedTokens(activeTokens);
        setOtpVerified(true);
      }

      await completeShopAndSession(e164Phone, activeTokens);
    } catch {
      setErrors((prev) => ({ ...prev, save: t.shopSaveError }));
    } finally {
      setLoading(false);
    }
  };

  const primaryButtonText = otpVerified
    ? t.retrySaveBtn
    : otpSent
    ? t.startBtn
    : t.sendCodeBtn;

  const isModeSwitchVisible = !otpSent;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Top Utility Row: Brand Tag & Language Toggle */}
          <View style={styles.topRow}>
            <View style={styles.brandBadge}>
              <View style={styles.brandIconCircle}>
                <Ionicons name="mic" size={16} color={Colors.white} />
              </View>
              <Text style={styles.brandText}>Sbortix</Text>
            </View>

            <LanguageToggle />
          </View>

          {/* Header Section */}
          <View style={styles.headerBlock}>
            <Text style={styles.headingText}>
              {mode === 'new' ? t.loginNewTitle : t.loginExistingTitle}
            </Text>
            <Text style={styles.subtitleText}>
              {mode === 'new' ? t.loginNewSubtitle : t.loginExistingSubtitle}
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            {/* Mobile Number (+92 prefilled) */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t.phoneInputLabel} *</Text>
              <View
                style={[
                  styles.inputContainer,
                  focusedField === 'phone' && styles.inputFocused,
                  errors.phone ? styles.inputError : null,
                  otpSent && styles.inputLocked,
                ]}
              >
                <View style={styles.countryPrefix}>
                  <Text style={styles.prefixText}>+92</Text>
                  <View style={styles.prefixDivider} />
                </View>
                <TextInput
                  ref={phoneInputRef}
                  style={[styles.textInput, styles.ltrInput]}
                  placeholder={t.phoneInputPlaceholder}
                  placeholderTextColor={Colors.textSecondary}
                  keyboardType="phone-pad"
                  value={formatDisplayPkNumber(phoneDigits)}
                  onChangeText={handlePhoneChange}
                  onFocus={() => setFocusedField('phone')}
                  onBlur={() => setFocusedField(null)}
                  editable={!otpSent}
                  maxLength={12}
                  autoFocus
                  selectionColor={Colors.primary}
                />
                {phoneDigits.length > 0 && !otpSent && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Clear phone number"
                    onPress={() => handlePhoneChange('')}
                    style={styles.clearTouch}
                  >
                    <Ionicons name="close-circle" size={20} color={Colors.textSecondary} />
                  </Pressable>
                )}
              </View>
              {errors.phone ? <Text style={styles.errorText}>{errors.phone}</Text> : null}
            </View>

            {/* Mode A Fields: Shop Name, Owner Name, City */}
            {mode === 'new' && (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>{t.shopNameLabel} *</Text>
                  <View
                    style={[
                      styles.inputContainer,
                      focusedField === 'shopName' && styles.inputFocused,
                      errors.shopName ? styles.inputError : null,
                      otpSent && !otpVerified && styles.inputLocked,
                    ]}
                  >
                    <Ionicons name="storefront-outline" size={20} color={Colors.textSecondary} />
                    <TextInput
                      style={styles.textInput}
                      placeholder={t.shopNamePlaceholder}
                      placeholderTextColor={Colors.textSecondary}
                      value={shopName}
                      onChangeText={(val) => {
                        setShopName(val);
                        if (errors.shopName || errors.save) {
                          setErrors((prev) => ({
                            ...prev,
                            shopName: undefined,
                            save: undefined,
                          }));
                        }
                      }}
                      onFocus={() => setFocusedField('shopName')}
                      onBlur={() => setFocusedField(null)}
                      editable={!otpSent || otpVerified}
                      selectionColor={Colors.primary}
                    />
                  </View>
                  {errors.shopName ? (
                    <Text style={styles.errorText}>{errors.shopName}</Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>{t.ownerNameLabel} *</Text>
                  <View
                    style={[
                      styles.inputContainer,
                      focusedField === 'ownerName' && styles.inputFocused,
                      errors.ownerName ? styles.inputError : null,
                      otpSent && !otpVerified && styles.inputLocked,
                    ]}
                  >
                    <Ionicons name="person-outline" size={20} color={Colors.textSecondary} />
                    <TextInput
                      style={styles.textInput}
                      placeholder={t.ownerNamePlaceholder}
                      placeholderTextColor={Colors.textSecondary}
                      value={ownerName}
                      onChangeText={(val) => {
                        setOwnerName(val);
                        if (errors.ownerName || errors.save) {
                          setErrors((prev) => ({
                            ...prev,
                            ownerName: undefined,
                            save: undefined,
                          }));
                        }
                      }}
                      onFocus={() => setFocusedField('ownerName')}
                      onBlur={() => setFocusedField(null)}
                      editable={!otpSent || otpVerified}
                      selectionColor={Colors.primary}
                    />
                  </View>
                  {errors.ownerName ? (
                    <Text style={styles.errorText}>{errors.ownerName}</Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>{t.cityLabel}</Text>
                  <View
                    style={[
                      styles.inputContainer,
                      focusedField === 'city' && styles.inputFocused,
                      otpSent && !otpVerified && styles.inputLocked,
                    ]}
                  >
                    <Ionicons name="location-outline" size={20} color={Colors.textSecondary} />
                    <TextInput
                      style={styles.textInput}
                      placeholder={t.cityPlaceholder}
                      placeholderTextColor={Colors.textSecondary}
                      value={city}
                      onChangeText={setCity}
                      onFocus={() => setFocusedField('city')}
                      onBlur={() => setFocusedField(null)}
                      editable={!otpSent || otpVerified}
                      selectionColor={Colors.primary}
                    />
                  </View>
                </View>
              </>
            )}

            {/* Inline 4-Box OTP Section (Same Screen) */}
            {otpSent && !otpVerified && (
              <View style={styles.otpSection}>
                <View style={styles.otpDivider} />
                <Text style={styles.otpPrompt}>{t.enterOtpPrompt}</Text>

                <View style={styles.otpRow}>
                  {otpDigits.map((digit, idx) => (
                    <TextInput
                      key={idx}
                      ref={otpRefs[idx]}
                      style={[
                        styles.otpBox,
                        focusedOtpIdx === idx && styles.otpBoxFocused,
                        digit ? styles.otpBoxFilled : null,
                        errors.otp ? styles.otpBoxError : null,
                      ]}
                      value={digit}
                      onChangeText={(val) => handleOtpChange(val, idx)}
                      onKeyPress={(e) => handleOtpKeyPress(e, idx)}
                      onFocus={() => setFocusedOtpIdx(idx)}
                      onBlur={() => setFocusedOtpIdx(null)}
                      keyboardType="number-pad"
                      maxLength={idx === 0 ? 4 : 1}
                      selectTextOnFocus
                      textContentType="oneTimeCode"
                      selectionColor={Colors.primary}
                    />
                  ))}
                </View>

                {errors.otp ? <Text style={styles.otpErrorText}>{errors.otp}</Text> : null}

                {/* Small Action Links: Resend (30s) & Change Number */}
                <View style={styles.otpLinksRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      countdown > 0 ? t.resendCountdown(countdown) : t.resendOtpBtn
                    }
                    style={styles.linkTouchTarget}
                    onPress={handleResend}
                    disabled={countdown > 0}
                  >
                    <Text
                      style={[
                        styles.smallLinkText,
                        countdown > 0 ? styles.smallLinkMuted : styles.smallLinkPrimary,
                      ]}
                    >
                      {countdown > 0 ? t.resendCountdown(countdown) : t.resendOtpBtn}
                    </Text>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t.changeNumberBtn}
                    style={styles.linkTouchTarget}
                    onPress={handleChangeNumber}
                  >
                    <Text style={[styles.smallLinkText, styles.smallLinkPrimary]}>
                      {t.changeNumberBtn}
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* Shop Save Failure Retry Banner (OTP already verified; do not re-ask OTP) */}
            {otpVerified && (
              <View style={styles.verifiedRetryBanner}>
                <View style={styles.verifiedRow}>
                  <Ionicons name="checkmark-circle" size={18} color={Colors.primary} />
                  <Text style={styles.verifiedText}>{t.otpVerifiedNotice}</Text>
                </View>
                {errors.save ? <Text style={styles.errorText}>{errors.save}</Text> : null}
              </View>
            )}
          </View>

          {/* Mode Toggle Link Below Form */}
          {isModeSwitchVisible && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                mode === 'new' ? t.existingAccountLink : t.createAccountLink
              }
              style={({ pressed }) => [
                styles.modeSwitchBtn,
                pressed && styles.btnPressed,
              ]}
              onPress={() => switchMode(mode === 'new' ? 'existing' : 'new')}
            >
              <Text style={styles.modeSwitchText}>
                {mode === 'new' ? t.existingAccountLink : t.createAccountLink}
              </Text>
            </Pressable>
          )}
        </ScrollView>

        {/* Pinned Full-Width Primary Button at Bottom */}
        <View style={styles.bottomBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={primaryButtonText}
            style={({ pressed }) => [
              styles.primaryBtn,
              loading && styles.primaryBtnDisabled,
              pressed && !loading && styles.btnPressed,
            ]}
            onPress={otpSent ? handleVerifyAndStart : handleSendCode}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.primaryBtnText}>{primaryButtonText}</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Layout.spacing.md,
    paddingTop: Layout.spacing.sm,
    paddingBottom: Layout.spacing.lg,
    gap: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.tint,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Layout.borderRadius.full,
  },
  brandIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.text,
  },
  headerBlock: {
    gap: 4,
    paddingTop: 4,
  },
  headingText: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.3,
  },
  subtitleText: {
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  formCard: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 14,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
  },
  inputContainer: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.white,
    borderRadius: Layout.borderRadius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  inputFocused: {
    borderColor: Colors.primary,
    backgroundColor: Colors.white,
  },
  inputError: {
    borderColor: Colors.alertRed,
  },
  inputLocked: {
    backgroundColor: Colors.surfaceAlt,
    opacity: 0.85,
  },
  countryPrefix: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  prefixText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    writingDirection: 'ltr',
  },
  prefixDivider: {
    width: 1,
    height: 22,
    backgroundColor: Colors.border,
  },
  textInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    paddingVertical: 12,
  },
  ltrInput: {
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  clearTouch: {
    minWidth: Layout.minLinkTarget,
    minHeight: Layout.minLinkTarget,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -10,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.alertRed,
    paddingHorizontal: 4,
  },
  otpSection: {
    gap: 12,
    paddingTop: 4,
  },
  otpDivider: {
    height: 1,
    backgroundColor: Colors.border,
  },
  otpPrompt: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    textAlign: 'center',
  },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  otpBox: {
    width: 58,
    height: 60,
    borderRadius: Layout.borderRadius.lg,
    backgroundColor: Colors.white,
    borderWidth: 1.5,
    borderColor: Colors.border,
    fontSize: 24,
    fontWeight: '800',
    color: Colors.text,
    textAlign: 'center',
    writingDirection: 'ltr',
  },
  otpBoxFocused: {
    borderColor: Colors.primary,
    backgroundColor: Colors.tint,
  },
  otpBoxFilled: {
    borderColor: Colors.primary,
  },
  otpBoxError: {
    borderColor: Colors.alertRed,
    backgroundColor: Colors.alertTint,
  },
  otpErrorText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.alertRed,
    textAlign: 'center',
  },
  otpLinksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  linkTouchTarget: {
    minHeight: Layout.minLinkTarget,
    minWidth: Layout.minLinkTarget,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  smallLinkText: {
    fontSize: 13,
    fontWeight: '700',
  },
  smallLinkPrimary: {
    color: Colors.primary,
  },
  smallLinkMuted: {
    color: Colors.textSecondary,
  },
  verifiedRetryBanner: {
    backgroundColor: Colors.tint,
    borderRadius: Layout.borderRadius.md,
    borderWidth: 1,
    borderColor: Colors.primaryFixedDim,
    padding: 12,
    gap: 4,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  verifiedText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
    flex: 1,
  },
  modeSwitchBtn: {
    minHeight: Layout.minLinkTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  modeSwitchText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primary,
  },
  bottomBar: {
    paddingHorizontal: Layout.spacing.md,
    paddingVertical: 12,
    backgroundColor: Colors.white,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  primaryBtn: {
    width: '100%',
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryBtnDisabled: {
    opacity: 0.65,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});
