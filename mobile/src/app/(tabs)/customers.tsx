/**
 * customers.tsx — Customer list tab (ONE customer = ONE ledger)
 *
 * Baqaya is always computed from entries via getBalance().
 * Routes to /customer-detail?id=<id>.
 */
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { CustomerStorage, Customer, formatPkPhoneDisplay } from '@/services/customerStorage';
import { LedgerEntryStorage, getTodayIso } from '@/services/ledgerEntryStorage';
import { getBalance, getInstallmentStatus, paisaToRupees } from '@/ledger-engine';
import { AddCustomerModal } from '@/components';

export default function CustomersScreen() {
  const router = useRouter();
  const { t } = useLanguage();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [archivedCustomers, setArchivedCustomers] = useState<Customer[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [balanceMap, setBalanceMap] = useState<Record<string, number>>({});
  const [overdueMap, setOverdueMap] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const loadAll = useCallback(async () => {
    const [all, archived] = await Promise.all([
      CustomerStorage.getAll(),
      CustomerStorage.getArchived(),
    ]);
    const today = getTodayIso();

    const balances: Record<string, number> = {};
    const overdues: Record<string, boolean> = {};

    await Promise.all(
      [...all, ...archived].map(async (c) => {
        const ents = await LedgerEntryStorage.getEntriesForCustomer(c.id);
        balances[c.id] = getBalance(ents);

        if (c.mode === 'kistein' && !c.archivedAt) {
          const rec = await LedgerEntryStorage.getPlanForCustomer(c.id);
          overdues[c.id] = rec
            ? rec.installments.some((inst) => getInstallmentStatus(inst, today) === 'overdue')
            : false;
        } else {
          overdues[c.id] = false;
        }
      })
    );

    setCustomers(all);
    setArchivedCustomers(archived);
    setBalanceMap(balances);
    setOverdueMap(overdues);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [loadAll])
  );

  const handleCustomerAdded = (newCustomer: Customer) => {
    setCustomers((prev) => [newCustomer, ...prev]);
    loadAll();
  };

  const filteredCustomers = customers.filter((c) => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return true;

    const nameMatch = c.name.toLowerCase().includes(query);
    const phoneStr = formatPkPhoneDisplay(c.phone).toLowerCase();
    const queryDigits = query.replace(/[\s\-()]/g, '');
    const phoneMatch =
      phoneStr.includes(query) ||
      c.phone.toLowerCase().includes(query) ||
      (queryDigits.length > 0 &&
        (c.phone.replace(/[\s\-()]/g, '').includes(queryDigits) ||
          phoneStr.replace(/\s+/g, '').includes(queryDigits)));
    return nameMatch || phoneMatch;
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.headerTitle}>{t.custListTitle}</Text>
          <Text style={styles.countText}>({customers.length})</Text>
        </View>
        <Pressable
          style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
          onPress={() => setIsAddModalOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t.addCustTitle}
        >
          <Ionicons name="person-add" size={18} color={Colors.white} />
          <Text style={styles.addBtnText} numberOfLines={1}>
            {t.addCustTitle}
          </Text>
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color={Colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder={t.custSearchPlaceholder}
            placeholderTextColor={Colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <Pressable
              style={styles.clearBtn}
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel={t.commonClose}
            >
              <Ionicons name="close-circle" size={20} color={Colors.textSecondary} />
            </Pressable>
          )}
        </View>
      </View>

      {/* Customer List */}
      <ScrollView
        style={styles.listScroll}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
      >
        {filteredCustomers.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="people-outline" size={40} color={Colors.textSecondary} />
            </View>
            <Text style={styles.emptyTitle}>
              {searchQuery ? t.custNoneFound : t.custNoneYet}
            </Text>
            <Pressable
              style={({ pressed }) => [styles.emptyAddBtn, pressed && styles.pressed]}
              onPress={() => setIsAddModalOpen(true)}
              accessibilityRole="button"
            >
              <Ionicons name="person-add" size={18} color={Colors.white} />
              <Text style={styles.emptyAddBtnText} numberOfLines={1}>
                {t.addCustTitle}
              </Text>
            </Pressable>
          </View>
        ) : (
          filteredCustomers.map((customer) => {
            const baqayaPaisa = balanceMap[customer.id] ?? 0;
            const isOverdue = overdueMap[customer.id] ?? false;
            const initials = customer.name
              .trim()
              .split(/\s+/)
              .map((w) => w[0]?.toUpperCase() ?? '')
              .slice(0, 2)
              .join('');

            return (
              <Pressable
                key={customer.id}
                style={({ pressed }) => [
                  styles.customerCard,
                  isOverdue ? styles.cardOverdue : styles.cardNormal,
                  pressed && styles.cardPressed,
                ]}
                onPress={() =>
                  router.push({ pathname: '/customer-detail', params: { id: customer.id } } as never)
                }
                accessibilityRole="button"
                accessibilityLabel={`${customer.name} ka hisab dekho`}
              >
                <View style={styles.cardLeft}>
                  <View style={[styles.avatar, isOverdue ? styles.avatarOverdue : styles.avatarNormal]}>
                    <Text
                      style={[
                        styles.avatarText,
                        isOverdue ? styles.avatarTextOverdue : styles.avatarTextNormal,
                      ]}
                    >
                      {initials || '?'}
                    </Text>
                  </View>

                  <View style={styles.cardInfo}>
                    <Text style={styles.custName} numberOfLines={1}>
                      {customer.name}
                    </Text>
                    <Text
                      style={styles.custPhone}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                    >
                      {formatPkPhoneDisplay(customer.phone)}
                    </Text>
                    <Text
                      style={[
                        styles.modeLabel,
                        isOverdue ? styles.modeLabelOverdue : styles.modeLabelNormal,
                      ]}
                      numberOfLines={1}
                    >
                      {customer.mode === 'kistein' ? t.custModeKistein : t.custModeCash}
                    </Text>
                  </View>
                </View>

                <View style={styles.cardRight}>
                  <Text
                    style={[
                      styles.balanceText,
                      isOverdue ? styles.balanceOverdue : styles.balanceNormal,
                    ]}
                  >
                    {paisaToRupees(baqayaPaisa)}
                  </Text>
                  <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
                </View>
              </Pressable>
            );
          })
        )}

        {archivedCustomers.length > 0 && (
          <View style={styles.archiveWrap}>
            <Pressable
              style={({ pressed }) => [styles.archiveToggleBtn, pressed && styles.pressed]}
              onPress={() => setShowArchived((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="Archive grahak dekhein"
            >
              <Ionicons
                name={showArchived ? 'chevron-up' : 'archive-outline'}
                size={18}
                color={Colors.textSecondary}
              />
              <Text style={styles.archiveToggleText}>
                {showArchived
                  ? t.custHideArchived
                  : t.custShowArchived(archivedCustomers.length)}
              </Text>
            </Pressable>

            {showArchived &&
              archivedCustomers.map((customer) => {
                const baqayaPaisa = balanceMap[customer.id] ?? 0;
                const initials = customer.name
                  .trim()
                  .split(/\s+/)
                  .map((w) => w[0]?.toUpperCase() ?? '')
                  .slice(0, 2)
                  .join('');

                return (
                  <Pressable
                    key={customer.id}
                    style={({ pressed }) => [styles.archivedCard, pressed && styles.cardPressed]}
                    onPress={() =>
                      router.push({ pathname: '/customer-detail', params: { id: customer.id } } as never)
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`${customer.name} ka archive hisab dekho`}
                  >
                    <View style={styles.cardLeft}>
                      <View style={styles.archivedAvatar}>
                        <Text style={styles.archivedAvatarText}>{initials || '?'}</Text>
                      </View>
                      <View style={styles.cardInfo}>
                        <Text style={styles.archivedName} numberOfLines={1}>
                          {customer.name}
                        </Text>
                        <Text style={styles.custPhone} numberOfLines={1}>
                          {formatPkPhoneDisplay(customer.phone)}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.cardRight}>
                      <Text style={styles.archivedBalance}>
                        {paisaToRupees(baqayaPaisa)}
                      </Text>
                      <Ionicons name="chevron-forward" size={18} color={Colors.textSecondary} />
                    </View>
                  </Pressable>
                );
              })}
          </View>
        )}
      </ScrollView>

      <AddCustomerModal
        visible={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onCustomerAdded={handleCustomerAdded}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Colors.white },
  header: {
    minHeight: 64,
    paddingHorizontal: Layout.spacing.md,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  headerTitle: { fontSize: 22, fontWeight: '800', color: Colors.text },
  countText: { fontSize: 15, fontWeight: '700', color: Colors.textSecondary },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    minHeight: Layout.minLinkTarget,
    borderRadius: Layout.borderRadius.full,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  addBtnText: { fontSize: 14, fontWeight: '700', color: Colors.white },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },

  searchContainer: { paddingHorizontal: Layout.spacing.md, paddingVertical: 10 },
  searchBox: {
    height: 52,
    backgroundColor: Colors.surface,
    borderRadius: Layout.borderRadius.full,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInput: { flex: 1, fontSize: 14, color: Colors.text },
  clearBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },

  listScroll: { flex: 1 },
  listContent: {
    paddingHorizontal: Layout.spacing.md,
    paddingTop: 6,
    paddingBottom: 120,
    gap: 10,
  },

  customerCard: {
    borderRadius: 20,
    padding: 14,
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  cardNormal: { backgroundColor: Colors.cardBackground, borderColor: Colors.border },
  cardOverdue: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  cardPressed: { opacity: 0.95, transform: [{ scale: 0.99 }] },

  cardLeft: { flex: 1, minWidth: 0, marginRight: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  avatarNormal: { backgroundColor: Colors.primaryFixed },
  avatarOverdue: { backgroundColor: Colors.alertTint },
  avatarText: { fontSize: 16, fontWeight: '700' },
  avatarTextNormal: { color: Colors.primary },
  avatarTextOverdue: { color: Colors.alertRed },

  cardInfo: { flex: 1, minWidth: 0, gap: 2 },
  custName: { fontSize: 16, fontWeight: '700', color: Colors.text },
  custPhone: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  modeLabel: { fontSize: 11, fontWeight: '700', marginTop: 1 },
  modeLabelNormal: { color: Colors.primary },
  modeLabelOverdue: { color: Colors.alertRed },

  cardRight: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  balanceText: { fontSize: 16, fontWeight: '800' },
  balanceNormal: { color: Colors.text },
  balanceOverdue: { color: Colors.alertRed },

  emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 12 },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: Colors.text },
  emptyAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    minHeight: Layout.minLinkTarget,
    borderRadius: Layout.borderRadius.full,
    marginTop: 8,
  },
  emptyAddBtnText: { color: Colors.white, fontSize: 14, fontWeight: '700' },

  archiveWrap: { marginTop: 8, gap: 10 },
  archiveToggleBtn: {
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
  archiveToggleText: { fontSize: 13, fontWeight: '700', color: Colors.textSecondary },
  archivedCard: {
    borderRadius: 16,
    padding: 12,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    opacity: 0.85,
  },
  archivedAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archivedAvatarText: { fontSize: 14, fontWeight: '700', color: Colors.textSecondary },
  archivedName: { fontSize: 15, fontWeight: '700', color: Colors.textSecondary },
  archivedBalance: { fontSize: 15, fontWeight: '700', color: Colors.textSecondary },
});
