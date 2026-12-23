/**
 * ledgerEntryStorage.ts
 * Persists LedgerEntry[], Plan, and Installment[] per customer.
 * Uses expo-secure-store on device, localStorage on web.
 * All money/schedule logic stays in src/ledger-engine/.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { formatIsoDate } from '@/ledger-engine';
import type {
  AuditRecord,
  LedgerEntry,
  Plan,
  Installment,
  PlanWithInstallments,
} from '@/ledger-engine';

const ENTRIES_KEY = 'sbortix_ledger_entries_v4';
const PLANS_KEY   = 'sbortix_plans_v4';
const AUDIT_KEY   = 'sbortix_audit_log_v4';

type EntriesStore = Record<string, LedgerEntry[]>;
interface PlanRecord {
  plan: Plan;
  installments: Installment[];
}
type PlansStore = Record<string, PlanRecord>;

let _entries: EntriesStore | null = null;
let _plans: PlansStore | null = null;
let _audit: AuditRecord[] | null = null;
let _idCounter = 0;

/** Local calendar date formatted as "YYYY-MM-DD" (passed into ledger-engine). */
export function getTodayIso(): string {
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** Monotonic unique ID generator safe under same-millisecond calls. */
export function generateId(prefix: string): string {
  _idCounter += 1;
  return `${prefix}_${Date.now()}_${_idCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    if (typeof localStorage === 'undefined') return null;
    try { return localStorage.getItem(key); } catch { return null; }
  }
  try { return await SecureStore.getItemAsync(key); } catch { return null; }
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage === 'undefined') return;
    try { localStorage.setItem(key, value); } catch {}
    return;
  }
  try { await SecureStore.setItemAsync(key, value); } catch {}
}

async function loadEntries(): Promise<EntriesStore> {
  if (_entries) return _entries;
  const raw = await getItem(ENTRIES_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        _entries = parsed as EntriesStore;
        return _entries;
      }
    } catch {}
  }
  _entries = {};
  return _entries;
}

async function loadPlans(): Promise<PlansStore> {
  if (_plans) return _plans;
  const raw = await getItem(PLANS_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        _plans = parsed as PlansStore;
        return _plans;
      }
    } catch {}
  }
  _plans = {};
  return _plans;
}

async function persistEntries(store: EntriesStore): Promise<void> {
  _entries = store;
  await setItem(ENTRIES_KEY, JSON.stringify(store));
}

async function persistPlans(store: PlansStore): Promise<void> {
  _plans = store;
  await setItem(PLANS_KEY, JSON.stringify(store));
}

async function loadAudit(): Promise<AuditRecord[]> {
  if (_audit) return _audit;
  const raw = await getItem(AUDIT_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        _audit = parsed as AuditRecord[];
        return _audit;
      }
    } catch {}
  }
  _audit = [];
  return _audit;
}

async function persistAudit(records: AuditRecord[]): Promise<void> {
  _audit = records;
  await setItem(AUDIT_KEY, JSON.stringify(records));
}

export const LedgerEntryStorage = {
  /** Returns all entries for a single customer (oldest first). */
  async getEntriesForCustomer(customerId: string): Promise<LedgerEntry[]> {
    const store = await loadEntries();
    return store[customerId] ?? [];
  },

  /** Returns all entries across all customers (used by Home dashboard). */
  async getAllEntries(): Promise<LedgerEntry[]> {
    const store = await loadEntries();
    return Object.values(store).flat();
  },

  /** Appends a new entry for the given customer. */
  async addEntry(entry: LedgerEntry): Promise<void> {
    const store = await loadEntries();
    const existing = store[entry.customerId] ?? [];
    await persistEntries({ ...store, [entry.customerId]: [...existing, entry] });
  },

  /** Appends multiple entries atomically for a single customer (e.g. reversal + replacement). */
  async appendEntries(customerId: string, newEntries: readonly LedgerEntry[]): Promise<void> {
    if (newEntries.length === 0) return;
    const store = await loadEntries();
    const existing = store[customerId] ?? [];
    await persistEntries({ ...store, [customerId]: [...existing, ...newEntries] });
  },

  /** Appends an immutable AuditRecord to the audit log. */
  async addAuditRecord(record: AuditRecord): Promise<void> {
    const records = await loadAudit();
    await persistAudit([...records, record]);
  },

  /** Returns all saved audit log records (oldest first). */
  async getAuditRecords(): Promise<AuditRecord[]> {
    return loadAudit();
  },

  /** Returns the plan + installments for a customer, or null. */
  async getPlanForCustomer(customerId: string): Promise<PlanRecord | null> {
    const store = await loadPlans();
    return store[customerId] ?? null;
  },

  /** Returns all saved plans + installments (used by Home dashboard). */
  async getAllPlans(): Promise<PlanWithInstallments[]> {
    const store = await loadPlans();
    return Object.values(store).map((rec) => ({
      plan: rec.plan,
      installments: rec.installments,
    }));
  },

  /** Saves (or replaces) the plan + installments for a customer. */
  async savePlan(customerId: string, plan: Plan, installments: Installment[]): Promise<void> {
    const store = await loadPlans();
    await persistPlans({ ...store, [customerId]: { plan, installments } });
  },

  /** Replaces only the installments for an existing plan. */
  async updateInstallments(customerId: string, installments: Installment[]): Promise<void> {
    const store = await loadPlans();
    const rec = store[customerId];
    if (!rec) return;
    await persistPlans({ ...store, [customerId]: { ...rec, installments } });
  },

  /** Seeds demo data (called from CustomerStorage on first load / reset). */
  async seedDemoData(
    entries: Array<{ customerId: string; entry: LedgerEntry }>,
    plans: Array<{ customerId: string; plan: Plan; installments: Installment[] }>,
  ): Promise<void> {
    const eStore: EntriesStore = {};
    for (const { customerId, entry } of entries) {
      eStore[customerId] = [...(eStore[customerId] ?? []), entry];
    }
    await persistEntries(eStore);

    const pStore: PlansStore = {};
    for (const { customerId, plan, installments } of plans) {
      pStore[customerId] = { plan, installments };
    }
    await persistPlans(pStore);
  },

  /** Clears all ledger entries, plans, and audit log records. */
  async clear(): Promise<void> {
    _entries = {};
    _plans = {};
    _audit = [];
    await persistEntries({});
    await persistPlans({});
    await persistAudit([]);
  },
};
