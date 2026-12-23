import { describe, it, expect } from '@jest/globals';
import fc from 'fast-check';
import {
  splitInstallmentAmounts,
  createPlan,
  applyPayment,
  getBalance,
  getTotalOutstanding,
  createCreditSale,
  createPayment,
  createAdjustment,
  reverseEntry,
  type LedgerEntry,
} from '../index';

describe('Property-based tests (fast-check)', () => {
  it('for random total/advance/count, sum(installments) + advance === total and no installment is negative', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 100_000_000 }),
        fc.integer({ min: 0, max: 100_000_000 }),
        fc.integer({ min: 1, max: 60 }),
        (rawA, rawB, count) => {
          const totalPaisa = Math.max(rawA, rawB, 1);
          const advancePaisa = Math.min(rawA, rawB);
          const amounts = splitInstallmentAmounts(totalPaisa, advancePaisa, count);

          expect(amounts).toHaveLength(count);
          for (const amt of amounts) {
            expect(Number.isSafeInteger(amt)).toBe(true);
            expect(amt).toBeGreaterThanOrEqual(0);
          }

          const sumInstallments = amounts.reduce((acc, x) => acc + x, 0);
          expect(sumInstallments + advancePaisa).toBe(totalPaisa);

          // Remainder goes to last installment, so diff between last and first is in [0, count - 1]
          expect(amounts[count - 1]).toBeGreaterThanOrEqual(amounts[0]);
        }
      ),
      { numRuns: 300 }
    );
  });

  it('payment allocation conserves total applied + unallocated and never overpays an installment', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100, max: 10_000_000 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 12_000_000 }),
        (totalPaisa, count, payPaisa) => {
          const { installments } = createPlan({
            id: 'prop_plan',
            customerId: 'prop_cust',
            totalPaisa,
            advancePaisa: 0,
            count,
            frequency: 'monthly',
            firstDueDate: '2026-02-01',
            createdAt: '2026-01-01',
          });

          const res = applyPayment(installments, payPaisa, {
            entryId: 'prop_pay',
            today: '2026-02-10',
          });

          const totalApplied = res.payments_applied.reduce(
            (sum, item) => sum + item.amountPaisa,
            0
          );
          expect(totalApplied + res.unallocatedPaisa).toBe(payPaisa);

          for (const inst of res.installments) {
            expect(inst.paidPaisa).toBeGreaterThanOrEqual(0);
            expect(inst.paidPaisa).toBeLessThanOrEqual(inst.amountPaisa);
          }
        }
      ),
      { numRuns: 200 }
    );
  });

  it('getTotalOutstanding always equals sum of all per-customer balances across sales, payments, adjustments, reversals', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            customerIdx: fc.integer({ min: 0, max: 4 }),
            kind: fc.constantFrom('credit_sale', 'payment', 'adj_inc', 'adj_dec', 'reverse_last'),
            amount: fc.integer({ min: 1, max: 500_000 }),
          }),
          { minLength: 1, maxLength: 35 }
        ),
        (ops) => {
          const customerIds = ['c0', 'c1', 'c2', 'c3', 'c4'];
          const entries: LedgerEntry[] = [];
          const reversedSet = new Set<string>();
          let seq = 0;

          for (const op of ops) {
            const customerId = customerIds[op.customerIdx];
            const date = '2026-01-15';
            seq += 1;

            if (op.kind === 'credit_sale') {
              entries.push(
                createCreditSale({
                  id: `e_${seq}`,
                  customerId,
                  amountPaisa: op.amount,
                  createdAt: date,
                })
              );
            } else if (op.kind === 'payment') {
              const bal = getBalance(entries, customerId);
              if (bal > 0) {
                const payAmt = Math.min(op.amount, bal);
                entries.push(
                  createPayment({
                    id: `e_${seq}`,
                    customerId,
                    amountPaisa: payAmt,
                    currentEntries: entries,
                    createdAt: date,
                  })
                );
              }
            } else if (op.kind === 'adj_inc') {
              entries.push(
                createAdjustment({
                  id: `e_${seq}`,
                  customerId,
                  amountPaisa: op.amount,
                  direction: 'increase',
                  createdAt: date,
                })
              );
            } else if (op.kind === 'adj_dec') {
              entries.push(
                createAdjustment({
                  id: `e_${seq}`,
                  customerId,
                  amountPaisa: op.amount,
                  direction: 'decrease',
                  createdAt: date,
                })
              );
            } else if (op.kind === 'reverse_last') {
              const reversible = entries.find(
                (e) =>
                  e.customerId === customerId &&
                  e.type !== 'reversal' &&
                  !reversedSet.has(e.id)
              );
              if (reversible) {
                const { reversalEntry } = reverseEntry(reversible, {
                  reversalId: `rev_${seq}`,
                  auditId: `aud_${seq}`,
                  createdAt: date,
                  existingEntries: entries,
                });
                reversedSet.add(reversible.id);
                entries.push(reversalEntry);
              }
            }
          }

          const customerSum = customerIds.reduce(
            (sum, cid) => sum + getBalance(entries, cid),
            0
          );
          expect(getTotalOutstanding(entries)).toBe(customerSum);
        }
      ),
      { numRuns: 150 }
    );
  });
});
