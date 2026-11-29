import { describe, it, expect } from '@jest/globals';
import {
  rupeesToPaisa,
  paisaToRupees,
  addDays,
  addMonthsClamped,
  diffDaysIso,
  getBalance,
  createCreditSale,
  createPayment,
  createAdjustment,
  reverseEntry,
  editEntry,
  splitInstallmentAmounts,
  createPlan,
  applyPayment,
  getInstallmentStatus,
  rescheduleInstallment,
  getDueToday,
  getOverdue,
  getTotalOutstanding,
  LedgerError,
  type LedgerEntry,
  type Installment,
} from '../index';

describe('Money & conversion helpers (integer paisa)', () => {
  it('converts integer and string rupees to exact integer paisa without float errors', () => {
    expect(rupeesToPaisa(20000)).toBe(2_000_000);
    expect(rupeesToPaisa('19.99')).toBe(1999);
    expect(rupeesToPaisa(19.99)).toBe(1999);
    expect(rupeesToPaisa('20,000.5')).toBe(2_000_050);
    expect(rupeesToPaisa('-150.25')).toBe(-15025);
    expect(rupeesToPaisa(0)).toBe(0);
  });

  it('rejects invalid rupee strings or >2 decimals', () => {
    expect(() => rupeesToPaisa('10.123')).toThrow(LedgerError);
    expect(() => rupeesToPaisa('abc')).toThrow(LedgerError);
    expect(() => rupeesToPaisa(Number.NaN)).toThrow(LedgerError);
    expect(() => rupeesToPaisa(Number.POSITIVE_INFINITY)).toThrow(LedgerError);
  });

  it('formats integer paisa for display with thousands separators', () => {
    expect(paisaToRupees(2_000_000)).toBe('Rs 20,000');
    expect(paisaToRupees(500_000)).toBe('Rs 5,000');
    expect(paisaToRupees(333_334)).toBe('Rs 3,333.34');
    expect(paisaToRupees(105)).toBe('Rs 1.05');
    expect(paisaToRupees(-50_000)).toBe('-Rs 500');
    expect(paisaToRupees(1_500_000, { includeSymbol: false })).toBe('15,000');
    expect(() => paisaToRupees(12.5)).toThrow(LedgerError);
  });
});

describe('Date math & calendar rules', () => {
  it('clamps 31 Jan to 28 Feb in a normal year and preserves day 31 in March', () => {
    expect(addMonthsClamped('2025-01-31', 1)).toBe('2025-02-28');
    expect(addMonthsClamped('2025-01-31', 2)).toBe('2025-03-31');
    expect(addMonthsClamped('2025-01-31', 3)).toBe('2025-04-30');
  });

  it('clamps 31 Jan to 29 Feb in a leap year', () => {
    expect(addMonthsClamped('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsClamped('2000-01-31', 1)).toBe('2000-02-29');
    expect(addMonthsClamped('2100-01-31', 1)).toBe('2100-02-28');
  });

  it('adds days and calculates exact day difference without timezone drift', () => {
    expect(addDays('2026-01-29', 7)).toBe('2026-02-05');
    expect(diffDaysIso('2026-02-25', '2026-03-02')).toBe(5);
    expect(() => addDays('2025-02-29', 1)).toThrow(LedgerError);
    expect(() => addDays('not-a-date', 1)).toThrow(LedgerError);
  });
});

describe('Balance & immutable ledger entries (FR-06, FR-07, US-09)', () => {
  it('computes balance = credit_sale - payment + adjustment across entries', () => {
    const sale = createCreditSale({
      id: 'e1',
      customerId: 'c1',
      amountPaisa: 2_000_000, // Rs 20,000
      createdAt: '2026-01-01',
      note: 'Phone',
      source: 'voice',
    });
    const pay = createPayment({
      id: 'e2',
      customerId: 'c1',
      amountPaisa: 500_000, // Rs 5,000
      currentEntries: [sale],
      createdAt: '2026-01-02',
    });
    const adjPlus = createAdjustment({
      id: 'e3',
      customerId: 'c1',
      amountPaisa: 100_000, // +Rs 1,000
      direction: 'increase',
      createdAt: '2026-01-03',
      note: 'Charger added',
    });
    const adjMinus = createAdjustment({
      id: 'e4',
      customerId: 'c1',
      amountPaisa: 25_000, // -Rs 250
      direction: 'decrease',
      createdAt: '2026-01-04',
      note: 'Discount',
    });

    const entries = [sale, pay, adjPlus, adjMinus];
    expect(getBalance(entries)).toBe(1_575_000);
    expect(getBalance(entries, 'c1')).toBe(1_575_000);
    expect(getBalance(entries, 'other')).toBe(0);
  });

  it('rejects payment larger than current balance with AMOUNT_EXCEEDS_BALANCE', () => {
    const sale = createCreditSale({
      id: 'e1',
      customerId: 'c1',
      amountPaisa: 1_000_000,
      createdAt: '2026-01-01',
    });

    expect(() =>
      createPayment({
        id: 'e2',
        customerId: 'c1',
        amountPaisa: 1_000_001,
        currentEntries: [sale],
        createdAt: '2026-01-02',
      })
    ).toThrow(expect.objectContaining({ code: 'AMOUNT_EXCEEDS_BALANCE' }));
  });

  it('rejects amount <= 0 and non-integer float amounts', () => {
    expect(() =>
      createCreditSale({
        id: 'e1',
        customerId: 'c1',
        amountPaisa: 0,
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_AMOUNT' }));

    expect(() =>
      createCreditSale({
        id: 'e2',
        customerId: 'c1',
        amountPaisa: -500,
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_AMOUNT' }));

    expect(() =>
      createCreditSale({
        id: 'e3',
        customerId: 'c1',
        amountPaisa: 100.5,
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_AMOUNT' }));

    expect(() =>
      createPayment({
        id: 'p1',
        customerId: 'c1',
        amountPaisa: 0,
        currentEntries: [],
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_AMOUNT' }));

    expect(() =>
      createAdjustment({
        id: 'a1',
        customerId: 'c1',
        amountPaisa: -10,
        direction: 'increase',
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_AMOUNT' }));
  });
});

describe('Reversal & Edit = Reversal + New Entry (FR-08)', () => {
  it('reverses an entry without mutating original and restores previous balance exactly', () => {
    const sale = createCreditSale({
      id: 'e1',
      customerId: 'c1',
      amountPaisa: 2_000_000,
      createdAt: '2026-01-01',
    });
    const pay = createPayment({
      id: 'e2',
      customerId: 'c1',
      amountPaisa: 500_000,
      currentEntries: [sale],
      createdAt: '2026-01-02',
    });

    const beforeReverseBalance = getBalance([sale, pay]);
    expect(beforeReverseBalance).toBe(1_500_000);

    const { reversalEntry, auditRecord } = reverseEntry(pay, {
      reversalId: 'rev_e2',
      auditId: 'aud_1',
      createdAt: '2026-01-03',
      existingEntries: [sale, pay],
      reason: 'Wrong payment',
    });

    expect(pay.amountPaisa).toBe(500_000);
    expect(pay.type).toBe('payment');
    expect(reversalEntry.type).toBe('reversal');
    expect(reversalEntry.reversesEntryId).toBe('e2');
    expect(auditRecord.action).toBe('reverse_entry');
    expect(auditRecord.entityId).toBe('e2');

    const restoredBalance = getBalance([sale, pay, reversalEntry]);
    expect(restoredBalance).toBe(2_000_000);
  });

  it('prevents reversing an already reversed entry or reversing a reversal', () => {
    const sale = createCreditSale({
      id: 'e1',
      customerId: 'c1',
      amountPaisa: 500_000,
      createdAt: '2026-01-01',
    });
    const { reversalEntry } = reverseEntry(sale, {
      reversalId: 'rev_e1',
      auditId: 'aud_1',
      createdAt: '2026-01-02',
      existingEntries: [sale],
    });

    expect(() =>
      reverseEntry(sale, {
        reversalId: 'rev_e1_again',
        auditId: 'aud_2',
        createdAt: '2026-01-03',
        existingEntries: [sale, reversalEntry],
      })
    ).toThrow(expect.objectContaining({ code: 'ALREADY_REVERSED' }));

    expect(() =>
      reverseEntry(reversalEntry, {
        reversalId: 'rev_of_rev',
        auditId: 'aud_3',
        createdAt: '2026-01-03',
        existingEntries: [sale, reversalEntry],
      })
    ).toThrow(expect.objectContaining({ code: 'CANNOT_REVERSE_REVERSAL' }));
  });

  it('editEntry returns reversal + new entry + audit record while keeping original untouched', () => {
    const original = createCreditSale({
      id: 'e1',
      customerId: 'c1',
      amountPaisa: 2_000_000,
      createdAt: '2026-01-01',
      note: 'Wrong total',
      source: 'voice',
    });

    const originalSnapshot: LedgerEntry = { ...original };

    const { reversalEntry, newEntry, auditRecord } = editEntry(
      original,
      {
        newEntryId: 'e1_v2',
        amountPaisa: 1_800_000,
        note: 'Corrected total',
        source: 'manual',
      },
      {
        reversalId: 'rev_e1',
        auditId: 'aud_edit_1',
        createdAt: '2026-01-02',
        existingEntries: [original],
      }
    );

    expect(original).toEqual(originalSnapshot);
    expect(reversalEntry.reversesEntryId).toBe('e1');
    expect(newEntry.id).toBe('e1_v2');
    expect(newEntry.amountPaisa).toBe(1_800_000);
    expect(newEntry.type).toBe('credit_sale');
    expect(auditRecord.action).toBe('edit_entry');
    expect(auditRecord.entityId).toBe('e1');

    expect(getBalance([original, reversalEntry, newEntry])).toBe(1_800_000);
  });

  it('blocks editEntry when edited payment exceeds balance after reversal', () => {
    const sale = createCreditSale({
      id: 's1',
      customerId: 'c1',
      amountPaisa: 1_000_000,
      createdAt: '2026-01-01',
    });
    const pay = createPayment({
      id: 'p1',
      customerId: 'c1',
      amountPaisa: 300_000,
      currentEntries: [sale],
      createdAt: '2026-01-02',
    });

    expect(() =>
      editEntry(
        pay,
        { newEntryId: 'p1_v2', amountPaisa: 1_100_000 },
        {
          reversalId: 'rev_p1',
          auditId: 'aud_edit_fail',
          createdAt: '2026-01-03',
          existingEntries: [sale, pay],
        }
      )
    ).toThrow(expect.objectContaining({ code: 'AMOUNT_EXCEEDS_BALANCE' }));
  });
});

describe('Plan Creation & Installment Split (FR-09, FR-10)', () => {
  it('20,000 total, 5,000 advance, 3 installments -> 5,000 each, sum exact', () => {
    const result = createPlan({
      id: 'plan_1',
      customerId: 'c1',
      totalPaisa: rupeesToPaisa(20000),
      advancePaisa: rupeesToPaisa(5000),
      count: 3,
      frequency: 'monthly',
      firstDueDate: '2026-02-01',
      createdAt: '2026-01-01',
      note: 'Phone plan',
      source: 'voice',
    });

    expect(result.creditSaleEntry.type).toBe('credit_sale');
    expect(result.creditSaleEntry.amountPaisa).toBe(2_000_000);
    expect(result.advancePaymentEntry).not.toBeNull();
    expect(result.advancePaymentEntry?.amountPaisa).toBe(500_000);

    const amounts = result.installments.map((i) => i.amountPaisa);
    expect(amounts).toEqual([500_000, 500_000, 500_000]);
    const sumInstallments = amounts.reduce((a, b) => a + b, 0);
    expect(sumInstallments + result.plan.advancePaisa).toBe(result.plan.totalPaisa);

    const entries = [
      result.creditSaleEntry,
      ...(result.advancePaymentEntry ? [result.advancePaymentEntry] : []),
    ];
    expect(getBalance(entries)).toBe(1_500_000);
  });

  it('10,000 remaining, 3 installments -> 3,333 + 3,333 + 3,334 (remainder on last)', () => {
    expect(splitInstallmentAmounts(10_000, 0, 3)).toEqual([3333, 3333, 3334]);
    expect(splitInstallmentAmounts(rupeesToPaisa(10000), 0, 3)).toEqual([
      333_333,
      333_333,
      333_334,
    ]);
  });

  it('PRD remainder rule: 20,000 total, 5,000 advance, 4 or 7 installments matches exact paisa', () => {
    const plan7 = createPlan({
      id: 'plan_7',
      customerId: 'c1',
      totalPaisa: rupeesToPaisa(20000),
      advancePaisa: rupeesToPaisa(5000),
      count: 7,
      frequency: 'monthly',
      firstDueDate: '2026-01-31',
      createdAt: '2026-01-01',
    });

    const amounts = plan7.installments.map((i) => i.amountPaisa);
    // 1_500_000 / 7 = 214_285 remainder 5 -> last gets 214_290
    expect(amounts.slice(0, 6)).toEqual(Array(6).fill(214_285));
    expect(amounts[6]).toBe(214_290);
    expect(amounts.reduce((a, b) => a + b, 0) + plan7.plan.advancePaisa).toBe(
      plan7.plan.totalPaisa
    );
    // Verify 31 Jan -> 28 Feb -> 31 Mar schedule clamping
    expect(plan7.installments[0].dueDate).toBe('2026-01-31');
    expect(plan7.installments[1].dueDate).toBe('2026-02-28');
    expect(plan7.installments[2].dueDate).toBe('2026-03-31');
  });

  it('supports weekly, customDay, and 0 advance plans cleanly', () => {
    const weekly = createPlan({
      id: 'p_week',
      customerId: 'c2',
      totalPaisa: 300_000,
      advancePaisa: 0,
      count: 3,
      frequency: 'weekly',
      firstDueDate: '2026-01-10',
      createdAt: '2026-01-05',
    });
    expect(weekly.advancePaymentEntry).toBeNull();
    expect(weekly.installments.map((i) => i.dueDate)).toEqual([
      '2026-01-10',
      '2026-01-17',
      '2026-01-24',
    ]);

    const custom = createPlan({
      id: 'p_custom',
      customerId: 'c3',
      totalPaisa: 300_000,
      advancePaisa: 0,
      count: 3,
      frequency: 'custom',
      customDay: 5,
      firstDueDate: '2026-01-20',
      createdAt: '2026-01-01',
    });
    expect(custom.installments.map((i) => i.dueDate)).toEqual([
      '2026-02-05',
      '2026-03-05',
      '2026-04-05',
    ]);
  });

  it('validates advance <= total, count >= 1, total > 0, and customDay', () => {
    expect(() =>
      createPlan({
        id: 'bad1',
        customerId: 'c1',
        totalPaisa: 100_000,
        advancePaisa: 100_001,
        count: 2,
        frequency: 'monthly',
        firstDueDate: '2026-02-01',
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_PLAN_PARAMS' }));

    expect(() =>
      createPlan({
        id: 'bad2',
        customerId: 'c1',
        totalPaisa: 100_000,
        advancePaisa: 0,
        count: 0,
        frequency: 'monthly',
        firstDueDate: '2026-02-01',
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_PLAN_PARAMS' }));

    expect(() =>
      createPlan({
        id: 'bad3',
        customerId: 'c1',
        totalPaisa: 0,
        advancePaisa: 0,
        count: 2,
        frequency: 'monthly',
        firstDueDate: '2026-02-01',
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_AMOUNT' }));

    expect(() =>
      createPlan({
        id: 'bad4',
        customerId: 'c1',
        totalPaisa: 100_000,
        advancePaisa: 0,
        count: 2,
        frequency: 'custom',
        firstDueDate: '2026-02-01',
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_PLAN_PARAMS' }));
  });
});

describe('Payment allocation across installments (FR-11)', () => {
  it('fills oldest unpaid installment first and spreads partial payment cleanly', () => {
    const { installments } = createPlan({
      id: 'p1',
      customerId: 'c1',
      totalPaisa: rupeesToPaisa(15000),
      advancePaisa: 0,
      count: 3,
      frequency: 'monthly',
      firstDueDate: '2026-02-01',
      createdAt: '2026-01-01',
    });

    const snapshot = installments.map((i) => ({ ...i }));

    // Pay Rs 7,000 -> fills Inst 1 (Rs 5,000) + partial Rs 2,000 into Inst 2
    const step1 = applyPayment(installments, rupeesToPaisa(7000), {
      entryId: 'pay_1',
      today: '2026-01-15',
    });

    // Original array & items never mutated
    expect(installments).toEqual(snapshot);

    expect(step1.installments[0].paidPaisa).toBe(500_000);
    expect(step1.installments[0].status).toBe('paid');
    expect(step1.installments[1].paidPaisa).toBe(200_000);
    expect(step1.installments[1].amountPaisa - step1.installments[1].paidPaisa).toBe(300_000);
    expect(step1.installments[1].status).toBe('partly_paid');
    expect(step1.installments[2].paidPaisa).toBe(0);
    expect(step1.installments[2].status).toBe('upcoming');
    expect(step1.unallocatedPaisa).toBe(0);
    expect(step1.payments_applied).toEqual([
      { entryId: 'pay_1', installmentId: installments[0].id, amountPaisa: 500_000 },
      { entryId: 'pay_1', installmentId: installments[1].id, amountPaisa: 200_000 },
    ]);

    // Second payment of Rs 5,000 -> finishes remaining Rs 3,000 of Inst 2 and puts Rs 2,000 into Inst 3
    const step2 = applyPayment(step1.installments, rupeesToPaisa(5000), {
      entryId: 'pay_2',
      today: '2026-02-10',
    });
    expect(step2.installments[1].status).toBe('paid');
    expect(step2.installments[2].paidPaisa).toBe(200_000);
    expect(step2.installments[2].status).toBe('partly_paid');
    expect(step2.payments_applied).toEqual([
      { entryId: 'pay_2', installmentId: installments[1].id, amountPaisa: 300_000 },
      { entryId: 'pay_2', installmentId: installments[2].id, amountPaisa: 200_000 },
    ]);
  });
});

describe('Installment Status rules (FR-12)', () => {
  const makeInst = (overrides: Partial<Installment>): Installment => ({
    id: 'i1',
    planId: 'p1',
    seq: 1,
    dueDate: '2026-02-15',
    amountPaisa: 500_000,
    paidPaisa: 0,
    status: 'upcoming',
    ...overrides,
  });

  it('computes all 5 states accurately', () => {
    expect(getInstallmentStatus(makeInst({ paidPaisa: 500_000, dueDate: '2026-02-01' }), '2026-02-15')).toBe('paid');
    expect(getInstallmentStatus(makeInst({ paidPaisa: 0, dueDate: '2026-02-14' }), '2026-02-15')).toBe('overdue');
    expect(getInstallmentStatus(makeInst({ paidPaisa: 0, dueDate: '2026-02-15' }), '2026-02-15')).toBe('due');
    expect(getInstallmentStatus(makeInst({ paidPaisa: 200_000, dueDate: '2026-02-20' }), '2026-02-15')).toBe('partly_paid');
    expect(getInstallmentStatus(makeInst({ paidPaisa: 0, dueDate: '2026-02-20' }), '2026-02-15')).toBe('upcoming');
  });

  it('gives overdue priority over partly_paid and keeps paidPaisa intact', () => {
    const inst = makeInst({ paidPaisa: 200_000, dueDate: '2026-02-10' });
    expect(getInstallmentStatus(inst, '2026-02-15')).toBe('overdue');
    expect(inst.paidPaisa).toBe(200_000);
  });
});

describe('Reschedule installment (FR-13)', () => {
  it('updates dueDate and emits AuditRecord without mutating input', () => {
    const orig: Installment = {
      id: 'p1_inst_1',
      planId: 'p1',
      seq: 1,
      dueDate: '2026-02-01',
      amountPaisa: 500_000,
      paidPaisa: 100_000,
      status: 'overdue',
    };

    const { installment: updated, auditRecord } = rescheduleInstallment(
      orig,
      '2026-02-20',
      'Customer salary delayed',
      { today: '2026-02-10', createdAt: '2026-02-10', auditId: 'aud_resched_1' }
    );

    expect(orig.dueDate).toBe('2026-02-01');
    expect(orig.status).toBe('overdue');
    expect(updated.dueDate).toBe('2026-02-20');
    expect(updated.status).toBe('partly_paid');
    expect(auditRecord).toMatchObject({
      id: 'aud_resched_1',
      action: 'reschedule_installment',
      entityId: 'p1_inst_1',
      createdAt: '2026-02-10',
    });
  });

  it('requires non-empty reason', () => {
    const inst: Installment = {
      id: 'i1',
      planId: 'p1',
      seq: 1,
      dueDate: '2026-02-01',
      amountPaisa: 500_000,
      paidPaisa: 0,
      status: 'due',
    };
    expect(() => rescheduleInstallment(inst, '2026-02-10', '   ')).toThrow(
      expect.objectContaining({ code: 'REASON_REQUIRED' })
    );
  });
});

describe('Dashboard helpers (FR-21)', () => {
  it('returns due today, overdue sorted by daysOverdue descending, and exact totalOutstanding', () => {
    const p1 = createPlan({
      id: 'p1',
      customerId: 'c1',
      totalPaisa: 900_000,
      advancePaisa: 0,
      count: 3,
      frequency: 'monthly',
      firstDueDate: '2026-02-01', // on 2026-02-15 -> 14 days overdue
      createdAt: '2026-01-01',
    });

    const p2 = createPlan({
      id: 'p2',
      customerId: 'c2',
      totalPaisa: 600_000,
      advancePaisa: 100_000,
      count: 2,
      frequency: 'weekly',
      firstDueDate: '2026-02-10', // on 2026-02-15 -> 5 days overdue
      createdAt: '2026-01-10',
    });

    const p3 = createPlan({
      id: 'p3',
      customerId: 'c3',
      totalPaisa: 400_000,
      advancePaisa: 0,
      count: 2,
      frequency: 'monthly',
      firstDueDate: '2026-02-15', // on 2026-02-15 -> due today!
      createdAt: '2026-01-15',
    });

    const plans = [
      { plan: p1.plan, installments: p1.installments },
      { plan: p2.plan, installments: p2.installments },
      { plan: p3.plan, installments: p3.installments },
    ];

    const today = '2026-02-15';
    const dueToday = getDueToday(plans, today);
    expect(dueToday.items).toHaveLength(1);
    expect(dueToday.items[0].customerId).toBe('c3');
    expect(dueToday.totalPaisa).toBe(200_000);

    const overdue = getOverdue(plans, today);
    expect(overdue.items).toHaveLength(2);
    expect(overdue.items[0].customerId).toBe('c1');
    expect(overdue.items[0].daysOverdue).toBe(14);
    expect(overdue.items[1].customerId).toBe('c2');
    expect(overdue.items[1].daysOverdue).toBe(5);
    expect(overdue.totalPaisa).toBe(300_000 + 250_000);

    const allEntries: LedgerEntry[] = [
      p1.creditSaleEntry,
      p2.creditSaleEntry,
      ...(p2.advancePaymentEntry ? [p2.advancePaymentEntry] : []),
      p3.creditSaleEntry,
    ];
    const sumOfCustomers =
      getBalance(allEntries, 'c1') +
      getBalance(allEntries, 'c2') +
      getBalance(allEntries, 'c3');
    expect(getTotalOutstanding(allEntries)).toBe(sumOfCustomers);
    expect(getTotalOutstanding(allEntries)).toBe(900_000 + 500_000 + 400_000);
  });
});

describe('Additional edge cases, tie-breaking, and guards', () => {
  it('validates invalid months, non-integer day offsets, empty IDs, and extreme amounts', () => {
    expect(() => addDays('2026-13-01', 1)).toThrow(expect.objectContaining({ code: 'INVALID_DATE' }));
    expect(() => addDays('2026-01-01', 1.5)).toThrow(expect.objectContaining({ code: 'INVALID_INPUT' }));
    expect(() => addMonthsClamped('2026-01-01', 1.5)).toThrow(expect.objectContaining({ code: 'INVALID_INPUT' }));

    expect(() =>
      createCreditSale({ id: '   ', customerId: 'c1', amountPaisa: 100, createdAt: '2026-01-01' })
    ).toThrow(expect.objectContaining({ code: 'INVALID_INPUT' }));

    expect(() =>
      createAdjustment({
        id: 'a_bad',
        customerId: 'c1',
        amountPaisa: 100,
        direction: 'bad' as never,
        createdAt: '2026-01-01',
      })
    ).toThrow(expect.objectContaining({ code: 'INVALID_ADJUSTMENT_DIRECTION' }));

    expect(() => rupeesToPaisa(Number.MAX_SAFE_INTEGER)).toThrow(
      expect.objectContaining({ code: 'INVALID_AMOUNT' })
    );
    expect(() => rupeesToPaisa('900719925474099100')).toThrow(
      expect.objectContaining({ code: 'INVALID_AMOUNT' })
    );
    expect(() => splitInstallmentAmounts(10_000, -1, 2)).toThrow(
      expect.objectContaining({ code: 'INVALID_AMOUNT' })
    );
  });

  it('handles customDay <= month length, customDay month-end clamping, and 100% advance plan', () => {
    const customSameMonth = createPlan({
      id: 'p_c15',
      customerId: 'c1',
      totalPaisa: 300_000,
      advancePaisa: 0,
      count: 3,
      frequency: 'custom',
      customDay: 31,
      firstDueDate: '2026-01-10',
      createdAt: '2026-01-05',
    });
    expect(customSameMonth.installments.map((i) => i.dueDate)).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
    ]);

    const fullAdvance = createPlan({
      id: 'p_paid',
      customerId: 'c1',
      totalPaisa: 500_000,
      advancePaisa: 500_000,
      count: 2,
      frequency: 'monthly',
      firstDueDate: '2026-02-01',
      createdAt: '2026-01-01',
    });
    expect(fullAdvance.plan.status).toBe('completed');
    expect(fullAdvance.installments.every((i) => i.status === 'paid')).toBe(true);
  });

  it('supports editing payments without existingEntries and editing adjustments', () => {
    const adj = createAdjustment({
      id: 'adj_1',
      customerId: 'c1',
      amountPaisa: 50_000,
      direction: 'increase',
      createdAt: '2026-01-01',
    });

    const editedAdj = editEntry(
      adj,
      { newEntryId: 'adj_2', amountPaisa: 20_000, direction: 'decrease', note: 'Reversed fee' },
      { reversalId: 'rev_adj1', auditId: 'aud_adj1', createdAt: '2026-01-02', existingEntries: [adj] }
    );
    expect(getBalance([adj, editedAdj.reversalEntry, editedAdj.newEntry])).toBe(-20_000);

    const pay = createPayment({
      id: 'pay_standalone',
      customerId: 'c1',
      amountPaisa: 100_000,
      currentEntries: [
        createCreditSale({ id: 'sale_1', customerId: 'c1', amountPaisa: 200_000, createdAt: '2026-01-01' }),
      ],
      createdAt: '2026-01-02',
    });
    const editedPay = editEntry(
      pay,
      { newEntryId: 'pay_standalone_2', amountPaisa: 120_000 },
      { reversalId: 'rev_ps', auditId: 'aud_ps', createdAt: '2026-01-03' }
    );
    expect(editedPay.newEntry.type).toBe('payment');
    expect(editedPay.newEntry.amountPaisa).toBe(120_000);
  });

  it('applyPayment handles rescheduled dates, overdue priority without today, and unallocated excess', () => {
    const { installments } = createPlan({
      id: 'p_alloc',
      customerId: 'c1',
      totalPaisa: 600_000,
      advancePaisa: 0,
      count: 2,
      frequency: 'monthly',
      firstDueDate: '2026-02-01',
      createdAt: '2026-01-01',
    });

    // Reschedule inst 1 later than inst 2; inst 2 becomes oldest dueDate
    const { installment: resched1 } = rescheduleInstallment(
      installments[0],
      '2026-04-01',
      'Deferred by agreement'
    );
    const overdueInst2: Installment = { ...installments[1], status: 'overdue' };

    const resPartial = applyPayment([resched1, overdueInst2], 100_000);
    // Payment goes to overdueInst2 first (due 2026-03-01 < 2026-04-01), status remains 'overdue'
    expect(resPartial.installments[1].paidPaisa).toBe(100_000);
    expect(resPartial.installments[1].status).toBe('overdue');
    expect(resPartial.installments[0].paidPaisa).toBe(0);

    // Overpaying both installments returns remaining unallocatedPaisa cleanly
    const resExcess = applyPayment(resPartial.installments, 600_000);
    expect(resExcess.unallocatedPaisa).toBe(100_000);
    expect(resExcess.installments.every((i) => i.status === 'paid')).toBe(true);
  });

  it('sorts due today and overdue ties cleanly', () => {
    const pA = createPlan({
      id: 'pA',
      customerId: 'cA',
      totalPaisa: 400_000,
      advancePaisa: 0,
      count: 2,
      frequency: 'weekly',
      firstDueDate: '2026-02-01', // on 2026-02-15 -> 14d overdue (2 installments overdue)
      createdAt: '2026-01-01',
    });
    const pB = createPlan({
      id: 'pB',
      customerId: 'cB',
      totalPaisa: 600_000,
      advancePaisa: 0,
      count: 2,
      frequency: 'monthly',
      firstDueDate: '2026-02-01', // on 2026-02-15 -> 14d overdue, larger remaining 300_000
      createdAt: '2026-01-01',
    });
    const pC = createPlan({
      id: 'pC',
      customerId: 'cC',
      totalPaisa: 500_000,
      advancePaisa: 0,
      count: 2,
      frequency: 'monthly',
      firstDueDate: '2026-02-15',
      createdAt: '2026-01-15',
    });
    const pD = createPlan({
      id: 'pD',
      customerId: 'cD',
      totalPaisa: 800_000,
      advancePaisa: 0,
      count: 2,
      frequency: 'monthly',
      firstDueDate: '2026-02-15',
      createdAt: '2026-01-15',
    });

    const allPlans = [
      { plan: pA.plan, installments: pA.installments },
      { plan: pB.plan, installments: pB.installments },
      { plan: pC.plan, installments: pC.installments },
      { plan: pD.plan, installments: pD.installments },
    ];

    const overdue = getOverdue(allPlans, '2026-02-15');
    expect(overdue.items[0].customerId).toBe('cB');
    expect(overdue.items[0].daysOverdue).toBe(14);
    expect(overdue.items[1].customerId).toBe('cA');
    expect(overdue.items[1].daysOverdue).toBe(14);
    expect(overdue.items[2].customerId).toBe('cA');
    expect(overdue.items[2].daysOverdue).toBe(7);

    const due = getDueToday(allPlans, '2026-02-15');
    expect(due.items.map((x) => x.customerId)).toEqual(['cD', 'cC']);
    expect(due.totalPaisa).toBe(400_000 + 250_000);
  });
});

