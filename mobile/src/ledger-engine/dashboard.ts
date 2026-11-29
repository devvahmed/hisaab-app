import { assertValidIsoDate, diffDaysIso } from './dates';
import { getBalance } from './entries';
import { getInstallmentStatus } from './installments';
import {
  DueInstallmentItem,
  DueListResult,
  InstallmentStatus,
  LedgerEntry,
  PlanWithInstallments,
} from './types';

function collectInstallmentsByStatus(
  plans: readonly PlanWithInstallments[],
  today: string,
  targetStatus: Extract<InstallmentStatus, 'due' | 'overdue'>
): DueListResult {
  const validToday = assertValidIsoDate(today, 'today');
  const items: DueInstallmentItem[] = [];
  let totalPaisa = 0;

  for (const { plan, installments } of plans) {
    for (const inst of installments) {
      const computedStatus = getInstallmentStatus(inst, validToday);
      if (computedStatus !== targetStatus) continue;

      const remainingPaisa = inst.amountPaisa - inst.paidPaisa;
      const daysOverdue = targetStatus === 'overdue'
        ? diffDaysIso(inst.dueDate, validToday)
        : 0;

      totalPaisa += remainingPaisa;
      items.push(
        Object.freeze({
          customerId: plan.customerId,
          planId: plan.id,
          installment: Object.freeze({ ...inst, status: computedStatus }),
          remainingPaisa,
          daysOverdue,
        })
      );
    }
  }

  if (targetStatus === 'overdue') {
    items.sort((a, b) => {
      if (b.daysOverdue !== a.daysOverdue) {
        return b.daysOverdue - a.daysOverdue;
      }
      if (b.remainingPaisa !== a.remainingPaisa) {
        return b.remainingPaisa - a.remainingPaisa;
      }
      return a.installment.seq - b.installment.seq;
    });
  } else {
    items.sort((a, b) => b.remainingPaisa - a.remainingPaisa);
  }

  return Object.freeze({
    items: Object.freeze(items),
    totalPaisa,
  });
}

/** Return installments due on `today` alongside the total amount due today (FR-21). */
export function getDueToday(
  plans: readonly PlanWithInstallments[],
  today: string
): DueListResult {
  return collectInstallmentsByStatus(plans, today, 'due');
}

/**
 * Return overdue installments sorted by days overdue descending (largest first),
 * alongside total overdue remaining paisa (FR-21).
 */
export function getOverdue(
  plans: readonly PlanWithInstallments[],
  today: string
): DueListResult {
  return collectInstallmentsByStatus(plans, today, 'overdue');
}

/**
 * Compute shop-wide total outstanding paisa by summing every customer's balance.
 * Always equals the sum of all individual customer balances (FR-21, US-14).
 */
export function getTotalOutstanding(allEntries: readonly LedgerEntry[]): number {
  const customerIds = new Set<string>();
  for (const entry of allEntries) {
    customerIds.add(entry.customerId);
  }

  let total = 0;
  for (const customerId of customerIds) {
    total += getBalance(allEntries, customerId);
  }
  return total;
}
