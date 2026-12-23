import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { Language, TranslationDictionary } from '@/i18n/translations';

export interface DueCustomerItem {
  id: string;
  name: Record<Language, string>;
  subtitle?: string;
  categoryKey?: (t: TranslationDictionary) => string;
  amount: string;
  avatarLetter: Record<Language, string>;
  type: 'due_today' | 'overdue';
  daysLateCount?: number;
}

interface DueRowProps {
  data: DueCustomerItem;
  onPress?: () => void;
  onActionPress?: () => void;
}

export function DueRow({ data, onPress, onActionPress }: DueRowProps) {
  const { language, t } = useLanguage();
  const isOverdue = data.type === 'overdue';

  const customerName = data.name[language] || data.name.roman || data.name.en;
  const avatarLetter = data.avatarLetter[language] || data.avatarLetter.roman || data.avatarLetter.en;
  const categoryText = data.subtitle ?? (data.categoryKey ? data.categoryKey(t) : '');

  return (
    <View
      style={[
        styles.container,
        isOverdue ? styles.containerOverdue : styles.containerNormal,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={customerName}
        style={({ pressed }) => [styles.leftCol, pressed && styles.pressed]}
        onPress={onPress}
      >
        {/* Localized Avatar */}
        <View
          style={[
            styles.avatar,
            isOverdue ? styles.avatarOverdue : styles.avatarNormal,
          ]}
        >
          <Text
            style={[
              styles.avatarText,
              isOverdue ? styles.avatarTextOverdue : styles.avatarTextNormal,
            ]}
          >
            {avatarLetter}
          </Text>
        </View>

        {/* Customer Information in Active Language Only */}
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.nameText} numberOfLines={1}>
              {customerName}
            </Text>
            {isOverdue && data.daysLateCount && (
              <View style={styles.daysLateBadge}>
                <Text style={styles.daysLateText}>
                  {t.daysLateLabel(data.daysLateCount)}
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.subText} numberOfLines={1}>
            {categoryText}
          </Text>

          <Text
            style={[
              styles.amountText,
              isOverdue ? styles.amountTextOverdue : styles.amountTextNormal,
            ]}
          >
            {isOverdue
              ? `${data.amount} • ${t.daysLateLabel(data.daysLateCount ?? 1)}`
              : `${data.amount} ${t.dueStatusSuffix}`}
          </Text>
        </View>
      </Pressable>

      {/* Action Button */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={isOverdue ? t.callBtnLabel : t.remindBtnLabel}
        style={({ pressed }) => [
          styles.actionBtn,
          isOverdue ? styles.actionBtnOverdue : styles.actionBtnNormal,
          pressed && styles.btnPressed,
        ]}
        onPress={onActionPress}
      >
        <Ionicons
          name={isOverdue ? 'call-outline' : 'chatbubble-ellipses-outline'}
          size={15}
          color={isOverdue ? Colors.white : Colors.primary}
        />
        <Text
          style={[
            styles.actionBtnText,
            isOverdue
              ? styles.actionBtnTextOverdue
              : styles.actionBtnTextNormal,
          ]}
          numberOfLines={1}
        >
          {isOverdue ? t.callBtnLabel : t.remindBtnLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 20,
    padding: 12,
    minHeight: Layout.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
  },
  containerNormal: {
    backgroundColor: Colors.cardBackground,
    borderColor: Colors.border,
  },
  containerOverdue: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  pressed: {
    opacity: 0.95,
  },
  leftCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarNormal: {
    backgroundColor: Colors.primaryFixed,
  },
  avatarOverdue: {
    backgroundColor: Colors.alertTint,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
  },
  avatarTextNormal: {
    color: Colors.primary,
  },
  avatarTextOverdue: {
    color: Colors.alertRed,
  },
  infoCol: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  nameText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.text,
    flexShrink: 1,
  },
  daysLateBadge: {
    backgroundColor: Colors.alertRed,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: Layout.borderRadius.full,
    flexShrink: 0,
  },
  daysLateText: {
    color: Colors.white,
    fontSize: 9,
    fontWeight: '700',
  },
  subText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  amountText: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 1,
  },
  amountTextNormal: {
    color: Colors.primary,
  },
  amountTextOverdue: {
    color: Colors.alertRed,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Layout.borderRadius.full,
    minHeight: Layout.minLinkTarget,
    flexShrink: 0,
  },
  actionBtnNormal: {
    backgroundColor: Colors.primaryFixed,
  },
  actionBtnOverdue: {
    backgroundColor: Colors.alertRed,
  },
  btnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  actionBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  actionBtnTextNormal: {
    color: Colors.primary,
  },
  actionBtnTextOverdue: {
    color: Colors.white,
  },
});
