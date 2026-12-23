import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { showAlert } from '@/utils/platformAlert';
import { CustomerStorage, Customer } from '@/services/customerStorage';
import { LedgerEntryStorage, getTodayIso } from '@/services/ledgerEntryStorage';
import {
  getDueToday,
  getOverdue,
  getTotalOutstanding,
  paisaToRupees,
} from '@/ledger-engine';
import {
  HomeHeader,
  GreetingHeader,
  BalanceCard,
  DueRow,
  DueCustomerItem,
  VoiceTip,
  MicButton,
  VoiceDrawer,
} from '@/components';

interface HomeRowEntry {
  key: string;
  customer: Customer;
  dueItem: DueCustomerItem;
}

export default function HomeScreen() {
  const { t } = useLanguage();
  const router = useRouter();
  const [voiceDrawerVisible, setVoiceDrawerVisible] = useState(false);

  const [customerCount, setCustomerCount] = useState(0);
  const [totalBaqaya, setTotalBaqaya] = useState('Rs 0');
  const [todayDueAmount, setTodayDueAmount] = useState('Rs 0');
  const [lateDueAmount, setLateDueAmount] = useState('Rs 0');
  const [dueTodayRows, setDueTodayRows] = useState<HomeRowEntry[]>([]);
  const [overdueRows, setOverdueRows] = useState<HomeRowEntry[]>([]);

  const loadDashboard = useCallback(async () => {
    const customers = await CustomerStorage.getAll();
    const customerMap = new Map(customers.map((c) => [c.id, c]));
    const [allEntries, allPlans] = await Promise.all([
      LedgerEntryStorage.getAllEntries(),
      LedgerEntryStorage.getAllPlans(),
    ]);

    const today = getTodayIso();
    const totalPaisa = getTotalOutstanding(allEntries);
    const dueResult = getDueToday(allPlans, today);
    const overdueResult = getOverdue(allPlans, today);

    const buildRow = (
      item: (typeof dueResult.items)[number],
      type: 'due_today' | 'overdue',
    ): HomeRowEntry | null => {
      const cust = customerMap.get(item.customerId);
      if (!cust) return null;
      const initial = cust.name.trim().charAt(0).toUpperCase() || '?';
      return {
        key: item.installment.id,
        customer: cust,
        dueItem: {
          id: cust.id,
          name: { ur: cust.name, roman: cust.name, en: cust.name },
          subtitle: t.homeInstallmentLabel(item.installment.seq),
          amount: paisaToRupees(item.remainingPaisa),
          avatarLetter: { ur: initial, roman: initial, en: initial },
          type,
          daysLateCount: item.daysOverdue > 0 ? item.daysOverdue : undefined,
        },
      };
    };

    setCustomerCount(customers.length);
    setTotalBaqaya(paisaToRupees(totalPaisa));
    setTodayDueAmount(paisaToRupees(dueResult.totalPaisa));
    setLateDueAmount(paisaToRupees(overdueResult.totalPaisa));
    setDueTodayRows(
      dueResult.items
        .map((i) => buildRow(i, 'due_today'))
        .filter((r): r is HomeRowEntry => r !== null),
    );
    setOverdueRows(
      overdueResult.items
        .map((i) => buildRow(i, 'overdue'))
        .filter((r): r is HomeRowEntry => r !== null),
    );
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, [loadDashboard]),
  );

  const handleReminder = (row: HomeRowEntry) => {
    const digits = row.customer.phone.replace(/[^0-9]/g, '');
    const msg = encodeURIComponent(
      `Assalamualaikum ${row.customer.name}, aapki kist ${row.dueItem.amount} aaj wajib-ul-ada hai. Shukriya!`,
    );
    Linking.openURL(`https://wa.me/${digits}?text=${msg}`).catch(() =>
      showAlert(t.remindAlertTitle, t.remindAlertMsg(row.customer.name)),
    );
  };

  const handleCall = (row: HomeRowEntry) => {
    Linking.openURL(`tel:${row.customer.phone}`).catch(() =>
      showAlert(t.callAlertTitle, t.callAlertMsg(row.customer.name)),
    );
  };

  const handleConfirmVoiceEntry = () => {
    setVoiceDrawerVisible(false);
    showAlert(t.entrySavedTitle, t.entrySavedMsg);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Header */}
      <HomeHeader
        onNotificationPress={() =>
          showAlert(t.notificationsTitle, t.notificationsEmpty)
        }
        onProfilePress={() =>
          showAlert(t.profileTitle, t.storeName)
        }
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Store Greeting & Language Toggle */}
        <GreetingHeader />

        {/* Hero Balance Card */}
        <BalanceCard
          totalBaqaya={totalBaqaya}
          customerCount={customerCount}
          todayDueAmount={todayDueAmount}
          lateDueAmount={lateDueAmount}
        />

        {/* Section 1: Aaj Wasooli / Due Today */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleGroup}>
              <View style={styles.greenDot} />
              <Text style={styles.sectionTitlePrimary}>
                {t.dueTodaySectionTitle}
              </Text>
            </View>
            <View style={styles.countBadgeNormal}>
              <Text style={styles.countBadgeTextNormal}>
                {t.receiptsCountLabel(dueTodayRows.length)}
              </Text>
            </View>
          </View>

          <View style={styles.rowsList}>
            {dueTodayRows.length === 0 ? (
              <Text style={styles.emptySectionText}>{t.homeNoDueToday}</Text>
            ) : (
              dueTodayRows.map((row) => (
                <DueRow
                  key={row.key}
                  data={row.dueItem}
                  onPress={() =>
                    router.push({
                      pathname: '/customer-detail',
                      params: { id: row.customer.id },
                    } as never)
                  }
                  onActionPress={() => handleReminder(row)}
                />
              ))
            )}
          </View>
        </View>

        {/* Section 2: Late Hain / Overdue */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleGroup}>
              <View style={styles.redDot} />
              <Text style={styles.sectionTitleAlert}>
                {t.overdueSectionTitle}
              </Text>
            </View>
            <View style={styles.countBadgeAlert}>
              <Text style={styles.countBadgeTextAlert}>
                {t.overdueCountLabel(overdueRows.length)}
              </Text>
            </View>
          </View>

          <View style={styles.rowsList}>
            {overdueRows.length === 0 ? (
              <Text style={styles.emptySectionText}>{t.homeNoOverdue}</Text>
            ) : (
              overdueRows.map((row) => (
                <DueRow
                  key={row.key}
                  data={row.dueItem}
                  onPress={() =>
                    router.push({
                      pathname: '/customer-detail',
                      params: { id: row.customer.id },
                    } as never)
                  }
                  onActionPress={() => handleCall(row)}
                />
              ))
            )}
          </View>
        </View>

        {/* Quick Voice Tip Pill */}
        <VoiceTip />

        {/* Floating Voice Microphone Hero Action Button */}
        <MicButton onPress={() => router.push('/voice-recording')} />
      </ScrollView>

      {/* Interactive Voice Confirmation Drawer */}
      <VoiceDrawer
        visible={voiceDrawerVisible}
        onClose={() => setVoiceDrawerVisible(false)}
        onConfirm={handleConfirmVoiceEntry}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Layout.spacing.md,
    paddingTop: Layout.spacing.sm,
    paddingBottom: 120,
    gap: Layout.spacing.lg,
  },
  section: {
    gap: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  greenDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: Colors.primary,
  },
  redDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: Colors.alertRed,
  },
  sectionTitlePrimary: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  sectionTitleAlert: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.alertRed,
  },
  countBadgeNormal: {
    backgroundColor: Colors.secondaryContainer,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Layout.borderRadius.full,
  },
  countBadgeTextNormal: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  countBadgeAlert: {
    backgroundColor: Colors.alertTint,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Layout.borderRadius.full,
  },
  countBadgeTextAlert: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.alertRed,
  },
  rowsList: {
    gap: 10,
  },
  emptySectionText: {
    fontSize: 13,
    color: Colors.textSecondary,
    paddingVertical: 8,
  },
});
