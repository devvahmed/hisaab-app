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
import { showAlert } from '@/utils/platformAlert';
import { CustomerStorage, Customer, formatPkPhoneDisplay } from '@/services/customerStorage';
import {
  LedgerEntryStorage,
  generateId,
  getTodayIso,
} from '@/services/ledgerEntryStorage';
import {
  applyPayment,
  createCreditSale,
  createPayment,
  getBalance,
  getInstallmentStatus,
  LedgerError,
  paisaToRupees,
  rupeesToPaisa,
} from '@/ledger-engine';
import type { Installment, LedgerEntry } from '@/ledger-engine';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  const monthIdx = parseInt(m, 10) - 1;
  return `${d} ${MONTHS[monthIdx] ?? m} ${y}`;
}

function instStatusLabel(status: string): string {
  switch (status) {
    case 'paid':
      return 'Ada';
    case 'overdue':
      return 'Late';
    case 'due':
      return 'Aaj';
    case 'partly_paid':
      return 'Adhoora';
    default:
      return 'Baqi';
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

interface EntryModalProps {
  visible: boolean;
  mode: 'udhaar' | 'wasooli';
  onClose: () => void;
  onSave: (amountPaisa: number, note: string) => Promise<void>;
}

function EntryModal({ visible, mode, onClose, onSave }: EntryModalProps) {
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
      setErr('Sahih raqam likhein');
      return;
    }

    if (paisa <= 0) {
      setErr('Raqam likhein');
      return;
    }

    setLoading(true);
    try {
      await onSave(paisa, note.trim());
      reset();
      onClose();
    } catch (e: unknown) {
      if (e instanceof LedgerError && e.code === 'AMOUNT_EXCEEDS_BALANCE') {
        setErr('Raqam baqaya se zyada hai');
      } else {
        setErr(e instanceof Error ? e.message : 'Dobara koshish karein');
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
              {mode === 'udhaar' ? 'Udhaar likhein' : 'Wasooli likhein'}
            </Text>
            <Pressable
              style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              onPress={handleClose}
              accessibilityRole="button"
              accessibilityLabel="Band karein"
            >
              <Ionicons name="close" size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.miniBody}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Raqam *</Text>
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
                <Text style={styles.fieldLabel}>Kis cheez ke paise (optional)</Text>
                <View style={styles.inputBox}>
                  <TextInput
                    style={styles.input}
                    placeholder="Maslan: saman"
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
                  Mansookh karein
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
                    Mehfooz karein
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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (!customerId) {
        setCustomer(null);
        return;
      }

      const all = await CustomerStorage.getAll();
      const cust = all.find((c) => c.id === customerId) ?? null;
      setCustomer(cust);

      if (!cust) return;

      const ents = await LedgerEntryStorage.getEntriesForCustomer(cust.id);
      setEntries(ents);
      setBaqayaPaisa(getBalance(ents));

      if (cust.mode === 'kistein') {
        const rec = await LedgerEntryStorage.getPlanForCustomer(cust.id);
        if (rec) {
          const today = getTodayIso();
          setInstallments(
            rec.installments.map((inst) => ({
              ...inst,
              status: getInstallmentStatus(inst, today),
            })),
          );
        } else {
          setInstallments([]);
        }
      } else {
        setInstallments([]);
      }
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    setLastWasooli(null);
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
      throw new Error('Raqam baqaya se zyada hai');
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
          <Text style={styles.notFound}>Grahak nahi mila</Text>
          <Pressable style={styles.backLink} onPress={() => router.back()} accessibilityRole="button">
            <Text style={styles.backLinkText}>Wapas jaayein</Text>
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
          accessibilityLabel="Wapas"
        >
          <Ionicons name="arrow-back" size={22} color={Colors.text} />
        </Pressable>
        <Text style={styles.topTitle} numberOfLines={1}>
          Grahak ka hisab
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
              <Text style={styles.profileName} numberOfLines={1}>
                {customer.name}
              </Text>
              <Text style={styles.profilePhone} numberOfLines={1}>
                {displayPhone}
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [styles.waBtn, pressed && styles.pressed]}
            onPress={openWhatsAppReminder}
            accessibilityRole="button"
            accessibilityLabel="WhatsApp yaad dehani"
          >
            <Ionicons name="logo-whatsapp" size={20} color={Colors.primary} />
            <Text
              style={styles.waBtnText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              WhatsApp Yaad Dehani
            </Text>
          </Pressable>
        </View>

        {/* Baqaya Hero Card (no chips) */}
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>Baqaya</Text>
          <Text style={styles.heroAmount}>{paisaToRupees(baqayaPaisa)}</Text>
          <Text style={styles.heroSub}>{isKistein ? 'Kistein hisab' : 'Cash hisab'}</Text>
        </View>

        {/* Raseed bhejein button after a wasooli */}
        {lastWasooli && (
          <Pressable
            style={({ pressed }) => [styles.raseedBtn, pressed && styles.pressed]}
            onPress={() => openWhatsAppReceipt(lastWasooli)}
            accessibilityRole="button"
            accessibilityLabel="Raseed bhejein"
          >
            <Ionicons name="logo-whatsapp" size={20} color={Colors.white} />
            <Text
              style={styles.raseedBtnText}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Raseed bhejein
            </Text>
          </Pressable>
        )}

        {/* Kistein Schedule (shown ONLY for kistein customers, above entries) */}
        {isKistein && installments.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Kiston ka schedule</Text>
            {installments.map((inst) => {
              const statusColor = instStatusColor(inst.status);
              const showPartial = inst.paidPaisa > 0 && inst.paidPaisa < inst.amountPaisa;
              return (
                <View key={inst.id} style={styles.instRow}>
                  <View style={[styles.instDot, { backgroundColor: statusColor }]} />
                  <View style={styles.instInfo}>
                    <Text style={styles.instSeq}>Kist {inst.seq}</Text>
                    <Text style={styles.instDate}>
                      {fmtDate(inst.dueDate)}
                      {showPartial ? ` • ${paisaToRupees(inst.paidPaisa)} ada` : ''}
                    </Text>
                  </View>
                  <View style={styles.instRight}>
                    <Text style={styles.instAmt}>{paisaToRupees(inst.amountPaisa)}</Text>
                    <Text style={[styles.instStatus, { color: statusColor }]}>
                      {instStatusLabel(inst.status)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* Entries List */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Hisab ki fehrist</Text>
          {entries.length === 0 ? (
            <Text style={styles.emptyText}>Abhi koi hisab nahi</Text>
          ) : (
            [...entries].reverse().map((entry) => {
              const isCredit =
                entry.type === 'credit_sale' ||
                (entry.type === 'adjustment' && entry.direction === 'increase');
              const color = isCredit ? Colors.alertRed : Colors.primary;
              const sign = isCredit ? '+' : '-';
              const kindLabel = isCredit ? 'Udhaar' : entry.type === 'payment' ? 'Wasooli' : 'Tadbeel';
              const titleText =
                entry.note && entry.note.toLowerCase() !== kindLabel.toLowerCase()
                  ? `${kindLabel} • ${entry.note}`
                  : kindLabel;

              return (
                <View key={entry.id} style={styles.entryRow}>
                  <View style={[styles.entryDot, { backgroundColor: color }]} />
                  <View style={styles.entryInfo}>
                    <Text style={styles.entryNote} numberOfLines={1}>
                      {titleText}
                    </Text>
                    <Text style={styles.entryDate}>{fmtDate(entry.createdAt)}</Text>
                  </View>
                  <Text style={[styles.entryAmt, { color }]}>
                    {sign} {paisaToRupees(entry.amountPaisa)}
                  </Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Bottom Buttons: Udhaar likhein & Wasooli likhein */}
      <View style={styles.bottomDeck}>
        <Pressable
          style={({ pressed }) => [styles.udhaarBtn, pressed && styles.pressed]}
          onPress={() => setModal('udhaar')}
          accessibilityRole="button"
          accessibilityLabel="Udhaar likhein"
        >
          <Ionicons name="add-circle-outline" size={20} color={Colors.alertRed} />
          <Text
            style={styles.udhaarBtnText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            Udhaar likhein
          </Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.wasooliBtn, pressed && styles.pressed]}
          onPress={() => setModal('wasooli')}
          accessibilityRole="button"
          accessibilityLabel="Wasooli likhein"
        >
          <Ionicons name="checkmark-circle-outline" size={20} color={Colors.white} />
          <Text
            style={styles.wasooliBtnText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            Wasooli likhein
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
  profileName: { fontSize: 19, fontWeight: '800', color: Colors.text },
  profilePhone: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
    writingDirection: 'ltr',
    textAlign: 'left',
  },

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
  entryNote: { fontSize: 14, fontWeight: '600', color: Colors.text },
  entryDate: { fontSize: 12, color: Colors.textSecondary },
  entryAmt: { fontSize: 15, fontWeight: '800', flexShrink: 0 },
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
