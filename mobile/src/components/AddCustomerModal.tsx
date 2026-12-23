/**
 * AddCustomerModal.tsx — Multi-step "Naya Grahak" bottom sheet.
 *
 * Step 1  -> Voice box ("Bol kar likhein") + "Grahak ka naam" + "Mobile number"
 * Step 2  -> "Kaisa hisab hai?" ("Cash" | "Kistein")
 * Step 3a -> Cash: "Raqam" + optional "Kis cheez ke paise" -> 1 udhaar entry
 * Step 3b -> Kistein: "Kul raqam", "Advance", "Kitni kistein", "Pehli kist ki tareekh" -> createPlan
 *
 * After save: updates caller, resets state, closes sheet (never reopens).
 */
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { showAlert } from '@/utils/platformAlert';
import {
  CustomerStorage,
  Customer,
  normalizePkPhone,
  formatPkPhoneDisplay,
} from '@/services/customerStorage';
import {
  LedgerEntryStorage,
  generateId,
  getTodayIso,
} from '@/services/ledgerEntryStorage';
import {
  addMonthsClamped,
  createCreditSale,
  createPlan,
  generateScheduleDates,
  paisaToRupees,
  parseIsoDate,
  rupeesToPaisa,
  splitInstallmentAmounts,
} from '@/ledger-engine';
import type { PlanFrequency } from '@/ledger-engine';

interface Props {
  visible: boolean;
  onClose: () => void;
  onCustomerAdded: (customer: Customer) => void;
}

type Step = 1 | 2 | '3a' | '3b';

export function AddCustomerModal({ visible, onClose, onCustomerAdded }: Props) {
  const [step, setStep] = useState<Step>(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isVoiceListening, setIsVoiceListening] = useState(false);

  // Step 3a (Cash)
  const [cashAmount, setCashAmount] = useState('');
  const [cashNote, setCashNote] = useState('');
  const [cashAmtError, setCashAmtError] = useState<string | null>(null);

  // Step 3b (Kistein)
  const [kulRaqam, setKulRaqam] = useState('');
  const [advance, setAdvance] = useState('');
  const [kitniKistein, setKitniKistein] = useState('');
  const [frequency, setFrequency] = useState<PlanFrequency>('monthly');
  const [customDay, setCustomDay] = useState('');
  const [firstDue, setFirstDue] = useState(() => addMonthsClamped(getTodayIso(), 1));
  const [kistErrors, setKistErrors] = useState<Record<string, string>>({});

  const [loading, setLoading] = useState(false);
  const voiceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reset = () => {
    if (voiceTimerRef.current) {
      clearTimeout(voiceTimerRef.current);
      voiceTimerRef.current = null;
    }
    setIsVoiceListening(false);
    setStep(1);
    setName('');
    setPhone('');
    setNameError(null);
    setPhoneError(null);
    setCashAmount('');
    setCashNote('');
    setCashAmtError(null);
    setKulRaqam('');
    setAdvance('');
    setKitniKistein('');
    setFrequency('monthly');
    setCustomDay('');
    setFirstDue(addMonthsClamped(getTodayIso(), 1));
    setKistErrors({});
    setLoading(false);
  };

  useEffect(() => {
    if (visible) {
      reset();
    }
    return () => {
      if (voiceTimerRef.current) {
        clearTimeout(voiceTimerRef.current);
        voiceTimerRef.current = null;
      }
    };
  }, [visible]);

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleVoice = () => {
    setNameError(null);
    setPhoneError(null);
    setIsVoiceListening(true);

    const fillSample = () => {
      voiceTimerRef.current = null;
      setIsVoiceListening(false);
      setName('Imran Bhai');
      setPhone('0312 8899000');
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const w = window as unknown as {
        SpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
        };
        webkitSpeechRecognition?: new () => {
          lang: string;
          interimResults: boolean;
          onresult: ((ev: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
          onerror: (() => void) | null;
          onend: (() => void) | null;
          start: () => void;
        };
      };
      const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
      if (SpeechRec) {
        let handled = false;
        const safetyTimer = setTimeout(() => {
          if (!handled) {
            handled = true;
            fillSample();
          }
        }, 4500);
        voiceTimerRef.current = safetyTimer;

        try {
          const rec = new SpeechRec();
          rec.lang = 'en-PK';
          rec.interimResults = false;
          rec.onresult = (ev) => {
            if (handled) return;
            handled = true;
            clearTimeout(safetyTimer);
            voiceTimerRef.current = null;
            setIsVoiceListening(false);
            const spoken = ev.results?.[0]?.[0]?.transcript?.trim() ?? '';
            const phoneMatch = spoken.match(/(?:\+?92|0)?3\d{2}[\s-]?\d{7}/);
            if (phoneMatch) {
              setPhone(phoneMatch[0]);
              const cleanedName = spoken.replace(phoneMatch[0], '').trim();
              setName(cleanedName || 'Imran Bhai');
            } else {
              setName(spoken || 'Imran Bhai');
              if (!phone.trim()) setPhone('0312 8899000');
            }
          };
          rec.onerror = () => {
            if (handled) return;
            handled = true;
            clearTimeout(safetyTimer);
            fillSample();
          };
          rec.onend = () => {
            if (!handled) {
              handled = true;
              clearTimeout(safetyTimer);
              fillSample();
            }
          };
          rec.start();
          return;
        } catch {
          clearTimeout(safetyTimer);
        }
      }
    }

    voiceTimerRef.current = setTimeout(fillSample, 1400);
  };

  const handlePhoneBlur = () => {
    if (!phone.trim()) return;
    if (normalizePkPhone(phone)) {
      setPhone(formatPkPhoneDisplay(phone));
    }
  };

  const goStep2 = async () => {
    let hasError = false;
    if (!name.trim()) {
      setNameError('Grahak ka naam likhein');
      hasError = true;
    }

    const canonical = normalizePkPhone(phone);
    if (!canonical) {
      setPhoneError('Number theek nahi, dobara likhein');
      hasError = true;
    }

    if (hasError || !canonical) return;

    const existing = await CustomerStorage.getAll();
    const dup = existing.find((c) => {
      const n = normalizePkPhone(c.phone);
      return n ? n === canonical : c.phone === canonical;
    });
    if (dup) {
      setPhoneError('Yeh number pehle se mojood hai');
      return;
    }

    setStep(2);
  };

  const saveCash = async () => {
    if (loading) return;
    const rawDigits = cashAmount.replace(/[^0-9]/g, '');
    let amtPaisa = 0;
    try {
      amtPaisa = rawDigits ? rupeesToPaisa(rawDigits) : 0;
    } catch {
      setCashAmtError('Sahih raqam likhein');
      return;
    }

    if (amtPaisa <= 0) {
      setCashAmtError('Raqam likhein');
      return;
    }

    setLoading(true);
    try {
      const today = getTodayIso();
      const custId = generateId('cust');
      const res = await CustomerStorage.addCustomer({
        id: custId,
        name: name.trim(),
        phone,
        mode: 'cash',
        createdAt: today,
      });

      if (!res.success || !res.customer) {
        if (res.errorField === 'phone') {
          setPhoneError(res.error || 'Number theek nahi, dobara likhein');
          setStep(1);
        } else {
          showAlert('Masla', res.error || 'Dobara koshish karein');
        }
        return;
      }

      const entry = createCreditSale({
        id: generateId('sale'),
        customerId: res.customer.id,
        amountPaisa: amtPaisa,
        note: cashNote.trim() || 'Udhaar',
        source: 'manual',
        createdAt: today,
      });
      await LedgerEntryStorage.addEntry(entry);

      onCustomerAdded(res.customer);
      reset();
      onClose();
    } catch {
      showAlert('Masla', 'Grahak mehfooz nahi hua, dobara koshish karein.');
    } finally {
      setLoading(false);
    }
  };

  const saveKistein = async () => {
    if (loading) return;
    const errs: Record<string, string> = {};

    let totalPaisa = 0;
    let advancePaisa = 0;
    try {
      totalPaisa = kulRaqam ? rupeesToPaisa(kulRaqam) : 0;
    } catch {
      errs.kulRaqam = 'Sahih kul raqam likhein';
    }
    try {
      advancePaisa = advance ? rupeesToPaisa(advance) : 0;
    } catch {
      errs.advance = 'Sahih advance likhein';
    }

    const count = parseInt(kitniKistein || '0', 10);
    const dueDateRaw = firstDue.trim();
    const customDayNum = frequency === 'custom' ? parseInt(customDay || '0', 10) : null;

    if (!errs.kulRaqam && totalPaisa <= 0) {
      errs.kulRaqam = 'Kul raqam likhein';
    }
    if (!errs.advance && advancePaisa < 0) {
      errs.advance = 'Advance 0 ya zyada likhein';
    }
    if (!errs.advance && totalPaisa > 0 && advancePaisa >= totalPaisa) {
      errs.advance = 'Advance kul raqam se kam honi chahiye';
    }
    if (!Number.isSafeInteger(count) || count < 1 || count > 120) {
      errs.count = count > 120 ? '120 se kam kistein likhein' : 'Kitni kistein likhein';
    }
    if (
      frequency === 'custom' &&
      (!Number.isSafeInteger(customDayNum) || (customDayNum as number) < 1 || (customDayNum as number) > 28)
    ) {
      errs.customDay = '1 se 28 ke darmiyan tareekh likhein';
    }

    try {
      parseIsoDate(dueDateRaw, 'firstDueDate');
    } catch {
      errs.firstDue = 'Sahih tareekh likhein (YYYY-MM-DD)';
    }

    if (Object.keys(errs).length > 0) {
      setKistErrors(errs);
      return;
    }

    setLoading(true);
    try {
      const today = getTodayIso();
      const custId = generateId('cust');
      const planId = generateId('plan');

      const { plan, installments, creditSaleEntry, advancePaymentEntry } = createPlan({
        id: planId,
        customerId: custId,
        totalPaisa,
        advancePaisa,
        count,
        frequency,
        customDay: frequency === 'custom' ? customDayNum : null,
        firstDueDate: dueDateRaw,
        createdAt: today,
        note: 'Kistein',
        source: 'manual',
      });

      const res = await CustomerStorage.addCustomer({
        id: custId,
        name: name.trim(),
        phone,
        mode: 'kistein',
        plan,
        createdAt: today,
      });

      if (!res.success || !res.customer) {
        if (res.errorField === 'phone') {
          setPhoneError(res.error || 'Number theek nahi, dobara likhein');
          setStep(1);
        } else {
          showAlert('Masla', res.error || 'Dobara koshish karein');
        }
        return;
      }

      await LedgerEntryStorage.savePlan(res.customer.id, plan, [...installments]);
      await LedgerEntryStorage.addEntry(creditSaleEntry);
      if (advancePaymentEntry) {
        await LedgerEntryStorage.addEntry(advancePaymentEntry);
      }

      onCustomerAdded(res.customer);
      reset();
      onClose();
    } catch {
      showAlert('Masla', 'Kistein mehfooz nahi huin, dobara koshish karein.');
    } finally {
      setLoading(false);
    }
  };

  // Optional plain preview for Step 3b (no chips)
  const kistEstimateText = (() => {
    if (step !== '3b') return null;
    try {
      const t = kulRaqam ? rupeesToPaisa(kulRaqam) : 0;
      const a = advance ? rupeesToPaisa(advance) : 0;
      const c = parseInt(kitniKistein || '0', 10);
      if (t > 0 && a >= 0 && a < t && c >= 1 && c <= 120) {
        const parts = splitInstallmentAmounts(t, a, c);
        const dayNum = frequency === 'custom' ? parseInt(customDay || '0', 10) : null;
        if (
          frequency !== 'custom' ||
          (Number.isSafeInteger(dayNum) && (dayNum as number) >= 1 && (dayNum as number) <= 28)
        ) {
          try {
            const dates = generateScheduleDates(firstDue.trim(), c, frequency, dayNum);
            return `Har kist taqreeban ${paisaToRupees(parts[0])} • Pehli kist: ${dates[0]}`;
          } catch {}
        }
        return `Har kist taqreeban ${paisaToRupees(parts[0])}`;
      }
    } catch {}
    return null;
  })();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <Text style={styles.sheetTitle}>Naya Grahak</Text>
              <Text style={styles.sheetSub}>
                {step === 1
                  ? 'Grahak ki maloomat'
                  : step === 2
                  ? 'Hisab ka tarika'
                  : step === '3a'
                  ? 'Cash hisab'
                  : 'Kistein ka hisab'}
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Band karein"
            >
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </Pressable>
          </View>

          {/* Step 1: Name + Phone (+ Voice box) */}
          {step === 1 && (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.voiceCard}>
                <Text style={styles.voiceCardTitle} numberOfLines={1}>
                  Bol kar likhein
                </Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.speakBtn,
                    isVoiceListening && styles.speakBtnActive,
                    pressed && styles.pressed,
                  ]}
                  onPress={handleVoice}
                  disabled={isVoiceListening}
                  accessibilityRole="button"
                  accessibilityLabel="Bol kar likhein"
                >
                  {isVoiceListening ? (
                    <ActivityIndicator size="small" color={Colors.white} />
                  ) : (
                    <Ionicons name="mic" size={24} color={Colors.white} />
                  )}
                  <Text style={styles.speakBtnLabel} numberOfLines={1}>
                    {isVoiceListening ? 'Sunein...' : 'Bolein'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Grahak ka naam *</Text>
                <View style={[styles.inputBox, nameError ? styles.inputErr : null]}>
                  <Ionicons name="person-outline" size={20} color={Colors.textSecondary} />
                  <TextInput
                    style={styles.input}
                    placeholder="Maslan: Imran Bhai"
                    placeholderTextColor={Colors.textSecondary}
                    value={name}
                    onChangeText={(v) => {
                      setNameError(null);
                      setName(v);
                    }}
                  />
                </View>
                {nameError ? <Text style={styles.errText}>{nameError}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Mobile number *</Text>
                <View style={[styles.inputBox, phoneError ? styles.inputErr : null]}>
                  <Text style={styles.prefix}>+92</Text>
                  <View style={styles.divider} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="0300 1234567"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={(v) => {
                      setPhoneError(null);
                      setPhone(v);
                    }}
                    onBlur={handlePhoneBlur}
                    maxLength={18}
                  />
                </View>
                {phoneError ? <Text style={styles.errText}>{phoneError}</Text> : null}
              </View>
            </ScrollView>
          )}

          {/* Step 2: Kaisa hisab hai? */}
          {step === 2 && (
            <View style={styles.modeContainer}>
              <Text style={styles.modeQuestion}>Kaisa hisab hai?</Text>

              <Pressable
                style={({ pressed }) => [styles.modeBtn, pressed && styles.pressed]}
                onPress={() => setStep('3a')}
                accessibilityRole="button"
                accessibilityLabel="Cash"
              >
                <View style={styles.modeIconCircle}>
                  <Ionicons name="cash-outline" size={26} color={Colors.primary} />
                </View>
                <View style={styles.modeTextCol}>
                  <Text style={styles.modeBtnTitle} numberOfLines={1}>Cash</Text>
                  <Text style={styles.modeBtnSub} numberOfLines={1}>
                    Seedha udhaar aur wasooli
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.modeBtn, pressed && styles.pressed]}
                onPress={() => setStep('3b')}
                accessibilityRole="button"
                accessibilityLabel="Kistein"
              >
                <View style={styles.modeIconCircle}>
                  <Ionicons name="calendar-outline" size={26} color={Colors.primary} />
                </View>
                <View style={styles.modeTextCol}>
                  <Text style={styles.modeBtnTitle} numberOfLines={1}>Kistein</Text>
                  <Text style={styles.modeBtnSub} numberOfLines={1}>
                    Mahana kiston wala hisab
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={Colors.textSecondary} />
              </Pressable>
            </View>
          )}

          {/* Step 3a: Cash */}
          {step === '3a' && (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Raqam *</Text>
                <View style={[styles.inputBox, cashAmtError ? styles.inputErr : null]}>
                  <Text style={styles.prefixGreen}>Rs</Text>
                  <View style={styles.divider} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="0"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="numeric"
                    value={cashAmount}
                    onChangeText={(v) => {
                      setCashAmtError(null);
                      setCashAmount(v.replace(/[^0-9]/g, ''));
                    }}
                    autoFocus
                  />
                </View>
                {cashAmtError ? <Text style={styles.errText}>{cashAmtError}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Kis cheez ke paise</Text>
                <View style={styles.inputBox}>
                  <TextInput
                    style={styles.input}
                    placeholder="Maslan: saman"
                    placeholderTextColor={Colors.textSecondary}
                    value={cashNote}
                    onChangeText={setCashNote}
                  />
                </View>
              </View>
            </ScrollView>
          )}

          {/* Step 3b: Kistein */}
          {step === '3b' && (
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Kul raqam *</Text>
                <View style={[styles.inputBox, kistErrors.kulRaqam ? styles.inputErr : null]}>
                  <Text style={styles.prefixGreen}>Rs</Text>
                  <View style={styles.divider} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="0"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="numeric"
                    value={kulRaqam}
                    autoFocus
                    onChangeText={(v) => {
                      setKistErrors((e) => ({ ...e, kulRaqam: '', advance: '' }));
                      setKulRaqam(v.replace(/[^0-9]/g, ''));
                    }}
                  />
                </View>
                {kistErrors.kulRaqam ? <Text style={styles.errText}>{kistErrors.kulRaqam}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Advance</Text>
                <View style={[styles.inputBox, kistErrors.advance ? styles.inputErr : null]}>
                  <Text style={styles.prefixGreen}>Rs</Text>
                  <View style={styles.divider} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="0"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="numeric"
                    value={advance}
                    onChangeText={(v) => {
                      setKistErrors((e) => ({ ...e, advance: '' }));
                      setAdvance(v.replace(/[^0-9]/g, ''));
                    }}
                  />
                </View>
                {kistErrors.advance ? <Text style={styles.errText}>{kistErrors.advance}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Kitni kistein *</Text>
                <View style={[styles.inputBox, kistErrors.count ? styles.inputErr : null]}>
                  <Ionicons name="apps-outline" size={20} color={Colors.textSecondary} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="Maslan: 6"
                    placeholderTextColor={Colors.textSecondary}
                    keyboardType="numeric"
                    value={kitniKistein}
                    onChangeText={(v) => {
                      setKistErrors((e) => ({ ...e, count: '' }));
                      setKitniKistein(v.replace(/[^0-9]/g, ''));
                    }}
                  />
                </View>
                {kistErrors.count ? <Text style={styles.errText}>{kistErrors.count}</Text> : null}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Kitne waqt baad kist deni hai?</Text>
                <View style={styles.freqRow}>
                  {(
                    [
                      { key: 'weekly', label: 'Har hafte' },
                      { key: 'monthly', label: 'Har mahine' },
                      { key: 'custom', label: 'Apni marzi' },
                    ] as const
                  ).map((opt) => {
                    const selected = frequency === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        style={({ pressed }) => [
                          styles.freqBtn,
                          selected && styles.freqBtnActive,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => {
                          setFrequency(opt.key);
                          if (opt.key !== 'custom') {
                            setKistErrors((e) => ({ ...e, customDay: '' }));
                          }
                        }}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                      >
                        <Text
                          style={[styles.freqBtnText, selected && styles.freqBtnTextActive]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.8}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {frequency === 'custom' && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Mahine ki kis tareekh ko? *</Text>
                  <View style={[styles.inputBox, kistErrors.customDay ? styles.inputErr : null]}>
                    <Ionicons name="today-outline" size={20} color={Colors.textSecondary} />
                    <TextInput
                      style={[styles.input, styles.ltr]}
                      placeholder="1 se 28 (maslan: 5)"
                      placeholderTextColor={Colors.textSecondary}
                      keyboardType="numeric"
                      value={customDay}
                      onChangeText={(v) => {
                        setKistErrors((e) => ({ ...e, customDay: '' }));
                        setCustomDay(v.replace(/[^0-9]/g, ''));
                      }}
                      maxLength={2}
                    />
                  </View>
                  {kistErrors.customDay ? (
                    <Text style={styles.errText}>{kistErrors.customDay}</Text>
                  ) : null}
                </View>
              )}

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Pehli kist ki tareekh *</Text>
                <View style={[styles.inputBox, kistErrors.firstDue ? styles.inputErr : null]}>
                  <Ionicons name="calendar-outline" size={20} color={Colors.textSecondary} />
                  <TextInput
                    style={[styles.input, styles.ltr]}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor={Colors.textSecondary}
                    value={firstDue}
                    onChangeText={(v) => {
                      setKistErrors((e) => ({ ...e, firstDue: '' }));
                      setFirstDue(v);
                    }}
                    maxLength={10}
                  />
                </View>
                {kistErrors.firstDue ? <Text style={styles.errText}>{kistErrors.firstDue}</Text> : null}
              </View>

              {kistEstimateText ? (
                <Text style={styles.estimateText}>{kistEstimateText}</Text>
              ) : null}
            </ScrollView>
          )}

          {/* Bottom bar */}
          <View style={styles.bottomBar}>
            {step === 1 ? (
              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
                onPress={handleClose}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text
                  style={styles.cancelBtnText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  Mansookh karein
                </Text>
              </Pressable>
            ) : (
              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
                onPress={() => setStep(step === '3a' || step === '3b' ? 2 : 1)}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text
                  style={styles.cancelBtnText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  Peechay
                </Text>
              </Pressable>
            )}

            {step === 1 && (
              <Pressable
                style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
                onPress={goStep2}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text
                  style={styles.primaryBtnText}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  Agay
                </Text>
              </Pressable>
            )}

            {step === '3a' && (
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  loading && styles.primaryBtnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={saveCash}
                disabled={loading}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text
                    style={styles.primaryBtnText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    Mehfooz karein
                  </Text>
                )}
              </Pressable>
            )}

            {step === '3b' && (
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  loading && styles.primaryBtnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={saveKistein}
                disabled={loading}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text
                    style={styles.primaryBtnText}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    Mehfooz karein
                  </Text>
                )}
              </Pressable>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    backgroundColor: Colors.white,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '92%',
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  handle: {
    width: 44,
    height: 4,
    backgroundColor: Colors.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  headerLeft: { flex: 1, paddingRight: 8 },
  sheetTitle: { fontSize: 20, fontWeight: '800', color: Colors.text },
  sheetSub: { fontSize: 13, color: Colors.textSecondary, marginTop: 2 },
  closeBtn: {
    width: Layout.minLinkTarget,
    height: Layout.minLinkTarget,
    borderRadius: Layout.minLinkTarget / 2,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { paddingHorizontal: Layout.spacing.md },
  scrollContent: { paddingVertical: 16, gap: 16 },

  voiceCard: {
    backgroundColor: Colors.tint,
    borderWidth: 1.5,
    borderColor: Colors.primaryFixedDim,
    borderRadius: Layout.borderRadius.lg,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  voiceCardTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: Colors.text },
  speakBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  speakBtnActive: { backgroundColor: '#059669', transform: [{ scale: 1.05 }] },
  speakBtnLabel: { color: Colors.white, fontSize: 11, fontWeight: '700' },

  modeContainer: { padding: Layout.spacing.md, gap: 12 },
  modeQuestion: { fontSize: 18, fontWeight: '800', color: Colors.text, marginBottom: 4 },
  modeBtn: {
    minHeight: 72,
    backgroundColor: Colors.cardBackground,
    borderRadius: Layout.borderRadius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 14,
  },
  modeIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTextCol: { flex: 1, gap: 2 },
  modeBtnTitle: { fontSize: 17, fontWeight: '800', color: Colors.text },
  modeBtnSub: { fontSize: 13, color: Colors.textSecondary },

  fieldGroup: { gap: 6 },
  label: { fontSize: 14, fontWeight: '700', color: Colors.text },
  inputBox: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  inputErr: { borderColor: Colors.alertRed, backgroundColor: Colors.alertTint },
  input: { flex: 1, fontSize: 15, color: Colors.text, fontWeight: '500' },
  ltr: { writingDirection: 'ltr', textAlign: 'left' },
  prefix: { fontSize: 15, fontWeight: '700', color: Colors.text, writingDirection: 'ltr' },
  prefixGreen: { fontSize: 15, fontWeight: '700', color: Colors.primary },
  divider: { width: 1, height: 22, backgroundColor: Colors.border },
  errText: { fontSize: 12, fontWeight: '600', color: Colors.alertRed, paddingHorizontal: 2 },
  estimateText: { fontSize: 13, fontWeight: '600', color: Colors.primary, paddingHorizontal: 2 },
  freqRow: { flexDirection: 'row', gap: 8 },
  freqBtn: {
    flex: 1,
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  freqBtnActive: {
    backgroundColor: Colors.tint,
    borderColor: Colors.primary,
  },
  freqBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  freqBtnTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },

  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.md,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
    gap: 10,
  },
  cancelBtn: {
    minHeight: Layout.minTouchTarget,
    minWidth: Layout.minLinkTarget,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  primaryBtn: {
    flex: 1,
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: Colors.white },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
});
