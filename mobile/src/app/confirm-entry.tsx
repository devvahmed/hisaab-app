/**
 * confirm-entry.tsx (SC-05, FR-16, US-06, US-07)
 *
 * Dynamic, editable confirmation screen for voice entries:
 * - Parses the incoming transcript using the PRD Section 8 `ParsedEntry` contract.
 * - Highlights any field with confidence < 0.7 or ambiguous customer matches.
 * - Lets the shopkeeper edit intent, customer, amount, advance, installments, frequency, date, note.
 * - Nothing saves until the shopkeeper taps "Mehfooz karein".
 * - Saves real ledger entries (source: 'voice') and opens the customer detail screen.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { CustomerStorage, formatPkPhoneDisplay } from '@/services/customerStorage';
import type { Customer } from '@/services/customerStorage';
import {
  LedgerEntryStorage,
  generateId,
  getTodayIso,
} from '@/services/ledgerEntryStorage';
import { parseTranscriptLocally } from '@/services/voiceParser';
import type { ParsedEntry } from '@/services/voiceParser';
import {
  addDays,
  addMonthsClamped,
  applyPayment,
  createCreditSale,
  createPayment,
  createPlan,
  getBalance,
  LedgerError,
  paisaToRupees,
  rupeesToPaisa,
  splitInstallmentAmounts,
} from '@/ledger-engine';
import type { LedgerEntry, PlanFrequency } from '@/ledger-engine';

const DEFAULT_TRANSCRIPT =
  'Ali ko 20 hazar ka phone diya, 5 hazar advance, baqi 5 kiston mein';

type EditableIntent = 'credit_sale' | 'payment_received' | 'installment_plan';

const LOW_CONFIDENCE = 0.7;

export default function ConfirmEntryScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { transcript, parsedJson } = useLocalSearchParams<{
    transcript?: string;
    parsedJson?: string;
  }>();
  const rawTranscript =
    (Array.isArray(transcript) ? transcript[0] : transcript)?.trim() ||
    DEFAULT_TRANSCRIPT;
  const rawParsedJson = Array.isArray(parsedJson) ? parsedJson[0] : parsedJson;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [parsed, setParsed] = useState<ParsedEntry | null>(null);
  const [customerEntries, setCustomerEntries] = useState<LedgerEntry[]>([]);

  // Editable fields
  const [intent, setIntent] = useState<EditableIntent>('credit_sale');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [amountStr, setAmountStr] = useState('');
  const [advanceStr, setAdvanceStr] = useState('');
  const [countStr, setCountStr] = useState('');
  const [frequency, setFrequency] = useState<PlanFrequency>('monthly');
  const [firstDueDate, setFirstDueDate] = useState('');
  const [itemNote, setItemNote] = useState('');

  // Track which fields the user already confirmed/edited (clears low-confidence highlight)
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await CustomerStorage.getAll();
        if (!active) return;
        setCustomers(list);

        let result: ParsedEntry | null = null;
        if (rawParsedJson) {
          try {
            result = JSON.parse(rawParsedJson) as ParsedEntry;
          } catch {
            result = null;
          }
        }
        if (!result) {
          result = parseTranscriptLocally(rawTranscript, list);
        }
        setParsed(result);

        if (result.intent !== 'unknown') {
          setIntent(result.intent);
        }
        // Only auto-select when exactly 1 unambiguous match with high confidence
        if (result.matchedCustomerIds.length === 1 && result.customer_name.confidence >= LOW_CONFIDENCE) {
          setSelectedCustomerId(result.matchedCustomerIds[0]);
        } else {
          setSelectedCustomerId(null);
        }
        if (result.total_amount.value !== null) {
          setAmountStr(String(result.total_amount.value));
        }
        if (result.advance_amount.value !== null) {
          setAdvanceStr(String(result.advance_amount.value));
        }
        if (result.installment_count.value !== null) {
          setCountStr(String(result.installment_count.value));
        }
        if (result.frequency.value !== null) {
          setFrequency(result.frequency.value);
        }
        if (result.first_due_date.value !== null) {
          setFirstDueDate(result.first_due_date.value);
        }
        if (result.item_note.value !== null) {
          setItemNote(result.item_note.value);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [rawTranscript, rawParsedJson]);

  useEffect(() => {
    let active = true;
    if (!selectedCustomerId) {
      setCustomerEntries([]);
      return;
    }
    LedgerEntryStorage.getEntriesForCustomer(selectedCustomerId).then((ents) => {
      if (active) setCustomerEntries(ents);
    });
    return () => {
      active = false;
    };
  }, [selectedCustomerId]);

  const markTouched = (field: string) => {
    setError(null);
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );

  const currentBalancePaisa = useMemo(() => getBalance(customerEntries), [customerEntries]);

  const totalPaisa = useMemo(() => {
    if (!amountStr.trim()) return 0;
    try {
      return rupeesToPaisa(amountStr.trim());
    } catch {
      return 0;
    }
  }, [amountStr]);

  const advancePaisa = useMemo(() => {
    if (!advanceStr.trim()) return 0;
    try {
      return rupeesToPaisa(advanceStr.trim());
    } catch {
      return -1;
    }
  }, [advanceStr]);

  const installmentCount = useMemo(() => {
    const n = parseInt(countStr.trim(), 10);
    return Number.isSafeInteger(n) && n >= 1 ? n : 0;
  }, [countStr]);

  const splitPreview = useMemo(() => {
    if (
      intent !== 'installment_plan' ||
      totalPaisa <= 0 ||
      advancePaisa < 0 ||
      advancePaisa > totalPaisa ||
      installmentCount < 1
    ) {
      return null;
    }
    try {
      const amounts = splitInstallmentAmounts(totalPaisa, advancePaisa, installmentCount);
      const base = amounts[0];
      const last = amounts[amounts.length - 1];
      return { base, last, count: amounts.length, same: base === last };
    } catch {
      return null;
    }
  }, [intent, totalPaisa, advancePaisa, installmentCount]);

  const projectedBalancePaisa = useMemo(() => {
    if (totalPaisa <= 0) return currentBalancePaisa;
    if (intent === 'credit_sale') return currentBalancePaisa + totalPaisa;
    if (intent === 'payment_received') return currentBalancePaisa - totalPaisa;
    const validAdv = advancePaisa > 0 ? advancePaisa : 0;
    return currentBalancePaisa + totalPaisa - validAdv;
  }, [intent, currentBalancePaisa, totalPaisa, advancePaisa]);

  // Low-confidence / missing highlights (PRD US-07)
  const customerNeedsConfirm =
    !selectedCustomerId ||
    (!touched.customer &&
      Boolean(
        parsed &&
          (parsed.customer_name.confidence < LOW_CONFIDENCE ||
            parsed.matchedCustomerIds.length >= 2),
      ));
  const amountNeedsConfirm =
    totalPaisa <= 0 ||
    (!touched.amount && Boolean(parsed && parsed.total_amount.confidence < LOW_CONFIDENCE));
  const countNeedsConfirm =
    intent === 'installment_plan' &&
    (installmentCount < 1 ||
      (!touched.count &&
        Boolean(parsed && parsed.installment_count.confidence < LOW_CONFIDENCE)));
  const dateNeedsConfirm =
    intent === 'installment_plan' &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(firstDueDate.trim()) ||
      (!touched.date &&
        Boolean(parsed && parsed.first_due_date.confidence < LOW_CONFIDENCE)));
  const intentNeedsConfirm = !touched.intent && parsed?.intent === 'unknown';

  const plainSentence = useMemo(() => {
    const who = selectedCustomer?.name ?? parsed?.customer_name.value ?? 'Grahak';
    const amtText = totalPaisa > 0 ? paisaToRupees(totalPaisa) : 'Rs ?';
    if (intent === 'payment_received') {
      return `${who} se ${amtText} wasooli. Theek hai?`;
    }
    if (intent === 'installment_plan') {
      const kistText = installmentCount > 0 ? `${installmentCount} kiston mein` : 'kiston mein';
      return `${who} ko ${amtText} udhaar, ${kistText}. Theek hai?`;
    }
    return `${who} ko ${amtText} udhaar. Theek hai?`;
  }, [selectedCustomer, parsed, totalPaisa, intent, installmentCount]);

  const sortedPickerCustomers = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const matchedSet = new Set(parsed?.matchedCustomerIds ?? []);
    const filtered = customers.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        formatPkPhoneDisplay(c.phone).toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    });
    return [...filtered].sort((a, b) => {
      const aMatch = matchedSet.has(a.id) ? 0 : 1;
      const bMatch = matchedSet.has(b.id) ? 0 : 1;
      return aMatch - bMatch;
    });
  }, [customers, pickerQuery, parsed]);

  const handleConfirmSave = async () => {
    if (saving) return;
    setError(null);

    if (!selectedCustomer) {
      setError('Pehle grahak ka intikhab karein');
      return;
    }
    if (totalPaisa <= 0) {
      setError('Sahih raqam likhein');
      return;
    }

    const today = getTodayIso();
    const noteText = itemNote.trim();

    setSaving(true);
    try {
      if (intent === 'credit_sale') {
        const entry = createCreditSale({
          id: generateId('sale'),
          customerId: selectedCustomer.id,
          amountPaisa: totalPaisa,
          note: noteText || 'Udhaar',
          source: 'voice',
          createdAt: today,
        });
        await LedgerEntryStorage.addEntry(entry);
      } else if (intent === 'payment_received') {
        const entry = createPayment({
          id: generateId('pay'),
          customerId: selectedCustomer.id,
          amountPaisa: totalPaisa,
          note: noteText || 'Wasooli',
          source: 'voice',
          createdAt: today,
          currentEntries: customerEntries,
        });
        await LedgerEntryStorage.addEntry(entry);

        if (selectedCustomer.mode === 'kistein') {
          const rec = await LedgerEntryStorage.getPlanForCustomer(selectedCustomer.id);
          if (rec) {
            const alloc = applyPayment(rec.installments, totalPaisa, {
              entryId: entry.id,
              today,
            });
            await LedgerEntryStorage.updateInstallments(
              selectedCustomer.id,
              [...alloc.installments],
            );
          }
        }
      } else {
        if (selectedCustomer.mode === 'kistein') {
          setError(
            'Is grahak ka plan pehle se chal raha hai — Udhaar ya Wasooli chunein',
          );
          return;
        }
        if (advancePaisa < 0) {
          setError('Sahih advance likhein');
          return;
        }
        if (advancePaisa > totalPaisa) {
          setError('Advance kul raqam se zyada nahi ho sakta');
          return;
        }
        if (installmentCount < 1) {
          setError('Kitni kistein hain likhein');
          return;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(firstDueDate.trim())) {
          setError('Pehli kist ki tareekh chunein (YYYY-MM-DD)');
          return;
        }

        const planId = generateId('plan');
        const result = createPlan({
          id: planId,
          customerId: selectedCustomer.id,
          totalPaisa,
          advancePaisa,
          count: installmentCount,
          frequency,
          firstDueDate: firstDueDate.trim(),
          createdAt: today,
          note: noteText || 'Kistein',
          source: 'voice',
        });

        await CustomerStorage.attachPlan(selectedCustomer.id, result.plan);
        await LedgerEntryStorage.savePlan(
          selectedCustomer.id,
          result.plan,
          [...result.installments],
        );
        const toSave = result.advancePaymentEntry
          ? [result.creditSaleEntry, result.advancePaymentEntry]
          : [result.creditSaleEntry];
        await LedgerEntryStorage.appendEntries(selectedCustomer.id, toSave);
      }

      router.replace({
        pathname: '/customer-detail',
        params: { id: selectedCustomer.id },
      } as never);
    } catch (e: unknown) {
      if (e instanceof LedgerError && e.code === 'AMOUNT_EXCEEDS_BALANCE') {
        setError('Raqam baqaya se zyada hai');
      } else if (e instanceof LedgerError && e.code === 'INVALID_DATE') {
        setError('Sahih tareekh likhein (YYYY-MM-DD)');
      } else {
        setError(e instanceof Error ? e.message : 'Dobara koshish karein');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.loadingText}>{t.confirmUnderstanding}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const ambiguousCount = parsed?.matchedCustomerIds.length ?? 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Top Header */}
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.commonBack}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </Pressable>

        <View style={styles.stepBadge}>
          <View style={styles.pulseDot} />
          <Text style={styles.stepBadgeText}>{t.confirmBadgeText}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.commonClose}
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          onPress={() => router.replace('/(tabs)')}
        >
          <Ionicons name="close" size={22} color={Colors.textSecondary} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Spoken transcript pill */}
        <View style={styles.transcriptPill}>
          <Ionicons name="mic-outline" size={16} color={Colors.primary} />
          <Text style={styles.transcriptText} numberOfLines={2}>
            “{rawTranscript}”
          </Text>
        </View>

        {/* Plain-sentence confirmation preview (PRD §13) */}
        <View style={styles.summaryCard}>
          <Text style={styles.summarySentence}>{plainSentence}</Text>
          <Text style={styles.summaryHint}>{t.confirmEditHint}</Text>
        </View>

        {/* Intent selector */}
        <View style={[styles.fieldCard, intentNeedsConfirm && styles.needsConfirmCard]}>
          <View style={styles.fieldHeaderRow}>
            <Text style={styles.fieldLabel}>{t.confirmIntentQuestion}</Text>
            {intentNeedsConfirm && <Text style={styles.warnBadge}>{t.confirmNeedConfirm}</Text>}
          </View>
          <View style={styles.chipRow}>
            {[
              { key: 'credit_sale' as const, label: t.detailTypeUdhaar },
              { key: 'payment_received' as const, label: t.detailTypeWasooli },
              { key: 'installment_plan' as const, label: t.custModeKistein },
            ].map((opt) => {
              const selected = intent === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  style={[styles.intentChip, selected && styles.intentChipActive]}
                  onPress={() => {
                    setIntent(opt.key);
                    markTouched('intent');
                  }}
                  accessibilityRole="button"
                >
                  <Text
                    style={[styles.intentChipText, selected && styles.intentChipTextActive]}
                    numberOfLines={1}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Customer selector (highlights if missing or ambiguous 2+ matches) */}
        <View style={[styles.fieldCard, customerNeedsConfirm && styles.needsConfirmCard]}>
          <View style={styles.fieldHeaderRow}>
            <Text style={styles.fieldLabel}>{t.confirmCustomerReq}</Text>
            {customerNeedsConfirm && (
              <Text style={styles.warnBadge}>
                {ambiguousCount >= 2 ? t.confirmMatchesFound(ambiguousCount) : t.confirmNeedConfirm}
              </Text>
            )}
          </View>
          <Pressable
            style={({ pressed }) => [styles.selectorBtn, pressed && styles.pressed]}
            onPress={() => {
              setPickerQuery('');
              setPickerOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={t.confirmSelectCustomer}
          >
            <View style={styles.selectorLeft}>
              <Ionicons
                name="person-outline"
                size={20}
                color={selectedCustomer ? Colors.primary : Colors.textSecondary}
              />
              <View style={styles.selectorTextCol}>
                <Text
                  style={[
                    styles.selectorTitle,
                    !selectedCustomer && styles.selectorPlaceholder,
                  ]}
                  numberOfLines={1}
                >
                  {selectedCustomer ? selectedCustomer.name : t.confirmSelectCustomer}
                </Text>
                {selectedCustomer ? (
                  <Text style={styles.selectorSub} numberOfLines={1}>
                    {formatPkPhoneDisplay(selectedCustomer.phone)} • {t.detailBaqaya}{' '}
                    {paisaToRupees(currentBalancePaisa)}
                  </Text>
                ) : parsed?.customer_name.value ? (
                  <Text style={styles.selectorSub} numberOfLines={1}>
                    {t.confirmHeardLabel(parsed.customer_name.value)}
                  </Text>
                ) : null}
              </View>
            </View>
            <Ionicons name="chevron-down" size={20} color={Colors.textSecondary} />
          </Pressable>
        </View>

        {/* Total / Amount */}
        <View style={[styles.fieldCard, amountNeedsConfirm && styles.needsConfirmCard]}>
          <View style={styles.fieldHeaderRow}>
            <Text style={styles.fieldLabel}>
              {intent === 'installment_plan' ? t.addCustTotalReq : t.commonAmountReq}
            </Text>
            {amountNeedsConfirm && <Text style={styles.warnBadge}>{t.confirmNeedConfirm}</Text>}
          </View>
          <View style={styles.inputBox}>
            <Text style={styles.prefixGreen}>Rs</Text>
            <View style={styles.inlineDivider} />
            <TextInput
              style={[styles.input, styles.ltr, styles.amountInput]}
              placeholder="0"
              placeholderTextColor={Colors.textSecondary}
              keyboardType="decimal-pad"
              value={amountStr}
              onChangeText={(v) => {
                setAmountStr(v.replace(/[^0-9.]/g, ''));
                markTouched('amount');
              }}
            />
          </View>
        </View>

        {/* Installment plan fields */}
        {intent === 'installment_plan' && (
          <>
            <View style={styles.fieldCard}>
              <Text style={styles.fieldLabel}>{t.addCustAdvanceOpt}</Text>
              <View style={styles.inputBox}>
                <Text style={styles.prefixGreen}>Rs</Text>
                <View style={styles.inlineDivider} />
                <TextInput
                  style={[styles.input, styles.ltr]}
                  placeholder="0"
                  placeholderTextColor={Colors.textSecondary}
                  keyboardType="decimal-pad"
                  value={advanceStr}
                  onChangeText={(v) => {
                    setAdvanceStr(v.replace(/[^0-9.]/g, ''));
                    markTouched('advance');
                  }}
                />
              </View>
            </View>

            <View style={[styles.fieldCard, countNeedsConfirm && styles.needsConfirmCard]}>
              <View style={styles.fieldHeaderRow}>
                <Text style={styles.fieldLabel}>{t.addCustCountReq}</Text>
                {countNeedsConfirm && <Text style={styles.warnBadge}>{t.confirmNeedConfirm}</Text>}
              </View>
              <View style={styles.inputBox}>
                <Ionicons name="layers-outline" size={18} color={Colors.textSecondary} />
                <TextInput
                  style={[styles.input, styles.ltr]}
                  placeholder="5"
                  placeholderTextColor={Colors.textSecondary}
                  keyboardType="number-pad"
                  value={countStr}
                  onChangeText={(v) => {
                    setCountStr(v.replace(/[^0-9]/g, ''));
                    markTouched('count');
                  }}
                />
              </View>
              <View style={styles.chipRow}>
                {[
                  { key: 'weekly' as const, label: t.addCustFreqWeekly },
                  { key: 'monthly' as const, label: t.addCustFreqMonthly },
                ].map((opt) => {
                  const selected = frequency === opt.key;
                  return (
                    <Pressable
                      key={opt.key}
                      style={[styles.intentChip, selected && styles.intentChipActive]}
                      onPress={() => {
                        setFrequency(opt.key);
                        markTouched('frequency');
                      }}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[styles.intentChipText, selected && styles.intentChipTextActive]}
                        numberOfLines={1}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {splitPreview ? (
                <Text style={styles.splitHint}>
                  {splitPreview.same
                    ? `${splitPreview.count} × ${paisaToRupees(splitPreview.base)}`
                    : `${splitPreview.count - 1} × ${paisaToRupees(splitPreview.base)} + ${t.addCustLastKistLabel} ${paisaToRupees(splitPreview.last)}`}
                </Text>
              ) : null}
            </View>

            <View style={[styles.fieldCard, dateNeedsConfirm && styles.needsConfirmCard]}>
              <View style={styles.fieldHeaderRow}>
                <Text style={styles.fieldLabel}>{t.addCustFirstDueReq}</Text>
                {dateNeedsConfirm && <Text style={styles.warnBadge}>{t.confirmNeedConfirm}</Text>}
              </View>
              <View style={styles.chipRow}>
                {[
                  { label: t.detailReschedPreset7d, value: addDays(getTodayIso(), 7) },
                  { label: t.detailReschedPreset1m, value: addMonthsClamped(getTodayIso(), 1) },
                ].map((preset) => (
                  <Pressable
                    key={preset.label}
                    style={styles.presetChip}
                    onPress={() => {
                      setFirstDueDate(preset.value);
                      markTouched('date');
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={styles.presetChipText}>{preset.label}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.inputBox}>
                <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
                <TextInput
                  style={[styles.input, styles.ltr]}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={Colors.textSecondary}
                  value={firstDueDate}
                  onChangeText={(v) => {
                    setFirstDueDate(v.replace(/[^0-9-]/g, '').slice(0, 10));
                    markTouched('date');
                  }}
                />
              </View>
            </View>
          </>
        )}

        {/* Item / Note */}
        <View style={styles.fieldCard}>
          <Text style={styles.fieldLabel}>{t.addCustForWhatOpt}</Text>
          <View style={styles.inputBox}>
            <Ionicons name="document-text-outline" size={18} color={Colors.textSecondary} />
            <TextInput
              style={styles.input}
              placeholder={t.addCustForWhatPlaceholder}
              placeholderTextColor={Colors.textSecondary}
              value={itemNote}
              onChangeText={(v) => {
                setItemNote(v);
                markTouched('note');
              }}
            />
          </View>
        </View>

        {/* Live updated balance preview */}
        {selectedCustomer ? (
          <View style={styles.balancePreviewPill}>
            <View style={styles.walletCircle}>
              <Ionicons name="wallet-outline" size={18} color={Colors.primary} />
            </View>
            <View style={styles.previewInfo}>
              <Text style={styles.previewLabel}>{t.confirmNewBalanceAfter}</Text>
              <Text style={styles.previewValue}>
                {paisaToRupees(currentBalancePaisa)} →{' '}
                <Text style={styles.previewAmount}>
                  {paisaToRupees(Math.max(0, projectedBalancePaisa))}
                </Text>
              </Text>
            </View>
          </View>
        ) : null}

        {error ? <Text style={styles.errText}>{error}</Text> : null}

        {/* Actions */}
        <View style={styles.actionsCol}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.confirmSaveBtn}
            style={({ pressed }) => [
              styles.confirmBtn,
              saving && styles.disabledBtn,
              pressed && styles.pressed,
            ]}
            onPress={handleConfirmSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={22} color={Colors.white} />
                <Text style={styles.confirmBtnText}>{t.confirmSaveBtn}</Text>
              </>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.confirmSpeakAgainBtn}
            style={({ pressed }) => [styles.recordAgainBtn, pressed && styles.pressed]}
            onPress={() => router.replace('/voice-recording')}
            disabled={saving}
          >
            <Ionicons name="mic" size={18} color={Colors.primary} />
            <Text style={styles.recordAgainText}>{t.confirmSpeakAgainBtn}</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Customer Picker Modal */}
      <Modal
        visible={pickerOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.pickerSheet}>
            <View style={styles.handle} />
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>{t.confirmSelectCustomer}</Text>
              <Pressable
                style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
                onPress={() => setPickerOpen(false)}
                accessibilityRole="button"
              >
                <Ionicons name="close" size={20} color={Colors.textSecondary} />
              </Pressable>
            </View>

            <View style={styles.pickerSearchWrap}>
              <View style={styles.inputBox}>
                <Ionicons name="search" size={18} color={Colors.textSecondary} />
                <TextInput
                  style={styles.input}
                  placeholder={t.custSearchPlaceholder}
                  placeholderTextColor={Colors.textSecondary}
                  value={pickerQuery}
                  onChangeText={setPickerQuery}
                />
              </View>
            </View>

            <ScrollView contentContainerStyle={styles.pickerList}>
              {sortedPickerCustomers.length === 0 ? (
                <Text style={styles.emptyPickerText}>{t.custNoneFound}</Text>
              ) : (
                sortedPickerCustomers.map((c) => {
                  const isSuggested = parsed?.matchedCustomerIds.includes(c.id);
                  const isActive = c.id === selectedCustomerId;
                  return (
                    <Pressable
                      key={c.id}
                      style={[
                        styles.pickerRow,
                        isActive && styles.pickerRowActive,
                        !isActive && isSuggested && styles.pickerRowSuggested,
                      ]}
                      onPress={() => {
                        setSelectedCustomerId(c.id);
                        markTouched('customer');
                        setPickerOpen(false);
                      }}
                      accessibilityRole="button"
                    >
                      <View style={styles.selectorTextCol}>
                        <Text style={styles.selectorTitle} numberOfLines={1}>
                          {c.name}
                        </Text>
                        <Text style={styles.selectorSub} numberOfLines={1}>
                          {formatPkPhoneDisplay(c.phone)}
                          {isSuggested ? ` • ${t.confirmFromVoice}` : ''}
                        </Text>
                      </View>
                      {isActive ? (
                        <Ionicons name="checkmark-circle" size={22} color={Colors.primary} />
                      ) : null}
                    </Pressable>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.white },
  centerLoader: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 16, fontWeight: '700', color: Colors.textSecondary },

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
    width: Layout.minLinkTarget,
    height: Layout.minLinkTarget,
    borderRadius: Layout.minLinkTarget / 2,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.88, transform: [{ scale: 0.98 }] },
  stepBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.secondaryContainer,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Layout.borderRadius.full,
  },
  pulseDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.primary },
  stepBadgeText: { fontSize: 12, fontWeight: '700', color: Colors.primary },

  scroll: { flex: 1 },
  scrollContent: { padding: Layout.spacing.md, gap: 12, paddingBottom: 32 },

  transcriptPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  transcriptText: { flex: 1, fontSize: 13, fontWeight: '600', color: Colors.text, lineHeight: 18 },

  summaryCard: {
    backgroundColor: Colors.secondaryContainer,
    borderRadius: 18,
    padding: 16,
    gap: 4,
  },
  summarySentence: { fontSize: 17, fontWeight: '800', color: Colors.primary, lineHeight: 24 },
  summaryHint: { fontSize: 12, fontWeight: '500', color: Colors.textSecondary },

  fieldCard: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    gap: 8,
  },
  needsConfirmCard: {
    borderColor: '#D97706',
    backgroundColor: '#FFFBEB',
  },
  fieldHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: Colors.text },
  warnBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Layout.borderRadius.full,
    overflow: 'hidden',
  },

  chipRow: { flexDirection: 'row', gap: 8 },
  intentChip: {
    flex: 1,
    minHeight: Layout.minTouchTarget,
    borderRadius: Layout.borderRadius.full,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  intentChipActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryFixed },
  intentChipText: { fontSize: 14, fontWeight: '700', color: Colors.textSecondary },
  intentChipTextActive: { color: Colors.primary },

  presetChip: {
    minHeight: Layout.minLinkTarget,
    paddingHorizontal: 14,
    borderRadius: Layout.borderRadius.full,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipText: { fontSize: 13, fontWeight: '700', color: Colors.primary },

  selectorBtn: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.white,
    borderRadius: Layout.borderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  selectorLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  selectorTextCol: { flex: 1, minWidth: 0, gap: 1 },
  selectorTitle: { fontSize: 15, fontWeight: '700', color: Colors.text },
  selectorPlaceholder: { color: Colors.textSecondary, fontWeight: '500' },
  selectorSub: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500' },

  inputBox: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.white,
    borderRadius: Layout.borderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  input: { flex: 1, fontSize: 15, color: Colors.text, fontWeight: '600' },
  amountInput: { fontSize: 20, fontWeight: '800', color: Colors.primary },
  ltr: { writingDirection: 'ltr', textAlign: 'left' },
  prefixGreen: { fontSize: 15, fontWeight: '700', color: Colors.primary },
  inlineDivider: { width: 1, height: 22, backgroundColor: Colors.border },
  splitHint: { fontSize: 13, fontWeight: '700', color: Colors.primary, marginTop: 2 },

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
  previewInfo: { flex: 1, gap: 2 },
  previewLabel: { fontSize: 11, color: Colors.textSecondary, fontWeight: '600' },
  previewValue: { fontSize: 14, fontWeight: '700', color: Colors.text },
  previewAmount: { color: Colors.primary, fontWeight: '800' },

  errText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.alertRed,
    textAlign: 'center',
    paddingHorizontal: 8,
  },

  actionsCol: { gap: 10, paddingTop: 4 },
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
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  disabledBtn: { opacity: 0.6 },
  confirmBtnText: { fontSize: 16, fontWeight: '700', color: Colors.white },
  recordAgainBtn: {
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  recordAgainText: { fontSize: 14, fontWeight: '700', color: Colors.primary },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  pickerSheet: {
    backgroundColor: Colors.white,
    width: '100%',
    maxWidth: 430,
    maxHeight: '75%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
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
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Layout.spacing.md,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  pickerTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  pickerSearchWrap: { paddingHorizontal: Layout.spacing.md, paddingVertical: 10 },
  pickerList: { paddingHorizontal: Layout.spacing.md, paddingBottom: 16, gap: 8 },
  pickerRow: {
    minHeight: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.cardBackground,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pickerRowActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryFixed },
  pickerRowSuggested: { borderColor: '#D97706', backgroundColor: '#FFFBEB' },
  emptyPickerText: {
    textAlign: 'center',
    fontSize: 14,
    color: Colors.textSecondary,
    paddingVertical: 20,
  },
});
