import { LedgerError } from './types';

export const PAISA_PER_RUPEE = 100;

/** Assert that an amount is a strictly positive safe integer in paisa. */
export function assertPositiveIntPaisa(amountPaisa: number, field = 'amountPaisa'): number {
  if (!Number.isSafeInteger(amountPaisa) || amountPaisa <= 0) {
    throw new LedgerError(
      'INVALID_AMOUNT',
      `${field} must be a positive integer in paisa`,
      field
    );
  }
  return amountPaisa;
}

/** Assert that an amount is a non-negative safe integer in paisa. */
export function assertNonNegativeIntPaisa(amountPaisa: number, field = 'amountPaisa'): number {
  if (!Number.isSafeInteger(amountPaisa) || amountPaisa < 0) {
    throw new LedgerError(
      'INVALID_AMOUNT',
      `${field} must be a non-negative integer in paisa`,
      field
    );
  }
  return amountPaisa;
}

/** Format non-negative integer digits with US/international thousands commas. */
function formatWholeNumberWithCommas(whole: number): string {
  const digits = String(whole);
  const parts: string[] = [];
  for (let i = digits.length; i > 0; i -= 3) {
    parts.push(digits.slice(Math.max(0, i - 3), i));
  }
  return parts.reverse().join(',');
}

/**
 * Convert Rupees (number or numeric string) into exact integer paisa via string parsing
 * so floating-point multiplication errors (e.g. 19.99 * 100) can never happen.
 * Intended for input boundary conversion only.
 */
export function rupeesToPaisa(rupees: number | string): number {
  if (typeof rupees === 'number') {
    if (!Number.isFinite(rupees)) {
      throw new LedgerError('INVALID_AMOUNT', 'Rupee amount must be finite', 'rupees');
    }
    if (Number.isSafeInteger(rupees)) {
      const result = rupees * PAISA_PER_RUPEE;
      if (!Number.isSafeInteger(result)) {
        throw new LedgerError('INVALID_AMOUNT', 'Amount exceeds safe integer range', 'rupees');
      }
      return result;
    }
  }

  const normalized = String(rupees).trim().replace(/,/g, '');
  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(normalized);
  if (!match) {
    throw new LedgerError('INVALID_AMOUNT', 'Invalid rupee format', 'rupees');
  }

  const sign = match[1] === '-' ? -1 : 1;
  const wholePart = Number(match[2]);
  const fracRaw = match[3] ?? '';

  if (fracRaw.length > 2) {
    throw new LedgerError('INVALID_AMOUNT', 'At most 2 decimal places allowed for paisa', 'rupees');
  }

  const fracPaisa = Number(fracRaw.padEnd(2, '0'));
  const total = sign * (wholePart * PAISA_PER_RUPEE + fracPaisa);

  if (!Number.isSafeInteger(total)) {
    throw new LedgerError('INVALID_AMOUNT', 'Amount exceeds safe integer range', 'rupees');
  }

  return total === 0 ? 0 : total;
}

/**
 * Format integer paisa for display using integer division and remainder only (no floats).
 */
export function paisaToRupees(
  paisa: number,
  options: { includeSymbol?: boolean } = {}
): string {
  if (!Number.isSafeInteger(paisa)) {
    throw new LedgerError('INVALID_AMOUNT', 'Paisa must be a safe integer', 'paisa');
  }

  const includeSymbol = options.includeSymbol ?? true;
  const isNegative = paisa < 0;
  const absPaisa = isNegative ? -paisa : paisa;
  const remPaisa = absPaisa % PAISA_PER_RUPEE;
  const wholeRupees = (absPaisa - remPaisa) / PAISA_PER_RUPEE;

  const formattedWhole = formatWholeNumberWithCommas(wholeRupees);
  const decimalSuffix = remPaisa === 0 ? '' : `.${String(remPaisa).padStart(2, '0')}`;
  const prefix = includeSymbol ? 'Rs ' : '';
  const sign = isNegative ? '-' : '';

  return `${sign}${prefix}${formattedWhole}${decimalSuffix}`;
}
