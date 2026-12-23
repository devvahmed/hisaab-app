import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';

interface BalanceCardProps {
  totalBaqaya?: string;
  percentageChange?: string;
  customerCount?: number;
  todayDueAmount?: string;
  lateDueAmount?: string;
}

export function BalanceCard({
  totalBaqaya = 'Rs 0',
  percentageChange,
  customerCount = 0,
  todayDueAmount = 'Rs 0',
  lateDueAmount = 'Rs 0',
}: BalanceCardProps) {
  const { t } = useLanguage();

  return (
    <View style={styles.card}>
      {/* Top Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleGroup}>
          <View style={styles.iconCircle}>
            <Ionicons name="wallet-outline" size={18} color={Colors.primary} />
          </View>
          <Text style={styles.cardTitle}>{t.totalBaqayaTitle}</Text>
        </View>

        <View style={styles.customerPill}>
          <View style={styles.greenDot} />
          <Text style={styles.customerPillText}>
            {t.customerCountLabel(customerCount)}
          </Text>
        </View>
      </View>

      {/* Main Metric */}
      <View style={styles.metricSection}>
        <Text style={styles.metricLabel}>{t.totalReceivablesLabel}</Text>
        <View style={styles.amountRow}>
          <Text style={styles.amountText}>{totalBaqaya}</Text>
          {percentageChange ? (
            <View style={styles.trendBadge}>
              <Ionicons name="trending-up" size={15} color={Colors.primary} />
              <Text style={styles.trendText}>{percentageChange}</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Quick Ledger Mini Status Grid */}
      <View style={styles.gridRow}>
        {/* Today Due Card */}
        <View style={styles.miniCard}>
          <View style={styles.miniIconCircle}>
            <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
          </View>
          <View style={styles.miniTextCol}>
            <Text style={styles.miniLabel} numberOfLines={1}>
              {t.todayDueLabel}
            </Text>
            <Text style={styles.miniValuePrimary}>{todayDueAmount}</Text>
          </View>
        </View>

        {/* Late Due Card */}
        <View style={styles.miniCard}>
          <View style={styles.miniIconCircleAlert}>
            <Ionicons name="alert-circle-outline" size={18} color={Colors.alertRed} />
          </View>
          <View style={styles.miniTextCol}>
            <Text style={styles.miniLabel} numberOfLines={1}>
              {t.lateDueLabel}
            </Text>
            <Text style={styles.miniValueAlert}>{lateDueAmount}</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.cardBackground,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 16,
    elevation: 2,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
  },
  customerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.white,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Layout.borderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.primary,
  },
  customerPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  metricSection: {
    gap: 2,
  },
  metricLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
  },
  amountText: {
    fontSize: 30,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: -0.5,
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  trendText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniCard: {
    flex: 1,
    backgroundColor: Colors.white,
    borderRadius: 14,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  miniIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniIconCircleAlert: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.alertTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniTextCol: {
    flex: 1,
  },
  miniLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
    marginBottom: 2,
  },
  miniValuePrimary: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  miniValueAlert: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.alertRed,
  },
});
