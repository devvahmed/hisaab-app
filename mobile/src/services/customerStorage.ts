/**
 * customerStorage.ts  —  ONE customer = ONE ledger
 *
 * Customer holds: id, name, phone, mode ("cash" | "kistein"), plan (only if kistein), createdAt.
 * Baqaya is NEVER stored — always computed from entries via ledger-engine getBalance().
 * Demo data migrates plan customers to "kistein" (with due/overdue + upcoming dates
 * relative to today) and non-plan customers to "cash".
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {
  addDays,
  createCreditSale,
  createPlan,
} from '@/ledger-engine';
import type { Installment, LedgerEntry, Plan } from '@/ledger-engine';
import {
  LedgerEntryStorage,
  generateId,
  getTodayIso,
} from './ledgerEntryStorage';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  mode: 'cash' | 'kistein';
  plan?: Plan; // only present when mode === 'kistein'
  createdAt: string;
}

/**
 * FR-05 Pakistani mobile number normalizer.
 * Strips spaces/dashes/brackets, leading 0/92/+92 -> 10 digits starting with 3 -> "+923XXXXXXXXX".
 */
export function normalizePkPhone(input: string): string | null {
  let cleaned = input.trim().replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+92')) cleaned = cleaned.slice(3);
  else if (cleaned.startsWith('92')) cleaned = cleaned.slice(2);
  else if (cleaned.startsWith('0')) cleaned = cleaned.slice(1);
  if (!/^3\d{9}$/.test(cleaned)) return null;
  return `+92${cleaned}`;
}

/** Formats canonical PK mobile number for display as "03XX XXXXXXX". */
export function formatPkPhoneDisplay(input: string): string {
  const canonical = normalizePkPhone(input);
  if (!canonical) return input;
  const local = canonical.slice(3);
  return `0${local.slice(0, 3)} ${local.slice(3)}`;
}

const STORAGE_KEY = 'sbortix_customers_v4';
let inMemoryCustomers: Customer[] = [];
let seedPromise: Promise<Customer[]> | null = null;

async function persist(list: Customer[]): Promise<void> {
  inMemoryCustomers = list;
  const json = JSON.stringify(list);
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      try { localStorage.setItem(STORAGE_KEY, json); } catch { }
    }
    return;
  }
  try { await SecureStore.setItemAsync(STORAGE_KEY, json); } catch { }
}

async function seedDemo(): Promise<Customer[]> {
  const today = getTodayIso();
  const customers: Customer[] = [];
  const ledgerSeedEntries: Array<{ customerId: string; entry: LedgerEntry }> = [];
  const ledgerSeedPlans: Array<{ customerId: string; plan: Plan; installments: Installment[] }> = [];

  // ── Cash demo customers (no plan) ─────────────────────────────────────────
  const cashData = [
    {
      id: 'tariq-mehmood',
      name: 'Tariq Mehmood',
      phone: '+923009876543',
      amountPaisa: 1_500_000,
      note: 'Saman udhaar',
    },
    {
      id: 'bilal-kiryana',
      name: 'Bilal Kiryana',
      phone: '+923214567890',
      amountPaisa: 850_000,
      note: 'Tail aur daalein',
    },
    {
      id: 'aslam-electric',
      name: 'Aslam Electric',
      phone: '+923331122334',
      amountPaisa: 1_200_000,
      note: 'Wiring saaman',
    },
  ];

  for (const c of cashData) {
    customers.push({
      id: c.id,
      name: c.name,
      phone: c.phone,
      mode: 'cash',
      createdAt: today,
    });
    ledgerSeedEntries.push({
      customerId: c.id,
      entry: createCreditSale({
        id: generateId(`${c.id}_sale`),
        customerId: c.id,
        amountPaisa: c.amountPaisa,
        note: c.note,
        source: 'manual',
        createdAt: today,
      }),
    });
  }

  // ── Kistein demo customers (with due today, overdue, and upcoming dates) ──
  const kisteinData = [
    {
      id: 'ali-raza',
      name: 'Ali Raza',
      phone: '+923015548920',
      totalPaisa: 2_000_000,
      advancePaisa: 500_000,
      count: 5,
      firstDueDate: today, // due today -> Home shows in Aaj Wasooli
      createdAt: addDays(today, -30),
      note: 'Mobile phone',
    },
    {
      id: 'kamran-tailor',
      name: 'Kamran Tailor',
      phone: '+923459988776',
      totalPaisa: 2_400_000,
      advancePaisa: 0,
      count: 4,
      firstDueDate: addDays(today, -3), // 3 days late -> Home shows in Late Hain
      createdAt: addDays(today, -33),
      note: 'Kapra udhaar',
    },
    {
      id: 'zahid-auto-works',
      name: 'Zahid Auto Works',
      phone: '+923126655443',
      totalPaisa: 920_000,
      advancePaisa: 0,
      count: 2,
      firstDueDate: addDays(today, -5), // 5 days late -> Home shows in Late Hain
      createdAt: addDays(today, -35),
      note: 'Bike marammat',
    },
  ];

  for (const k of kisteinData) {
    const planId = generateId(`plan_${k.id}`);
    const result = createPlan({
      id: planId,
      customerId: k.id,
      totalPaisa: k.totalPaisa,
      advancePaisa: k.advancePaisa,
      count: k.count,
      frequency: 'monthly',
      firstDueDate: k.firstDueDate,
      createdAt: k.createdAt,
      note: k.note,
      source: 'manual',
    });

    customers.push({
      id: k.id,
      name: k.name,
      phone: k.phone,
      mode: 'kistein',
      plan: result.plan,
      createdAt: k.createdAt,
    });

    ledgerSeedEntries.push({ customerId: k.id, entry: result.creditSaleEntry });
    if (result.advancePaymentEntry) {
      ledgerSeedEntries.push({ customerId: k.id, entry: result.advancePaymentEntry });
    }
    ledgerSeedPlans.push({
      customerId: k.id,
      plan: result.plan,
      installments: [...result.installments],
    });
  }

  await LedgerEntryStorage.seedDemoData(ledgerSeedEntries, ledgerSeedPlans);
  await persist(customers);
  return customers;
}

async function load(): Promise<Customer[]> {
  if (inMemoryCustomers.length > 0) return inMemoryCustomers;

  let raw: string | null = null;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      try { raw = localStorage.getItem(STORAGE_KEY); } catch {}
    }
  } else {
    try { raw = await SecureStore.getItemAsync(STORAGE_KEY); } catch { }
  }

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        inMemoryCustomers = parsed;
        return parsed;
      }
    } catch { }
  }

  if (!seedPromise) {
    seedPromise = seedDemo().finally(() => {
      seedPromise = null;
    });
  }
  return seedPromise;
}

export const CustomerStorage = {
  async getAll(): Promise<Customer[]> {
    return load();
  },

  async addCustomer(params: {
    id?: string;
    name: string;
    phone: string;
    mode: 'cash' | 'kistein';
    plan?: Plan;
    createdAt?: string;
  }): Promise<{ success: boolean; customer?: Customer; error?: string; errorField?: 'name' | 'phone' }> {
    const list = await load();

    const trimmedName = params.name.trim();
    if (!trimmedName) {
      return { success: false, error: 'Grahak ka naam likhein', errorField: 'name' };
    }

    const canonicalPhone = normalizePkPhone(params.phone);
    if (!canonicalPhone) {
      return { success: false, error: 'Number theek nahi, dobara likhein', errorField: 'phone' };
    }

    const duplicate = list.find((c) => {
      const ex = normalizePkPhone(c.phone);
      return ex ? ex === canonicalPhone : c.phone === canonicalPhone;
    });
    if (duplicate) {
      return { success: false, error: 'Yeh number pehle se mojood hai', errorField: 'phone' };
    }

    const newCustomer: Customer = {
      id: params.id ?? generateId('cust'),
      name: trimmedName,
      phone: canonicalPhone,
      mode: params.mode,
      ...(params.mode === 'kistein' && params.plan ? { plan: params.plan } : {}),
      createdAt: params.createdAt ?? getTodayIso(),
    };

    await persist([newCustomer, ...list]);
    return { success: true, customer: newCustomer };
  },

  async resetToDefault(): Promise<Customer[]> {
    await LedgerEntryStorage.clear();
    inMemoryCustomers = [];
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        try { localStorage.removeItem(STORAGE_KEY); } catch { }
      }
    } else {
      try { await SecureStore.deleteItemAsync(STORAGE_KEY); } catch { }
    }
    return load();
  },
};
