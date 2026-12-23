/**
 * customer-detail.tsx
 *
 * Dynamic customer ledger detail screen (?id=...).
 * One customer = one ledger:
 * - Top card: name, LTR phone, WhatsApp Yaad Dehani button (48dp+)
 * - "Baqaya": computed from entries via getBalance()
 * - After wasooli: "Raseed bhejein" button -> WhatsApp with name, raqam, date, remaining baqaya
 * - Kistein customers only: "Kiston ka schedule" above entries (cash shows none)
 * - Entries list: udhaar / wasooli, date, amount
 * - Bottom buttons (one line, 56px): "Udhaar likhein" and "Wasooli likhein"
 */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Linking,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import type { TranslationDictionary } from '@/i18n/translations';
import { showAlert } from '@/utils/platformAlert';
import { CustomerStorage, Customer, formatPkPhoneDisplay } from '@/services/customerStorage';
import {
  LedgerEntryStorage,
  generateId,
  getTodayIso,
} from '@/services/ledgerEntryStorage';
import {
  addDays,
  addMonthsClamped,
  applyPayment,
  createCreditSale,
  createPayment,
  editEntry,
  getBalance,
  getInstallmentStatus,
  LedgerError,
  paisaToRupees,
  rescheduleInstallment,
  reverseEntry,
  rupeesToPaisa,
} from '@/ledger-engine';
import type { AuditRecord, Installment, LedgerEntry } from '@/ledger-engine';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  const monthIdx = parseInt(m, 10) - 1;
  return `${d} ${MONTHS[monthIdx] ?? m} ${y}`;
}

function instStatusLabel(status: string, t: TranslationDictionary): string {
  switch (status) {
    case 'paid':
      return t.detailStatusPaid;
    case 'overdue':
      return t.detailStatusLate;
    case 'due':
      return t.detailStatusToday;
    case 'partly_paid':
      return t.detailStatusPartly;
    default:
      return t.detailStatusUpcoming;
  }
}

function instStatusColor(status: string): string {
  switch (status) {
    case 'paid':
      return Colors.primary;
    case 'overdue':
      return Colors.alertRed;
    case 'due':
    case 'partly_paid':
      return '#D97706';
    default:
      return Colors.textSecondary;
  }
}

function toWaNumber(canonicalPhone: string): string {
  return canonicalPhone.replace(/[^0-9]/g, '');
}

/** Exact rupee string for prefilling numeric TextInput without floating point drift. */
function paisaToInputString(paisa: number): string {
  const whole = Math.floor(paisa / 100);
  const frac = paisa % 100;
  return frac === 0 ? String(whole) : `${whole}.${String(frac).padStart(2, '0')}`;
}

/** Rebuilds kistein installment allocations from all active (non-reversed, non-plan) payment entries. */
function recomputeKisteinInstallments(
  baseInstallments: readonly Installment[],
  allEntries: readonly LedgerEntry[],
  today: string,
): Installment[] {
  const reversedIds = new Set<string>();
  for (const e of allEntries) {
    if (e.type === 'reversal' && e.reversesEntryId !== null) {
      reversedIds.add(e.reversesEntryId);
    }
  }

  let current: Installment[] = baseInstallments.map((inst) => ({
    ...inst,
    paidPaisa: 0,
    status: getInstallmentStatus({ dueDate: inst.dueDate, amountPaisa: inst.amountPaisa, paidPaisa: 0 }, today),
  }));

  for (const e of allEntries) {
    if (e.type === 'payment' && e.planId === null && !reversedIds.has(e.id)) {
      const res = applyPayment(current, e.amountPaisa, { entryId: e.id, today });
      current = [...res.installments];
    }
  }

  return current;
}

function getEntryKindLabel(entry: LedgerEntry, t: TranslationDictionary): string {
  if (entry.type === 'reversal') return t.detailTypeReversal;
  if (entry.type === 'credit_sale') return t.detailTypeUdhaar;
  if (entry.type === 'payment') return t.detailTypeWasooli;
  return t.detailTypeAdjustment;
}

interface EntryActionModalProps {
  visible: boolean;
  entry: LedgerEntry | null;
  onClose: () => void;
  onEdit: (entry: LedgerEntry, newAmountPaisa: number, newNote: string) => Promise<void>;
  onReverse: (entry: LedgerEntry, reason: string) => Promise<void>;
}

/** Bottom sheet to edit (reversal + replacement) or reverse an immutable ledger entry (FR-08). */
function EntryActionModal({ visible, entry, onClose, onEdit, onReverse }: EntryActionModalProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'edit' | 'reverse'>('edit');
  const [amt, setAmt] = useState('');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (visible && entry) {
      setTab('edit');
      setAmt(paisaToInputString(entry.amountPaisa));
      setNote(entry.note ?? '');
      setReason('');
      setErr(null);
      setLoading(false);
    }
  }, [visible, entry]);

  const handleClose = () => {
    if (loading) return;
    setErr(null);
    onClose();
  };

  const handleSubmit = async () => {
    if (!entry || loading) return;
    setErr(null);

    if (tab === 'edit') {
      let paisa = 0;
      try {
        paisa = amt ? rupeesToPaisa(amt) : 0;
      } catch {
        setErr(t.commonInvalidAmount);
        return;
      }
      if (paisa <= 0) {
        setErr(t.commonEnterAmount);
        return;
      }
      const trimmedNote = note.trim();
      if (paisa === entry.amountPaisa && trimmedNote === (entry.note ?? '').trim()) {
        setErr(t.detailNoChangesErr);
        return;
      }

      setLoading(true);
      try {
        await onEdit(entry, paisa, trimmedNote);
        onClose();
      } catch (e: unknown) {
        if (e instanceof LedgerError && e.code === 'AMOUNT_EXCEEDS_BALANCE') {
          setErr(t.detailExceedsBalance);
        } else {
          setErr(e instanceof Error ? e.message : t.commonTryAgain);
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      await onReverse(entry, reason.trim());
      onClose();
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : t.commonTryAgain);
    } finally {
      setLoading(false);
    }
  };

  if (!entry) return null;

  const kindLabel = getEntryKindLabel(entry, t);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.miniSheet}>
          <View style={styles.handle} />
          <View style={styles.miniHeader}>
            <Text style={styles.miniTitle}>{t.detailEditEntryTitle}</Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel={t.commonClose}
            >
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.miniBody}>
            {/* Original entry summary */}
            <View style={styles.actionSummaryPill}>
              <Text style={styles.actionSummaryText} numberOfLines={1}>
                {kindLabel} • {paisaToRupees(entry.amountPaisa)} • {fmtDate(entry.createdAt)}
              </Text>
            </View>

            {/* Clear 2-tab switch: Badlein vs Khatam karein */}
            <View style={styles.modeSwitchRow}>
              <Pressable
                style={[styles.modeTab, tab === 'edit' && styles.modeTabActive]}
                onPress={() => {
                  setTab('edit');
                  setErr(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={t.detailEditTab}
              >
                <Ionicons
                  name="create-outline"
                  size={18}
                  color={tab === 'edit' ? Colors.primary : Colors.textSecondary}
                />
                <Text
                  style={[styles.modeTabText, tab === 'edit' && styles.modeTabTextActive]}
                  numberOfLines={1}
                >
                  {t.detailEditTab}
                </Text>
              </Pressable>

              <Pressable
                style={[styles.modeTab, tab === 'reverse' && styles.modeTabDanger]}
                onPress={() => {
                  setTab('reverse');
                  setErr(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={t.detailReverseTab}
              >
                <Ionicons
                  name="arrow-undo-outline"
                  size={18}
                  color={tab === 'reverse' ? Colors.alertRed : Colors.textSecondary}
                />
                <Text
                  style={[styles.modeTabText, tab === 'reverse' && styles.modeTabTextDanger]}
                  numberOfLines={1}
                >
                  {t.detailReverseTab}
                </Text>
              </Pressable>
            </View>

            {tab === 'edit' ? (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>{t.detailNewAmountReq}</Text>
                  <View style={[styles.inputBox, err ? styles.inputErr : null]}>
                    <Text style={styles.prefixGreen}>Rs</Text>
                    <View style={styles.inlineDivider} />
                    <TextInput
                      style={[styles.input, styles.ltr]}
                      placeholder="0"
                      placeholderTextColor={Colors.textSecondary}
                      keyboardType="decimal-pad"
                      value={amt}
                      onChangeText={(v) => {
                        setErr(null);
                        setAmt(v.replace(/[^0-9.]/g, ''));
                      }}
                      autoFocus
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>{t.detailEditNoteOpt}</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.input}
                      placeholder={t.detailEditNotePlaceholder}
                      placeholderTextColor={Colors.textSecondary}
                      value={note}
                      onChangeText={(v) => {
                        setErr(null);
                        setNote(v);
                      }}
                    />
                  </View>
                </View>
              </>
            ) : (
              <>
                <View style={styles.reverseHintBox}>
                  <Ionicons name="information-circle-outline" size={20} color={Colors.alertRed} />
                  <Text style={styles.reverseHintText}>
                    {t.detailReverseHint}
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>{t.detailReverseReasonOpt}</Text>
                  <View style={styles.inputBox}>
                    <TextInput
                      style={styles.input}
                      placeholder={t.detailReverseReasonPlaceholder}
                      placeholderTextColor={Colors.textSecondary}
                      value={reason}
                      onChangeText={(v) => {
                        setErr(null);
                        setReason(v);
                      }}
                    />
                  </View>
                </View>
              </>
            )}

            {err ? <Text style={styles.errText}>{err}</Text> : null}

            <View style={styles.miniActions}>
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
                  {t.commonBack}
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  tab === 'reverse' ? styles.dangerBtn : styles.primaryBtn,
                  loading && styles.primaryBtnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleSubmit}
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
                    {tab === 'reverse' ? t.detailConfirmReverse : t.detailSaveChanges}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface RescheduleModalProps {
  visible: boolean;
  installment: Installment | null;
  onClose: () => void;
  onSave: (installment: Installment, newDate: string, reason: string) => Promise<void>;
}

/** Simple bottom sheet to reschedule one unpaid installment date with a required reason (FR-13). */
function RescheduleModal({ visible, installment, onClose, onSave }: RescheduleModalProps) {
  const { t } = useLanguage();
  const [newDate, setNewDate] = useState('');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (visible && installment) {
      setNewDate(addDays(installment.dueDate, 7));
      setReason('');
      setErr(null);
      setLoading(false);
    }
  }, [visible, installment]);

  const handleClose = () => {
    if (loading) return;
    setErr(null);
    onClose();
  };

  const applyQuickOffset = (kind: '3d' | '7d' | '15d' | '1m') => {
    if (!installment) return;
    const base = getTodayIso();
    const start = installment.dueDate > base ? installment.dueDate : base;
    setErr(null);
    if (kind === '3d') setNewDate(addDays(start, 3));
    else if (kind === '7d') setNewDate(addDays(start, 7));
    else if (kind === '15d') setNewDate(addDays(start, 15));
    else setNewDate(addMonthsClamped(start, 1));
  };

  const handleSubmit = async () => {
    if (!installment || loading) return;
    setErr(null);

    const trimmedDate = newDate.trim();
    const trimmedReason = reason.trim();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setErr(t.commonInvalidDate);
      return;
    }
    if (trimmedDate === installment.dueDate) {
      setErr(t.detailNoChangesErr);
      return;
    }
    if (!trimmedReason) {
      setErr(t.detailReschedReasonReq);
      return;
    }

    setLoading(true);
    try {
      await onSave(installment, trimmedDate, trimmedReason);
      onClose();
    } catch (e: unknown) {
      if (e instanceof LedgerError) {
        if (e.code === 'REASON_REQUIRED') setErr(t.detailReschedReasonReq);
        else if (e.code === 'INVALID_DATE') setErr(t.commonInvalidDate);
        else setErr(e.message);
      } else {
        setErr(e instanceof Error ? e.message : t.commonTryAgain);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!installment) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.miniSheet}>
          <View style={styles.handle} />
          <View style={styles.miniHeader}>
            <Text style={styles.miniTitle}>{t.detailReschedTitle}</Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel={t.commonClose}
            >
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.miniBody}>
            <View style={styles.actionSummaryPill}>
              <Text style={styles.actionSummaryText} numberOfLines={1}>
                {t.homeInstallmentLabel(installment.seq)} • {paisaToRupees(installment.amountPaisa)} • {fmtDate(installment.dueDate)}
              </Text>
            </View>

            {/* Quick 1-tap date presets */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t.detailReschedQuestion}</Text>
              <View style={styles.quickPresetRow}>
                {[
                  { key: '3d' as const, label: t.detailReschedPreset3d },
                  { key: '7d' as const, label: t.detailReschedPreset7d },
                  { key: '15d' as const, label: t.detailReschedPreset15d },
                  { key: '1m' as const, label: t.detailReschedPreset1m },
                ].map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={({ pressed }) => [styles.presetChip, pressed && styles.pressed]}
                    onPress={() => applyQuickOffset(opt.key)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.presetChipText} numberOfLines={1}>
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t.detailReschedNewDateReq}</Text>
              <View style={[styles.inputBox, err && !newDate.trim() ? styles.inputErr : null]}>
                <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
                <TextInput
                  style={[styles.input, styles.ltr]}
                  placeholder="2026-12-30"
                  placeholderTextColor={Colors.textSecondary}
                  value={newDate}
                  onChangeText={(v) => {
                    setErr(null);
                    setNewDate(v.replace(/[^0-9-]/g, '').slice(0, 10));
                  }}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t.detailReschedReasonReq}</Text>
              <View style={[styles.inputBox, err && !reason.trim() ? styles.inputErr : null]}>
                <TextInput
                  style={styles.input}
                  placeholder={t.detailReschedReasonPlaceholder}
                  placeholderTextColor={Colors.textSecondary}
                  value={reason}
                  onChangeText={(v) => {
                    setErr(null);
                    setReason(v);
                  }}
                />
              </View>
            </View>

            {err ? <Text style={styles.errText}>{err}</Text> : null}

            <View style={styles.miniActions}>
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
                  {t.commonBack}
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  loading && styles.primaryBtnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleSubmit}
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
                    {t.detailReschedSubmit}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface EditCustomerModalProps {
  visible: boolean;
  customer: Customer | null;
  onClose: () => void;
  onSave: (params: { name: string; phone: string; notes: string }) => Promise<{
    success: boolean;
    error?: string;
    errorField?: 'name' | 'phone';
  }>;
  onArchiveToggle: (shouldArchive: boolean) => Promise<void>;
}

/** Bottom sheet to edit customer name/phone/notes or archive/restore customer (FR-04). */
function EditCustomerModal({
  visible,
  customer,
  onClose,
  onSave,
  onArchiveToggle,
}: EditCustomerModalProps) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [nameErr, setNameErr] = useState<string | null>(null);
  const [phoneErr, setPhoneErr] = useState<string | null>(null);
  const [generalErr, setGeneralErr] = useState<string | null>(null);

  useEffect(() => {
    if (visible && customer) {
      setName(customer.name);
      setPhone(formatPkPhoneDisplay(customer.phone));
      setNotes(customer.notes ?? '');
      setConfirmArchive(false);
      setNameErr(null);
      setPhoneErr(null);
      setGeneralErr(null);
      setLoading(false);
    }
  }, [visible, customer]);

  if (!customer) return null;

  const isArchived = Boolean(customer.archivedAt);

  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  const handleSubmit = async () => {
    if (loading) return;
    setNameErr(null);
    setPhoneErr(null);
    setGeneralErr(null);

    if (!name.trim()) {
      setNameErr(t.commonNameReq);
      return;
    }

    setLoading(true);
    try {
      const res = await onSave({
        name: name.trim(),
        phone,
        notes: notes.trim(),
      });
      if (!res.success) {
        if (res.errorField === 'name') setNameErr(res.error || t.commonNameReq);
        else if (res.errorField === 'phone') setPhoneErr(res.error || t.commonInvalidPhone);
        else setGeneralErr(res.error || t.commonTryAgain);
        return;
      }
      onClose();
    } catch (e: unknown) {
      setGeneralErr(e instanceof Error ? e.message : t.commonTryAgain);
    } finally {
      setLoading(false);
    }
  };

  const handleArchiveAction = async () => {
    if (loading) return;
    if (!isArchived && !confirmArchive) {
      setConfirmArchive(true);
      return;
    }
    setLoading(true);
    try {
      await onArchiveToggle(!isArchived);
      onClose();
    } catch (e: unknown) {
      setGeneralErr(e instanceof Error ? e.message : t.commonTryAgain);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.miniSheet}>
          <View style={styles.handle} />
          <View style={styles.miniHeader}>
            <Text style={styles.miniTitle}>{t.detailEditCustTitle}</Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel={t.commonClose}
            >
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.miniBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t.addCustNameReq}</Text>
              <View style={[styles.inputBox, nameErr ? styles.inputErr : null]}>
                <Ionicons name="person-outline" size={18} color={Colors.textSecondary} />
                <TextInput
                  style={styles.input}
                  placeholder={t.addCustNamePlaceholder}
                  placeholderTextColor={Colors.textSecondary}
                  value={name}
                  onChangeText={(v) => {
                    setNameErr(null);
                    setName(v);
                  }}
                />
              </View>
              {nameErr ? <Text style={styles.errText}>{nameErr}</Text> : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t.addCustPhoneReq}</Text>
              <View style={[styles.inputBox, phoneErr ? styles.inputErr : null]}>
                <Text style={styles.prefixGreen}>+92</Text>
                <View style={styles.inlineDivider} />
                <TextInput
                  style={[styles.input, styles.ltr]}
                  placeholder="0300 1234567"
                  placeholderTextColor={Colors.textSecondary}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={(v) => {
                    setPhoneErr(null);
                    setPhone(v);
                  }}
                  maxLength={18}
                />
              </View>
              {phoneErr ? <Text style={styles.errText}>{phoneErr}</Text> : null}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t.commonNoteOpt}</Text>
              <View style={styles.inputBox}>
                <Ionicons name="document-text-outline" size={18} color={Colors.textSecondary} />
                <TextInput
                  style={styles.input}
                  placeholder={t.commonNotePlaceholder}
                  placeholderTextColor={Colors.textSecondary}
                  value={notes}
                  onChangeText={setNotes}
                />
              </View>
            </View>

            {generalErr ? <Text style={styles.errText}>{generalErr}</Text> : null}

            <View style={styles.miniActions}>
              <Pressable
                style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
                onPress={handleClose}
                disabled={loading}
                accessibilityRole="button"
              >
                <Text style={styles.cancelBtnText} numberOfLines={1}>
                  {t.commonBack}
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  loading && styles.primaryBtnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleSubmit}
                disabled={loading}
                accessibilityRole="button"
              >
                {loading ? (
                  <ActivityIndicator color={Colors.white} size="small" />
                ) : (
                  <Text style={styles.primaryBtnText} numberOfLines={1}>
                    {t.commonSave}
                  </Text>
                )}
              </Pressable>
            </View>

            <View style={styles.archiveSectionDivider} />

            {confirmArchive && !isArchived && (
              <View style={styles.reverseHintBox}>
                <Ionicons name="information-circle-outline" size={20} color={Colors.alertRed} />
                <Text style={styles.reverseHintText}>
                  {t.detailArchiveHint}
                </Text>
              </View>
            )}

            <Pressable
              style={({ pressed }) => [
                isArchived ? styles.restoreBtn : styles.archiveActionBtn,
                pressed && styles.pressed,
              ]}
              onPress={handleArchiveAction}
              disabled={loading}
              accessibilityRole="button"
            >
              <Ionicons
                name={isArchived ? 'refresh-outline' : 'archive-outline'}
                size={18}
                color={isArchived ? Colors.primary : Colors.alertRed}
              />
              <Text
                style={isArchived ? styles.restoreBtnText : styles.archiveActionBtnText}
                numberOfLines={1}
              >
                {isArchived
                  ? t.detailRestoreCustBtn
                  : confirmArchive
                  ? t.detailConfirmArchiveBtn
                  : t.detailArchiveBtn}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

interface EntryModalProps {
  visible: boolean;
  mode: 'udhaar' | 'wasooli';
  onClose: () => void;
  onSave: (amountPaisa: number, note: string) => Promise<void>;
}

function EntryModal({ visible, mode, onClose, onSave }: EntryModalProps) {
  const { t } = useLanguage();
  const [amt, setAmt] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const reset = () => {
    setAmt('');
    setNote('');
    setErr(null);
    setLoading(false);
  };

  useEffect(() => {
    if (visible) reset();
  }, [visible]);

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSave = async () => {
    if (loading) return;
    let paisa = 0;
    try {
      paisa = amt ? rupeesToPaisa(amt) : 0;
    } catch {
      setErr(t.commonInvalidAmount);
      return;
    }

    if (paisa <= 0) {
      setErr(t.commonEnterAmount);
      return;
    }

    setLoading(true);
    try {
      await onSave(paisa, note.trim());
      reset();
      onClose();
    } catch (e: unknown) {
      if (e instanceof LedgerError && e.code === 'AMOUNT_EXCEEDS_BALANCE') {
        setErr(t.detailExceedsBalance);
      } else {
        setErr(e instanceof Error ? e.message : t.commonTryAgain);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.miniSheet}>
          <View style={styles.handle} />
          <View style={styles.miniHeader}>
            <Text style={styles.miniTitle}>
              {mode === 'udhaar' ? t.detailUdhaarTitle : t.detailWasooliTitle}
            </Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel={t.commonClose}
            >
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.miniBody}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>{t.commonAmountReq}</Text>
              <View style={[styles.inputBox, err ? styles.inputErr : null]}>
                <Text style={styles.prefixGreen}>Rs</Text>
                <View style={styles.inlineDivider} />
                <TextInput
                  style={[styles.input, styles.ltr]}
                  placeholder="0"
                  placeholderTextColor={Colors.textSecondary}
                  keyboardType="numeric"
                  value={amt}
                  onChangeText={(v) => {
                    setErr(null);
                    setAmt(v.replace(/[^0-9]/g, ''));
                  }}
                  autoFocus
                />
              </View>
              {err ? <Text style={styles.errText}>{err}</Text> : null}
            </View>

            {mode === 'udhaar' && (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>{t.addCustForWhatOpt}</Text>
                <View style={styles.inputBox}>
                  <TextInput
                    style={styles.input}
                    placeholder={t.addCustForWhatPlaceholder}
                    placeholderTextColor={Colors.textSecondary}
                    value={note}
                    onChangeText={setNote}
                  />
                </View>
              </View>
            )}

            <View style={styles.miniActions}>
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
                  {t.commonCancel}
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  loading && styles.primaryBtnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleSave}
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
                    {t.commonSave}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function CustomerDetailScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const customerId = Array.isArray(id) ? id[0] : id;

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [baqayaPaisa, setBaqayaPaisa] = useState(0);
  const [loading, setLoading] = useState(true);

  const [lastWasooli, setLastWasooli] = useState<{
    paisa: number;
    date: string;
    remainingPaisa: number;
  } | null>(null);
  const [modal, setModal] = useState<'udhaar' | 'wasooli' | null>(null);
  const [selectedEntry, setSelectedEntry] = useState<LedgerEntry | null>(null);
  const [selectedInstallment, setSelectedInstallment] = useState<Installment | null>(null);
  const [rescheduleReasons, setRescheduleReasons] = useState<Record<string, string>>({});
  const [showHistory, setShowHistory] = useState(false);
  const [isEditCustomerOpen, setIsEditCustomerOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (!customerId) {
        setCustomer(null);
        return;
      }

      const all = await CustomerStorage.getAllIncludingArchived();
      const cust = all.find((c) => c.id === customerId) ?? null;
      setCustomer(cust);

      if (!cust) return;

      const ents = await LedgerEntryStorage.getEntriesForCustomer(cust.id);
      setEntries(ents);
      setBaqayaPaisa(getBalance(ents));

      if (cust.mode === 'kistein') {
        const [rec, audits] = await Promise.all([
          LedgerEntryStorage.getPlanForCustomer(cust.id),
          LedgerEntryStorage.getAuditRecords(),
        ]);
        if (rec) {
          const today = getTodayIso();
          const instIds = new Set(rec.installments.map((i) => i.id));
          const latestReasons: Record<string, string> = {};
          for (const a of audits as AuditRecord[]) {
            if (a.action === 'reschedule_installment' && instIds.has(a.entityId)) {
              const r = typeof a.after?.reason === 'string' ? a.after.reason.trim() : '';
              if (r) latestReasons[a.entityId] = r;
            }
          }
          setRescheduleReasons(latestReasons);
          setInstallments(
            rec.installments.map((inst) => ({
              ...inst,
              status: getInstallmentStatus(inst, today),
            })),
          );
        } else {
          setRescheduleReasons({});
          setInstallments([]);
        }
      } else {
        setRescheduleReasons({});
        setInstallments([]);
      }
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    setLastWasooli(null);
    setShowHistory(false);
    loadData();
  }, [loadData]);

  const openWhatsAppReceipt = (wasooli: {
    paisa: number;
    date: string;
    remainingPaisa: number;
  }) => {
    if (!customer) return;
    const paidText = paisaToRupees(wasooli.paisa);
    const remText = paisaToRupees(Math.max(0, wasooli.remainingPaisa));
    const dateText = fmtDate(wasooli.date);
    const msg = encodeURIComponent(
      `Assalamualaikum ${customer.name}, ${paidText} wasool ho gaye (${dateText}). Baqi baqaya: ${remText}. Shukriya!`
    );
    Linking.openURL(`https://wa.me/${toWaNumber(customer.phone)}?text=${msg}`).catch(() =>
      showAlert('Masla', 'WhatsApp nahi khul raha.')
    );
  };

  const openWhatsAppReminder = () => {
    if (!customer) return;
    const msg = encodeURIComponent(
      `Assalamualaikum ${customer.name}, aapka baqaya ${paisaToRupees(baqayaPaisa)} hai. Meherbani karke ada karein. Shukriya!`
    );
    Linking.openURL(`https://wa.me/${toWaNumber(customer.phone)}?text=${msg}`).catch(() =>
      showAlert('Masla', 'WhatsApp nahi khul raha.')
    );
  };

  const handleUdhaar = async (amountPaisa: number, note: string) => {
    if (!customer) return;
    const today = getTodayIso();
    const entry = createCreditSale({
      id: generateId('sale'),
      customerId: customer.id,
      amountPaisa,
      note: note || 'Udhaar',
      source: 'manual',
      createdAt: today,
    });
    await LedgerEntryStorage.addEntry(entry);
    await loadData();
  };

  const handleWasooli = async (amountPaisa: number) => {
    if (!customer) return;
    if (amountPaisa > baqayaPaisa) {
      throw new Error(t.detailExceedsBalance);
    }

    const today = getTodayIso();
    const entry = createPayment({
      id: generateId('pay'),
      customerId: customer.id,
      amountPaisa,
      note: 'Wasooli',
      source: 'manual',
      createdAt: today,
      currentEntries: entries,
    });
    await LedgerEntryStorage.addEntry(entry);

    if (customer.mode === 'kistein') {
      const rec = await LedgerEntryStorage.getPlanForCustomer(customer.id);
      if (rec) {
        const result = applyPayment(rec.installments, amountPaisa, {
          entryId: entry.id,
          today,
        });
        await LedgerEntryStorage.updateInstallments(customer.id, [...result.installments]);
      }
    }

    const updatedRemaining = getBalance([...entries, entry]);
    setLastWasooli({
      paisa: amountPaisa,
      date: today,
      remainingPaisa: updatedRemaining,
    });
    await loadData();
  };

  const syncKisteinAfterEntryChange = async (allEntries: readonly LedgerEntry[], today: string) => {
    if (!customer || customer.mode !== 'kistein') return;
    const rec = await LedgerEntryStorage.getPlanForCustomer(customer.id);
    if (!rec) return;
    const updated = recomputeKisteinInstallments(rec.installments, allEntries, today);
    await LedgerEntryStorage.updateInstallments(customer.id, updated);
  };

  const handleEditEntry = async (entry: LedgerEntry, newAmountPaisa: number, newNote: string) => {
    if (!customer) return;
    const today = getTodayIso();
    const { reversalEntry, newEntry, auditRecord } = editEntry(
      entry,
      {
        newEntryId: generateId(entry.type === 'payment' ? 'pay' : entry.type === 'credit_sale' ? 'sale' : 'adj'),
        amountPaisa: newAmountPaisa,
        note: newNote || getEntryKindLabel(entry, t),
      },
      {
        reversalId: generateId('rev'),
        auditId: generateId('aud'),
        createdAt: today,
        existingEntries: entries,
      },
    );

    const nextEntries = [...entries, reversalEntry, newEntry];
    if (getBalance(nextEntries, customer.id) < 0) {
      throw new Error('Is tabdeeli se baqaya manfi ho jayega');
    }

    await LedgerEntryStorage.appendEntries(customer.id, [reversalEntry, newEntry]);
    await LedgerEntryStorage.addAuditRecord(auditRecord);
    if (entry.type === 'payment') {
      await syncKisteinAfterEntryChange(nextEntries, today);
    }

    setLastWasooli(null);
    await loadData();
  };

  const handleReverseEntry = async (entry: LedgerEntry, reason: string) => {
    if (!customer) return;
    const today = getTodayIso();
    const { reversalEntry, auditRecord } = reverseEntry(entry, {
      reversalId: generateId('rev'),
      auditId: generateId('aud'),
      createdAt: today,
      existingEntries: entries,
      reason: reason || undefined,
    });

    const nextEntries = [...entries, reversalEntry];
    if (getBalance(nextEntries, customer.id) < 0) {
      throw new Error('Is entry ko khatam karne se baqaya manfi ho jayega');
    }

    await LedgerEntryStorage.appendEntries(customer.id, [reversalEntry]);
    await LedgerEntryStorage.addAuditRecord(auditRecord);
    if (entry.type === 'payment') {
      await syncKisteinAfterEntryChange(nextEntries, today);
    }

    setLastWasooli(null);
    await loadData();
  };

  const handleRescheduleInstallment = async (
    installment: Installment,
    newDate: string,
    reason: string,
  ) => {
    if (!customer) return;
    const rec = await LedgerEntryStorage.getPlanForCustomer(customer.id);
    if (!rec) throw new Error('Plan nahi mila');

    const today = getTodayIso();
    const { installment: updatedInst, auditRecord } = rescheduleInstallment(
      installment,
      newDate,
      reason,
      { today, auditId: generateId('aud'), createdAt: today },
    );

    const updatedList = rec.installments.map((i) =>
      i.id === installment.id ? updatedInst : i,
    );
    await LedgerEntryStorage.updateInstallments(customer.id, updatedList);
    await LedgerEntryStorage.addAuditRecord(auditRecord);
    await loadData();
  };

  const handleUpdateCustomer = async (params: {
    name: string;
    phone: string;
    notes: string;
  }) => {
    if (!customer) return { success: false, error: 'Grahak nahi mila' };
    const res = await CustomerStorage.updateCustomer(customer.id, params);
    if (res.success) {
      await loadData();
    }
    return res;
  };

  const handleArchiveToggle = async (shouldArchive: boolean) => {
    if (!customer) return;
    if (shouldArchive) {
      await CustomerStorage.archiveCustomer(customer.id, getTodayIso());
      router.back();
      return;
    }
    await CustomerStorage.unarchiveCustomer(customer.id);
    await loadData();
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!customer) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.loadingCenter}>
          <Text style={styles.notFound}>{t.detailNotFound}</Text>
          <Pressable style={styles.backLink} onPress={() => router.back()} accessibilityRole="button">
            <Text style={styles.backLinkText}>{t.detailGoBack}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const initials = customer.name
    .trim()
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .slice(0, 2)
    .join('');
  const displayPhone = formatPkPhoneDisplay(customer.phone);
  const isKistein = customer.mode === 'kistein';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t.commonBack}
        >
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>
          {t.detailTitle}
        </Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Customer Profile + WhatsApp Reminder Button */}
        <View style={styles.profileCard}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials || '?'}</Text>
            </View>
            <View style={styles.profileInfo}>
              <View style={styles.profileNameRow}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {customer.name}
                </Text>
                {customer.archivedAt ? (
                  <Text style={styles.archivedChip}>{t.detailArchivedBadge}</Text>
                ) : null}
              </View>
              <Text style={styles.profilePhone} numberOfLines={1}>
                {displayPhone}
              </Text>
              {customer.notes ? (
                <Text style={styles.profileNote} numberOfLines={2}>
                  {t.detailNotePrefix}: {customer.notes}
                </Text>
              ) : null}
            </View>
            <Pressable
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
              onPress={() => setIsEditCustomerOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t.detailEditCustTitle}
            >
              <Ionicons name="create-outline" size={20} color={Colors.text} />
            </Pressable>
          </View>

          <Pressable
            style={({ pressed }) => [styles.waBtn, pressed && styles.pressed]}
            onPress={openWhatsAppReminder}
            accessibilityRole="button"
            accessibilityLabel={t.detailWaReminder}
          >
            <Ionicons name="logo-whatsapp" size={20} color={Colors.primary} />
            <Text
              style={styles.waBtnText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {t.detailWaReminder}
            </Text>
          </Pressable>
        </View>

        {/* Baqaya Hero Card (no chips) */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>{t.detailBaqaya}</Text>
          <Text style={styles.heroAmount}>{paisaToRupees(baqayaPaisa)}</Text>
          <Text style={styles.heroSub}>
            {isKistein ? t.detailKisteinMode : t.detailCashMode}
          </Text>
        </View>

        {/* Raseed bhejein button after a wasooli */}
        {lastWasooli && (
          <Pressable
            style={({ pressed }) => [styles.raseedBtn, pressed && styles.pressed]}
            onPress={() => openWhatsAppReceipt(lastWasooli)}
            accessibilityRole="button"
            accessibilityLabel={t.detailSendReceipt}
          >
            <Ionicons name="logo-whatsapp" size={20} color={Colors.white} />
            <Text
              style={styles.raseedBtnText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {t.detailSendReceipt}
            </Text>
          </Pressable>
        )}

        {/* Kistein Schedule (shown ONLY for kistein customers, above entries) */}
        {isKistein && installments.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>{t.detailScheduleTitle}</Text>
            {installments.map((inst) => {
              const statusColor = instStatusColor(inst.status);
              const showPartial = inst.paidPaisa > 0 && inst.paidPaisa < inst.amountPaisa;
              const canReschedule = inst.status !== 'paid';
              const reschedReason = rescheduleReasons[inst.id];

              const rowContent = (
                <>
                  <View style={[styles.instDot, { backgroundColor: statusColor }]} />
                  <View style={styles.instInfo}>
                    <Text style={styles.instSeq}>{t.homeInstallmentLabel(inst.seq)}</Text>
                    <Text style={styles.instDate}>
                      {fmtDate(inst.dueDate)}
                      {showPartial
                        ? ` • ${paisaToRupees(inst.paidPaisa)} ${t.detailPaidSuffix}`
                        : ''}
                    </Text>
                    {reschedReason ? (
                      <Text style={styles.historyReason} numberOfLines={1}>
                        {t.detailReasonPrefix}: {reschedReason}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.instRight}>
                    <Text style={styles.instAmt}>{paisaToRupees(inst.amountPaisa)}</Text>
                    <Text style={[styles.instStatus, { color: statusColor }]}>
                      {instStatusLabel(inst.status, t)}
                    </Text>
                  </View>
                  {canReschedule && (
                    <Ionicons
                      name="calendar-outline"
                      size={18}
                      color={Colors.textSecondary}
                    />
                  )}
                </>
              );

              if (canReschedule) {
                return (
                  <Pressable
                    key={inst.id}
                    style={({ pressed }) => [styles.instRow, pressed && styles.pressed]}
                    onPress={() => setSelectedInstallment(inst)}
                    accessibilityRole="button"
                    accessibilityLabel={`Kist ${inst.seq} ki tareekh badlein`}
                  >
                    {rowContent}
                  </Pressable>
                );
              }

              return (
                <View key={inst.id} style={styles.instRow}>
                  {rowContent}
                </View>
              );
            })}
          </View>
        )}

        {/* Entries List (active only; immutable history stays tucked below) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t.detailEntriesTitle}</Text>
          {(() => {
            const reversalByOriginalId = new Map<string, LedgerEntry>();
            const entryById = new Map<string, LedgerEntry>();
            for (const e of entries) {
              entryById.set(e.id, e);
              if (e.type === 'reversal' && e.reversesEntryId !== null) {
                reversalByOriginalId.set(e.reversesEntryId, e);
              }
            }

            const activeEntries = [...entries]
              .filter((e) => e.type !== 'reversal' && !reversalByOriginalId.has(e.id))
              .reverse();
            const historyEntries = [...entries]
              .filter((e) => e.type !== 'reversal' && reversalByOriginalId.has(e.id))
              .reverse();

            return (
              <>
                {activeEntries.length === 0 ? (
                  <Text style={styles.emptyText}>{t.detailNoEntries}</Text>
                ) : (
                  activeEntries.map((entry) => {
                    const isPlanEntry = entry.planId !== null;
                    const canEdit = !isPlanEntry;
                    const isCredit =
                      entry.type === 'credit_sale' ||
                      (entry.type === 'adjustment' && entry.direction === 'increase');
                    const color = isCredit ? Colors.alertRed : Colors.primary;
                    const sign = isCredit ? '+' : '-';
                    const kindLabel = getEntryKindLabel(entry, t);
                    const titleText =
                      entry.note && entry.note.toLowerCase() !== kindLabel.toLowerCase()
                        ? `${kindLabel} • ${entry.note}`
                        : kindLabel;

                    const rowContent = (
                      <>
                        <View style={[styles.entryDot, { backgroundColor: color }]} />
                        <View style={styles.entryInfo}>
                          <Text style={styles.entryNote} numberOfLines={1}>
                            {titleText}
                          </Text>
                          <Text style={styles.entryDate}>
                            {fmtDate(entry.createdAt)}
                            {isPlanEntry ? ` • ${t.detailPlanSuffix}` : ''}
                          </Text>
                        </View>
                        <View style={styles.entryRight}>
                          <Text style={[styles.entryAmt, { color }]}>
                            {sign} {paisaToRupees(entry.amountPaisa)}
                          </Text>
                          {canEdit && (
                            <Ionicons
                              name="create-outline"
                              size={18}
                              color={Colors.textSecondary}
                            />
                          )}
                        </View>
                      </>
                    );

                    if (canEdit) {
                      return (
                        <Pressable
                          key={entry.id}
                          style={({ pressed }) => [styles.entryRow, pressed && styles.pressed]}
                          onPress={() => setSelectedEntry(entry)}
                          accessibilityRole="button"
                          accessibilityLabel={titleText}
                        >
                          {rowContent}
                        </Pressable>
                      );
                    }

                    return (
                      <View key={entry.id} style={styles.entryRow}>
                        {rowContent}
                      </View>
                    );
                  })
                )}

                {historyEntries.length > 0 && (
                  <View style={styles.historyWrap}>
                    <Pressable
                      style={({ pressed }) => [styles.historyToggleBtn, pressed && styles.pressed]}
                      onPress={() => setShowHistory((prev) => !prev)}
                      accessibilityRole="button"
                      accessibilityLabel={t.detailShowHistory(historyEntries.length)}
                    >
                      <Ionicons
                        name={showHistory ? 'chevron-up' : 'time-outline'}
                        size={18}
                        color={Colors.textSecondary}
                      />
                      <Text style={styles.historyToggleText}>
                        {showHistory
                          ? t.detailHideHistory
                          : t.detailShowHistory(historyEntries.length)}
                      </Text>
                    </Pressable>

                    {showHistory && (
                      <View style={styles.historyList}>
                        {historyEntries.map((orig) => {
                          const rev = reversalByOriginalId.get(orig.id);
                          const revNote = rev?.note ?? '';
                          const isEdit = revNote.startsWith('Replaced by ');
                          const replacementId = isEdit ? revNote.slice('Replaced by '.length).trim() : '';
                          const replacement = replacementId ? entryById.get(replacementId) : undefined;
                          const kindLabel = getEntryKindLabel(orig, t);
                          const statusText = isEdit ? t.detailEditedTag : t.detailReversedTag;
                          const editNote =
                            isEdit &&
                            replacement?.note &&
                            replacement.note.trim().toLowerCase() !== kindLabel.toLowerCase()
                              ? replacement.note.trim()
                              : '';
                          const userReason = isEdit
                            ? editNote
                            : revNote && !revNote.startsWith('Reversal of ')
                            ? revNote
                            : '';
                          const changeSummary = replacement
                            ? `${paisaToRupees(orig.amountPaisa)} → ${paisaToRupees(replacement.amountPaisa)}`
                            : paisaToRupees(orig.amountPaisa);

                          return (
                            <View key={orig.id} style={styles.historyRow}>
                              <View style={[styles.entryDot, { backgroundColor: Colors.textSecondary }]} />
                              <View style={styles.entryInfo}>
                                <Text style={styles.historyTitle} numberOfLines={1}>
                                  {kindLabel} • {changeSummary}
                                </Text>
                                <Text style={styles.entryDate} numberOfLines={1}>
                                  {fmtDate(rev?.createdAt ?? orig.createdAt)} • {statusText}
                                </Text>
                                {userReason ? (
                                  <Text style={styles.historyReason} numberOfLines={2}>
                                    {t.detailReasonPrefix}: {userReason}
                                  </Text>
                                ) : null}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}
                  </View>
                )}
              </>
            );
          })()}
        </View>
      </ScrollView>

      {/* Bottom Buttons: Udhaar likhein & Wasooli likhein */}
      <View style={styles.bottomDeck}>
        <Pressable
          style={({ pressed }) => [styles.udhaarBtn, pressed && styles.pressed]}
          onPress={() => setModal('udhaar')}
          accessibilityRole="button"
          accessibilityLabel={t.detailUdhaarBtn}
        >
          <Ionicons name="add-circle-outline" size={20} color={Colors.alertRed} />
          <Text
            style={styles.udhaarBtnText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {t.detailUdhaarBtn}
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.wasooliBtn, pressed && styles.pressed]}
          onPress={() => setModal('wasooli')}
          accessibilityRole="button"
          accessibilityLabel={t.detailWasooliBtn}
        >
          <Ionicons name="checkmark-circle-outline" size={20} color={Colors.white} />
          <Text
            style={styles.wasooliBtnText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {t.detailWasooliBtn}
          </Text>
        </Pressable>
      </View>

      <EntryModal
        visible={modal === 'udhaar'}
        mode="udhaar"
        onClose={() => setModal(null)}
        onSave={handleUdhaar}
      />
      <EntryModal
        visible={modal === 'wasooli'}
        mode="wasooli"
        onClose={() => setModal(null)}
        onSave={(paisa) => handleWasooli(paisa)}
      />
      <EntryActionModal
        visible={selectedEntry !== null}
        entry={selectedEntry}
        onClose={() => setSelectedEntry(null)}
        onEdit={handleEditEntry}
        onReverse={handleReverseEntry}
      />
      <RescheduleModal
        visible={selectedInstallment !== null}
        installment={selectedInstallment}
        onClose={() => setSelectedInstallment(null)}
        onSave={handleRescheduleInstallment}
      />
      <EditCustomerModal
        visible={isEditCustomerOpen}
        customer={customer}
        onClose={() => setIsEditCustomerOpen(false)}
        onSave={handleUpdateCustomer}
        onArchiveToggle={handleArchiveToggle}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.white },
  loadingCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  notFound: { fontSize: 18, fontWeight: '700', color: Colors.textSecondary },
  backLink: { minHeight: Layout.minLinkTarget, justifyContent: 'center', paddingHorizontal: 16 },
  backLinkText: { color: Colors.primary, fontSize: 15, fontWeight: '700' },

  topBar: {
    height: 60,
    paddingHorizontal: Layout.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  iconBtn: {
    width: Layout.minLinkTarget,
    height: Layout.minLinkTarget,
    borderRadius: Layout.minLinkTarget / 2,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  topSpacer: { width: Layout.minLinkTarget },

  scroll: { flex: 1 },
  scrollContent: { padding: Layout.spacing.md, gap: 16, paddingBottom: 140 },

  profileCard: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 14,
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: Colors.white },
  profileInfo: { flex: 1, gap: 3, minWidth: 0 },
  profileNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  profileName: { flexShrink: 1, fontSize: 19, fontWeight: '800', color: Colors.text },
  archivedChip: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textSecondary,
    backgroundColor: Colors.border,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Layout.borderRadius.full,
    overflow: 'hidden',
  },
  profilePhone: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  profileNote: { fontSize: 12, color: Colors.textSecondary, fontWeight: '500', marginTop: 2 },

  waBtn: {
    minHeight: Layout.minLinkTarget,
    backgroundColor: Colors.primaryFixed,
    borderRadius: Layout.borderRadius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  waBtnText: { fontSize: 14, fontWeight: '700', color: Colors.primary },

  heroCard: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    gap: 6,
  },
  heroLabel: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  heroAmount: { fontSize: 36, fontWeight: '900', color: Colors.primary, letterSpacing: -0.8 },
  heroSub: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },

  raseedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    minHeight: Layout.minLinkTarget,
    paddingHorizontal: 20,
  },
  raseedBtnText: { fontSize: 15, fontWeight: '700', color: Colors.white },

  section: { gap: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: Colors.text },

  instRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cardBackground,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 56,
    gap: 12,
  },
  instDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  instInfo: { flex: 1, gap: 2, minWidth: 0 },
  instSeq: { fontSize: 14, fontWeight: '700', color: Colors.text },
  instDate: { fontSize: 12, color: Colors.textSecondary },
  instRight: { alignItems: 'flex-end', gap: 2, flexShrink: 0 },
  instAmt: { fontSize: 15, fontWeight: '800', color: Colors.text },
  instStatus: { fontSize: 12, fontWeight: '700' },

  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cardBackground,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: 56,
    gap: 12,
  },
  entryDot: { width: 10, height: 10, borderRadius: 5, flexShrink: 0 },
  entryInfo: { flex: 1, gap: 2, minWidth: 0 },
  entryNote: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: Colors.text },
  entryDate: { fontSize: 12, color: Colors.textSecondary },
  entryRight: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  entryAmt: { fontSize: 15, fontWeight: '800', flexShrink: 0 },
  historyWrap: { marginTop: 6, gap: 8 },
  historyToggleBtn: {
    minHeight: Layout.minLinkTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Layout.borderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
  },
  historyToggleText: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
  historyList: { gap: 8 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  historyTitle: { fontSize: 13, fontWeight: '600', color: Colors.textSecondary },
  historyReason: { fontSize: 12, color: Colors.text, fontWeight: '500', marginTop: 2 },
  actionSummaryPill: {
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  actionSummaryText: { fontSize: 13, fontWeight: '700', color: Colors.text },
  modeSwitchRow: { flexDirection: 'row', gap: 10 },
  modeTab: {
    flex: 1,
    minHeight: Layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Layout.borderRadius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingHorizontal: 12,
  },
  modeTabActive: { backgroundColor: Colors.primaryFixed, borderColor: Colors.primary },
  modeTabDanger: { backgroundColor: Colors.alertTint, borderColor: Colors.alertRed },
  modeTabText: { fontSize: 14, fontWeight: '700', color: Colors.textSecondary },
  modeTabTextActive: { color: Colors.primary },
  modeTabTextDanger: { color: Colors.alertRed },
  reverseHintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.alertTint,
    borderRadius: Layout.borderRadius.md,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 12,
  },
  reverseHintText: { flex: 1, fontSize: 13, color: Colors.alertRed, lineHeight: 18, fontWeight: '500' },
  dangerBtn: {
    flex: 1,
    minHeight: Layout.minTouchTarget,
    backgroundColor: Colors.alertRed,
    borderRadius: Layout.borderRadius.full,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickPresetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: {
    minHeight: Layout.minLinkTarget,
    paddingHorizontal: 14,
    borderRadius: Layout.borderRadius.full,
    backgroundColor: Colors.primaryFixed,
    justifyContent: 'center',
    alignItems: 'center',
  },
  presetChipText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  archiveSectionDivider: { height: 1, backgroundColor: Colors.divider },
  archiveActionBtn: {
    minHeight: Layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Layout.borderRadius.full,
    backgroundColor: Colors.alertTint,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 14,
  },
  archiveActionBtnText: { fontSize: 14, fontWeight: '700', color: Colors.alertRed },
  restoreBtn: {
    minHeight: Layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Layout.borderRadius.full,
    backgroundColor: Colors.primaryFixed,
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingHorizontal: 14,
  },
  restoreBtnText: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  emptyText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center', paddingVertical: 20 },

  bottomDeck: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.97)',
    paddingHorizontal: Layout.spacing.md,
    paddingVertical: 12,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  udhaarBtn: {
    flex: 1,
    minHeight: Layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    backgroundColor: Colors.alertTint,
    borderRadius: Layout.borderRadius.full,
    borderWidth: 1.5,
    borderColor: Colors.alertRed,
  },
  udhaarBtnText: { fontSize: 14, fontWeight: '700', color: Colors.alertRed },
  wasooliBtn: {
    flex: 1,
    minHeight: Layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 10,
    backgroundColor: Colors.primary,
    borderRadius: Layout.borderRadius.full,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 3,
  },
  wasooliBtnText: { fontSize: 14, fontWeight: '700', color: Colors.white },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end', alignItems: 'center' },
  miniSheet: {
    backgroundColor: Colors.white,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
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
  miniHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Layout.spacing.md,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  miniTitle: { fontSize: 18, fontWeight: '800', color: Colors.text },
  closeBtn: {
    width: Layout.minLinkTarget,
    height: Layout.minLinkTarget,
    borderRadius: Layout.minLinkTarget / 2,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBody: { padding: Layout.spacing.md, gap: 14 },
  miniActions: { flexDirection: 'row', gap: 10 },

  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 14, fontWeight: '700', color: Colors.text },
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
  prefixGreen: { fontSize: 15, fontWeight: '700', color: Colors.primary },
  inlineDivider: { width: 1, height: 22, backgroundColor: Colors.border },
  errText: { fontSize: 12, fontWeight: '600', color: Colors.alertRed, paddingHorizontal: 2 },
  cancelBtn: {
    minHeight: Layout.minTouchTarget,
    minWidth: Layout.minLinkTarget,
    paddingHorizontal: 12,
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
    paddingHorizontal: 12,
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
