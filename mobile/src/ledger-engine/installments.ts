import { assertValidIsoDate, generateScheduleDates } from './dates';
import { createCreditSale, createPayment } from './entries';
import { assertNonNegativeIntPaisa, assertPositiveIntPaisa } from './money';
import {
  AuditRecord,
  EntrySource,
  Installment,
  InstallmentStatus,
  LedgerEntry,
  LedgerError,
  PaymentApplied,
  Plan,
  PlanFrequency,
} from './types';

function freezeInstallment(inst: Installment): Installment {
  return Object.freeze({ ...inst });
}

/**
 * Derive installment status purely from dueDate, paidPaisa, amountPaisa and today (FR-12).
 * Overdue takes priority over partly_paid; paidPaisa stays untouched on the record.
 */
export function getInstallmentStatus(
  installment: Pick<Installment, 'dueDate' | 'amountPaisa' | 'paidPaisa'>,
  today: string
): InstallmentStatus {
  const validToday = assertValidIsoDate(today, 'today');
  const dueDate = assertValidIsoDate(installment.dueDate, 'dueDate');

  if (installment.paidPaisa >= installment.amountPaisa) {
    return 'paid';
  }
  if (dueDate < validToday) {
    return 'overdue';
  }
  if (dueDate === validToday) {
    return 'due';
  }
  if (installment.paidPaisa > 0) {
    return 'partly_paid';
  }
  return 'upcoming';
}

/**
 * Split (totalPaisa - advancePaisa) equally in integer paisa across `count` installments,
 * assigning any indivisible remainder to the FINAL installment (FR-10).
 * Invariant: sum(result) + advancePaisa === totalPaisa.
 */
export function splitInstallmentAmounts(
  totalPaisa: number,
  advancePaisa: number,
  count: number
): readonly number[] {
  assertPositiveIntPaisa(totalPaisa, 'totalPaisa');
  assertNonNegativeIntPaisa(advancePaisa, 'advancePaisa');

  if (advancePaisa > totalPaisa) {
    throw new LedgerError(
      'INVALID_PLAN_PARAMS',
      'advancePaisa cannot exceed totalPaisa',
      'advancePaisa'
    );
  }
  if (!Number.isSafeInteger(count) || count < 1) {
    throw new LedgerError(
      'INVALID_PLAN_PARAMS',
      'count must be an integer >= 1',
      'count'
    );
  }

  const remainingPaisa = totalPaisa - advancePaisa;
  const remainder = remainingPaisa % count;
  const baseInstallment = (remainingPaisa - remainder) / count;

  const amounts: number[] = [];
  for (let i = 0; i < count; i += 1) {
    amounts.push(i === count - 1 ? baseInstallment + remainder : baseInstallment);
  }
  return Object.freeze(amounts);
}

export interface CreatePlanInput {
  id: string;
  customerId: string;
  totalPaisa: number;
  advancePaisa: number;
  count: number;
  frequency: PlanFrequency;
  firstDueDate: string;
  customDay?: number | null;
  createdAt: string;
  note?: string;
  source?: EntrySource;
  creditSaleEntryId?: string;
  advanceEntryId?: string;
}

/**
 * Create a full installment plan along with its credit_sale ledger entry, optional advance
 * payment ledger entry, and computed installment schedule (FR-09, FR-10).
 */
export function createPlan(input: CreatePlanInput): {
  plan: Plan;
  creditSaleEntry: LedgerEntry;
  advancePaymentEntry: LedgerEntry | null;
  installments: readonly Installment[];
} {
  const planId = input.id.trim();
  const customerId = input.customerId.trim();
  if (!planId || !customerId) {
    throw new LedgerError('INVALID_INPUT', 'id and customerId are required');
  }

  const createdAt = assertValidIsoDate(input.createdAt, 'createdAt');
  const firstDueDate = assertValidIsoDate(input.firstDueDate, 'firstDueDate');
  const amounts = splitInstallmentAmounts(input.totalPaisa, input.advancePaisa, input.count);
  const dueDates = generateScheduleDates(
    firstDueDate,
    input.count,
    input.frequency,
    input.customDay
  );

  const creditSaleEntry = createCreditSale({
    id: input.creditSaleEntryId ?? `${planId}_sale`,
    customerId,
    amountPaisa: input.totalPaisa,
    createdAt,
    planId,
    note: input.note ?? '',
    source: input.source ?? 'manual',
  });

  const advancePaymentEntry = input.advancePaisa > 0
    ? createPayment({
        id: input.advanceEntryId ?? `${planId}_adv`,
        customerId,
        amountPaisa: input.advancePaisa,
        createdAt,
        currentEntries: [creditSaleEntry],
        planId,
        note: input.note ? `${input.note} (Advance)` : 'Advance payment',
        source: input.source ?? 'manual',
      })
    : null;

  const installments: Installment[] = dueDates.map((dueDate, idx) => {
    const seq = idx + 1;
    const base: Installment = {
      id: `${planId}_inst_${seq}`,
      planId,
      seq,
      dueDate,
      amountPaisa: amounts[idx],
      paidPaisa: 0,
      status: 'upcoming',
    };
    return freezeInstallment({
      ...base,
      status: getInstallmentStatus(base, createdAt),
    });
  });

  const allSettled = installments.every((i) => i.status === 'paid');
  const plan: Plan = Object.freeze({
    id: planId,
    customerId,
    totalPaisa: input.totalPaisa,
    advancePaisa: input.advancePaisa,
    count: input.count,
    frequency: input.frequency,
    customDay: input.frequency === 'custom' ? (input.customDay ?? null) : null,
    firstDueDate,
    status: allSettled ? 'completed' : 'active',
  });

  return {
    plan,
    creditSaleEntry,
    advancePaymentEntry,
    installments: Object.freeze(installments),
  };
}

export interface ApplyPaymentOptions {
  entryId?: string;
  today?: string;
}

/**
 * Allocate a payment across installments oldest unpaid first (FR-11).
 * Leaves partial payments with visible paidPaisa and returns updated installments
 * alongside payments_applied records without mutating input data.
 */
export function applyPayment(
  installments: readonly Installment[],
  amountPaisa: number,
  options: ApplyPaymentOptions = {}
): {
  installments: readonly Installment[];
  payments_applied: readonly PaymentApplied[];
  unallocatedPaisa: number;
} {
  assertPositiveIntPaisa(amountPaisa, 'amountPaisa');
  if (options.today !== undefined) {
    assertValidIsoDate(options.today, 'today');
  }

  const entryId = options.entryId ?? 'unlinked_payment';
  const unpaidOrdered = installments
    .filter((inst) => inst.paidPaisa < inst.amountPaisa)
    .slice()
    .sort((a, b) => {
      const dateCmp = a.dueDate.localeCompare(b.dueDate);
      return dateCmp !== 0 ? dateCmp : a.seq - b.seq;
    });

  let remaining = amountPaisa;
  const deltaById = new Map<string, number>();
  const paymentsApplied: PaymentApplied[] = [];

  for (const inst of unpaidOrdered) {
    if (remaining <= 0) break;
    const dueForInst = inst.amountPaisa - inst.paidPaisa;
    const toApply = Math.min(remaining, dueForInst);
    if (toApply > 0) {
      deltaById.set(inst.id, toApply);
      paymentsApplied.push(
        Object.freeze({
          entryId,
          installmentId: inst.id,
          amountPaisa: toApply,
        })
      );
      remaining -= toApply;
    }
  }

  const updated = installments.map((inst) => {
    const applied = deltaById.get(inst.id) ?? 0;
    const nextPaid = inst.paidPaisa + applied;
    let nextStatus: InstallmentStatus;

    if (options.today !== undefined) {
      nextStatus = getInstallmentStatus({ ...inst, paidPaisa: nextPaid }, options.today);
    } else if (nextPaid >= inst.amountPaisa) {
      nextStatus = 'paid';
    } else if (inst.status === 'overdue' || inst.status === 'due') {
      nextStatus = inst.status;
    } else if (nextPaid > 0) {
      nextStatus = 'partly_paid';
    } else {
      nextStatus = inst.status;
    }

    return freezeInstallment({
      ...inst,
      paidPaisa: nextPaid,
      status: nextStatus,
    });
  });

  return {
    installments: Object.freeze(updated),
    payments_applied: Object.freeze(paymentsApplied),
    unallocatedPaisa: remaining,
  };
}

export interface RescheduleInstallmentOptions {
  today?: string;
  auditId?: string;
  createdAt?: string;
}

/**
 * Reschedule a single installment dueDate with a mandatory reason note and AuditRecord (FR-13).
 */
export function rescheduleInstallment(
  installment: Installment,
  newDate: string,
  reason: string,
  options: RescheduleInstallmentOptions = {}
): { installment: Installment; auditRecord: AuditRecord } {
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    throw new LedgerError(
      'REASON_REQUIRED',
      'Reschedule reason is required',
      'reason'
    );
  }

  const validNewDate = assertValidIsoDate(newDate, 'newDate');
  const nextStatus = options.today !== undefined
    ? getInstallmentStatus({ ...installment, dueDate: validNewDate }, options.today)
    : installment.status;

  const updated = freezeInstallment({
    ...installment,
    dueDate: validNewDate,
    status: nextStatus,
  });

  const auditCreatedAt = options.createdAt
    ? assertValidIsoDate(options.createdAt, 'createdAt')
    : options.today
      ? assertValidIsoDate(options.today, 'today')
      : validNewDate;

  const auditRecord: AuditRecord = Object.freeze({
    id: options.auditId ?? `audit_resched_${installment.id}_${validNewDate}`,
    action: 'reschedule_installment',
    entityId: installment.id,
    before: Object.freeze({ dueDate: installment.dueDate, status: installment.status }),
    after: Object.freeze({
      dueDate: updated.dueDate,
      status: updated.status,
      reason: trimmedReason,
    }),
    createdAt: auditCreatedAt,
  });

  return { installment: updated, auditRecord };
}
