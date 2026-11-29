/**
 * Pure domain types and error contracts for the Sbortix ledger engine.
 * All money values are exact integers in paisa (Rs 1 = 100 paisa).
 * All dates are ISO calendar strings "YYYY-MM-DD".
 */

export type EntryType = 'credit_sale' | 'payment' | 'adjustment' | 'reversal';
export type EntrySource = 'voice' | 'manual';
export type AdjustmentDirection = 'increase' | 'decrease';
export type PlanFrequency = 'weekly' | 'monthly' | 'custom';
export type PlanStatus = 'active' | 'completed';
export type InstallmentStatus = 'paid' | 'overdue' | 'due' | 'partly_paid' | 'upcoming';
export type AuditAction = 'reverse_entry' | 'edit_entry' | 'reschedule_installment';

export type LedgerErrorCode =
  | 'INVALID_AMOUNT'
  | 'AMOUNT_EXCEEDS_BALANCE'
  | 'INVALID_DATE'
  | 'INVALID_ADJUSTMENT_DIRECTION'
  | 'ALREADY_REVERSED'
  | 'CANNOT_REVERSE_REVERSAL'
  | 'INVALID_PLAN_PARAMS'
  | 'REASON_REQUIRED'
  | 'INVALID_INPUT';

/** Typed validation/business-rule error raised by ledger engine operations. */
export class LedgerError extends Error {
  readonly code: LedgerErrorCode;
  readonly field?: string;

  constructor(code: LedgerErrorCode, message: string, field?: string) {
    super(message);
    this.name = 'LedgerError';
    this.code = code;
    this.field = field;
    Object.setPrototypeOf(this, LedgerError.prototype);
  }
}

export interface LedgerEntry {
  readonly id: string;
  readonly customerId: string;
  readonly type: EntryType;
  readonly direction?: AdjustmentDirection | null;
  readonly amountPaisa: number;
  readonly planId: string | null;
  readonly reversesEntryId: string | null;
  readonly note: string;
  readonly source: EntrySource;
  readonly createdAt: string;
}

export interface Plan {
  readonly id: string;
  readonly customerId: string;
  readonly totalPaisa: number;
  readonly advancePaisa: number;
  readonly count: number;
  readonly frequency: PlanFrequency;
  readonly customDay: number | null;
  readonly firstDueDate: string;
  readonly status: PlanStatus;
}

export interface Installment {
  readonly id: string;
  readonly planId: string;
  readonly seq: number;
  readonly dueDate: string;
  readonly amountPaisa: number;
  readonly paidPaisa: number;
  readonly status: InstallmentStatus;
}

export interface PaymentApplied {
  readonly entryId: string;
  readonly installmentId: string;
  readonly amountPaisa: number;
}

export interface AuditRecord {
  readonly id: string;
  readonly action: AuditAction;
  readonly entityId: string;
  readonly before: Record<string, unknown> | null;
  readonly after: Record<string, unknown> | null;
  readonly createdAt: string;
}

export interface PlanWithInstallments {
  readonly plan: Plan;
  readonly installments: readonly Installment[];
}

export interface DueInstallmentItem {
  readonly customerId: string;
  readonly planId: string;
  readonly installment: Installment;
  readonly remainingPaisa: number;
  readonly daysOverdue: number;
}

export interface DueListResult {
  readonly items: readonly DueInstallmentItem[];
  readonly totalPaisa: number;
}
