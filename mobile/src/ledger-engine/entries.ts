import { assertValidIsoDate } from './dates';
import { assertPositiveIntPaisa } from './money';
import {
  AdjustmentDirection,
  AuditRecord,
  EntrySource,
  LedgerEntry,
  LedgerError,
} from './types';

function assertNonEmptyId(value: string, field: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new LedgerError('INVALID_INPUT', `${field} must be a non-empty string`, field);
  }
  return trimmed;
}

function freezeEntry(entry: LedgerEntry): LedgerEntry {
  return Object.freeze({ ...entry });
}

function freezeAudit(record: AuditRecord): AuditRecord {
  return Object.freeze({ ...record });
}

function signedEntryDelta(entry: LedgerEntry): number {
  switch (entry.type) {
    case 'credit_sale':
      return entry.amountPaisa;
    case 'payment':
      return -entry.amountPaisa;
    case 'adjustment':
      return entry.direction === 'decrease' ? -entry.amountPaisa : entry.amountPaisa;
    case 'reversal':
      return 0;
  }
}

/**
 * Derive current balance in integer paisa from immutable ledger entries (FR-07):
 * balance = credit_sale - payment + adjustment (excluding entries cancelled by a reversal).
 */
export function getBalance(entries: readonly LedgerEntry[], customerId?: string): number {
  const scoped = customerId !== undefined
    ? entries.filter((e) => e.customerId === customerId)
    : entries;

  const reversedIds = new Set<string>();
  for (const entry of scoped) {
    if (entry.type === 'reversal' && entry.reversesEntryId !== null) {
      reversedIds.add(entry.reversesEntryId);
    }
  }

  let balance = 0;
  for (const entry of scoped) {
    if (!reversedIds.has(entry.id)) {
      balance += signedEntryDelta(entry);
    }
  }
  return balance;
}

export interface CreateCreditSaleInput {
  id: string;
  customerId: string;
  amountPaisa: number;
  createdAt: string;
  planId?: string | null;
  note?: string;
  source?: EntrySource;
}

/** Create an immutable credit sale entry increasing customer balance (FR-06). */
export function createCreditSale(input: CreateCreditSaleInput): LedgerEntry {
  return freezeEntry({
    id: assertNonEmptyId(input.id, 'id'),
    customerId: assertNonEmptyId(input.customerId, 'customerId'),
    type: 'credit_sale',
    amountPaisa: assertPositiveIntPaisa(input.amountPaisa),
    planId: input.planId ?? null,
    reversesEntryId: null,
    note: input.note ?? '',
    source: input.source ?? 'manual',
    createdAt: assertValidIsoDate(input.createdAt, 'createdAt'),
  });
}

export interface CreatePaymentInput {
  id: string;
  customerId: string;
  amountPaisa: number;
  createdAt: string;
  currentEntries: readonly LedgerEntry[];
  planId?: string | null;
  note?: string;
  source?: EntrySource;
}

/**
 * Create an immutable payment entry decreasing balance (FR-06, US-09).
 * Rejects amount <= 0 (INVALID_AMOUNT) and payments exceeding balance (AMOUNT_EXCEEDS_BALANCE).
 */
export function createPayment(input: CreatePaymentInput): LedgerEntry {
  const customerId = assertNonEmptyId(input.customerId, 'customerId');
  const amountPaisa = assertPositiveIntPaisa(input.amountPaisa);
  const createdAt = assertValidIsoDate(input.createdAt, 'createdAt');
  const currentBalance = getBalance(input.currentEntries, customerId);

  if (amountPaisa > currentBalance) {
    throw new LedgerError(
      'AMOUNT_EXCEEDS_BALANCE',
      'Payment is more than the remaining balance',
      'amountPaisa'
    );
  }

  return freezeEntry({
    id: assertNonEmptyId(input.id, 'id'),
    customerId,
    type: 'payment',
    amountPaisa,
    planId: input.planId ?? null,
    reversesEntryId: null,
    note: input.note ?? '',
    source: input.source ?? 'manual',
    createdAt,
  });
}

export interface CreateAdjustmentInput {
  id: string;
  customerId: string;
  amountPaisa: number;
  direction: AdjustmentDirection;
  createdAt: string;
  planId?: string | null;
  note?: string;
  source?: EntrySource;
}

/** Create an immutable balance adjustment entry with explicit increase/decrease direction (FR-06, FR-07). */
export function createAdjustment(input: CreateAdjustmentInput): LedgerEntry {
  if (input.direction !== 'increase' && input.direction !== 'decrease') {
    throw new LedgerError(
      'INVALID_ADJUSTMENT_DIRECTION',
      'Adjustment direction must be "increase" or "decrease"',
      'direction'
    );
  }

  return freezeEntry({
    id: assertNonEmptyId(input.id, 'id'),
    customerId: assertNonEmptyId(input.customerId, 'customerId'),
    type: 'adjustment',
    direction: input.direction,
    amountPaisa: assertPositiveIntPaisa(input.amountPaisa),
    planId: input.planId ?? null,
    reversesEntryId: null,
    note: input.note ?? '',
    source: input.source ?? 'manual',
    createdAt: assertValidIsoDate(input.createdAt, 'createdAt'),
  });
}

export interface ReverseEntryOptions {
  reversalId: string;
  auditId: string;
  createdAt: string;
  existingEntries?: readonly LedgerEntry[];
  note?: string;
  reason?: string;
  source?: EntrySource;
}

/**
 * Reverse an entry without modifying or deleting the original (FR-08).
 * Throws CANNOT_REVERSE_REVERSAL or ALREADY_REVERSED when invalid.
 */
export function reverseEntry(
  entry: LedgerEntry,
  options: ReverseEntryOptions
): { reversalEntry: LedgerEntry; auditRecord: AuditRecord } {
  if (entry.type === 'reversal') {
    throw new LedgerError(
      'CANNOT_REVERSE_REVERSAL',
      'Cannot reverse a reversal entry',
      'entry'
    );
  }

  const alreadyReversed = options.existingEntries?.some(
    (e) => e.type === 'reversal' && e.reversesEntryId === entry.id
  );
  if (alreadyReversed) {
    throw new LedgerError(
      'ALREADY_REVERSED',
      `Entry "${entry.id}" has already been reversed`,
      'entry'
    );
  }

  const reasonOrNote = options.reason ?? options.note;
  const createdAt = assertValidIsoDate(options.createdAt, 'createdAt');
  const reversalEntry = freezeEntry({
    id: assertNonEmptyId(options.reversalId, 'reversalId'),
    customerId: entry.customerId,
    type: 'reversal',
    amountPaisa: entry.amountPaisa,
    planId: entry.planId,
    reversesEntryId: entry.id,
    note: reasonOrNote ?? `Reversal of ${entry.id}`,
    source: options.source ?? entry.source,
    createdAt,
  });

  const auditRecord = freezeAudit({
    id: assertNonEmptyId(options.auditId, 'auditId'),
    action: 'reverse_entry',
    entityId: entry.id,
    before: Object.freeze({ ...entry }),
    after: Object.freeze({
      reversalEntryId: reversalEntry.id,
      reason: reasonOrNote ?? null,
    }),
    createdAt,
  });

  return { reversalEntry, auditRecord };
}

export interface EditEntryNewValues {
  newEntryId: string;
  amountPaisa?: number;
  direction?: AdjustmentDirection;
  planId?: string | null;
  note?: string;
  source?: EntrySource;
  createdAt?: string;
}

export interface EditEntryOptions {
  reversalId: string;
  auditId: string;
  createdAt: string;
  existingEntries?: readonly LedgerEntry[];
}

/**
 * Edit an immutable ledger entry by creating a reversal of the old entry,
 * a replacement corrected entry, and an AuditRecord snapshot (FR-08).
 */
export function editEntry(
  entry: LedgerEntry,
  newValues: EditEntryNewValues,
  options: EditEntryOptions
): { reversalEntry: LedgerEntry; newEntry: LedgerEntry; auditRecord: AuditRecord } {
  const createdAt = assertValidIsoDate(options.createdAt, 'createdAt');
  const { reversalEntry } = reverseEntry(entry, {
    reversalId: options.reversalId,
    auditId: `${options.auditId}_rev_internal`,
    createdAt,
    existingEntries: options.existingEntries,
    note: `Replaced by ${newValues.newEntryId}`,
    source: newValues.source ?? entry.source,
  });

  const nextAmount = newValues.amountPaisa ?? entry.amountPaisa;
  const nextCreatedAt = newValues.createdAt ?? entry.createdAt;
  const nextNote = newValues.note ?? entry.note;
  const nextSource = newValues.source ?? entry.source;
  const nextPlanId = newValues.planId !== undefined ? newValues.planId : entry.planId;

  let newEntry: LedgerEntry;
  if (entry.type === 'credit_sale') {
    newEntry = createCreditSale({
      id: newValues.newEntryId,
      customerId: entry.customerId,
      amountPaisa: nextAmount,
      createdAt: nextCreatedAt,
      planId: nextPlanId,
      note: nextNote,
      source: nextSource,
    });
  } else if (entry.type === 'payment') {
    const entriesAfterReversal = options.existingEntries
      ? [...options.existingEntries, reversalEntry]
      : undefined;

    if (entriesAfterReversal) {
      newEntry = createPayment({
        id: newValues.newEntryId,
        customerId: entry.customerId,
        amountPaisa: nextAmount,
        createdAt: nextCreatedAt,
        currentEntries: entriesAfterReversal,
        planId: nextPlanId,
        note: nextNote,
        source: nextSource,
      });
    } else {
      newEntry = freezeEntry({
        id: assertNonEmptyId(newValues.newEntryId, 'newEntryId'),
        customerId: entry.customerId,
        type: 'payment',
        amountPaisa: assertPositiveIntPaisa(nextAmount),
        planId: nextPlanId,
        reversesEntryId: null,
        note: nextNote,
        source: nextSource,
        createdAt: assertValidIsoDate(nextCreatedAt, 'createdAt'),
      });
    }
  } else {
    const nextDirection = newValues.direction ?? entry.direction;
    if (nextDirection !== 'increase' && nextDirection !== 'decrease') {
      throw new LedgerError(
        'INVALID_ADJUSTMENT_DIRECTION',
        'Adjustment direction must be "increase" or "decrease"',
        'direction'
      );
    }
    newEntry = createAdjustment({
      id: newValues.newEntryId,
      customerId: entry.customerId,
      amountPaisa: nextAmount,
      direction: nextDirection,
      createdAt: nextCreatedAt,
      planId: nextPlanId,
      note: nextNote,
      source: nextSource,
    });
  }

  const auditRecord = freezeAudit({
    id: assertNonEmptyId(options.auditId, 'auditId'),
    action: 'edit_entry',
    entityId: entry.id,
    before: Object.freeze({ ...entry }),
    after: Object.freeze({ ...newEntry }),
    createdAt,
  });

  return { reversalEntry, newEntry, auditRecord };
}
