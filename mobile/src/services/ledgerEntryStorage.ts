/**
 * ledgerEntryStorage.ts
 * Real Supabase-backed ledger & installment storage via FastAPI `/api/v1`.
 * ZERO mock/demo seed data.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { formatIsoDate } from '@/ledger-engine';
import type {
  AuditRecord,
  Installment,
  LedgerEntry,
  Plan,
  PlanWithInstallments,
} from '@/ledger-engine';
import { apiRequest } from './apiClient';
import { AuthStorage } from './authStorage';

const ENTRIES_CACHE_KEY = 'sbortix_ledger_entries_cache_v1';
const PLANS_CACHE_KEY = 'sbortix_plans_cache_v1';
const AUDIT_CACHE_KEY = 'sbortix_audit_cache_v1';

type EntriesStore = Record<string, LedgerEntry[]>;
interface PlanRecord {
  plan: Plan;
  installments: Installment[];
}
type PlansStore = Record<string, PlanRecord>;

let _entries: EntriesStore = {};
let _plans: PlansStore = {};
let _audit: AuditRecord[] = [];
let _idCounter = 0;

interface BackendEntry {
  id: string;
  customer_id: string;
  type: LedgerEntry['type'];
  direction?: LedgerEntry['direction'];
  amount_paisa: number;
  plan_id: string | null;
  reverses_entry_id: string | null;
  note: string;
  source: LedgerEntry['source'];
  created_at: string;
}

interface BackendInstallment {
  id: string;
  plan_id: string;
  seq: number;
  due_date: string;
  amount_paisa: number;
  paid_paisa: number;
  status: Installment['status'];
}

interface BackendPlan {
  id: string;
  customer_id: string;
  total_paisa: number;
  advance_paisa: number;
  count: number;
  frequency: Plan['frequency'];
  custom_day: number | null;
  first_due_date: string;
  status: Plan['status'];
  installments: BackendInstallment[];
}

function mapEntry(be: BackendEntry): LedgerEntry {
  return {
    id: be.id,
    customerId: be.customer_id,
    type: be.type,
    direction: be.direction ?? null,
    amountPaisa: be.amount_paisa,
    planId: be.plan_id,
    reversesEntryId: be.reverses_entry_id,
    note: be.note || '',
    source: be.source,
    createdAt: be.created_at.slice(0, 10),
  };
}

function mapPlanRecord(bp: BackendPlan): PlanRecord {
  return {
    plan: {
      id: bp.id,
      customerId: bp.customer_id,
      totalPaisa: bp.total_paisa,
      advancePaisa: bp.advance_paisa,
      count: bp.count,
      frequency: bp.frequency,
      customDay: bp.custom_day,
      firstDueDate: bp.first_due_date,
      status: bp.status,
    },
    installments: (bp.installments ?? []).map((i) => ({
      id: i.id,
      planId: i.plan_id,
      seq: i.seq,
      dueDate: i.due_date,
      amountPaisa: i.amount_paisa,
      paidPaisa: i.paid_paisa,
      status: i.status,
    })),
  };
}

export function getTodayIso(): string {
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function generateId(prefix: string): string {
  _idCounter += 1;
  return `${prefix}_${Date.now()}_${_idCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof localStorage === 'undefined') return;
    try { localStorage.setItem(key, value); } catch {}
    return;
  }
  try { await SecureStore.setItemAsync(key, value); } catch {}
}

export const LedgerEntryStorage = {
  async getEntriesForCustomer(customerId: string): Promise<LedgerEntry[]> {
    const session = await AuthStorage.getSession();
    if (!session?.accessToken) return _entries[customerId] ?? [];

    try {
      const data = await apiRequest<{ items: BackendEntry[] }>(
        `/api/v1/customers/${customerId}/ledger?limit=500`,
      );
      const mapped = data.items.map(mapEntry);
      _entries[customerId] = mapped;
      await setItem(ENTRIES_CACHE_KEY, JSON.stringify(_entries));
      return mapped;
    } catch {
      return _entries[customerId] ?? [];
    }
  },

  async getAllEntries(): Promise<LedgerEntry[]> {
    const session = await AuthStorage.getSession();
    if (!session?.accessToken) return Object.values(_entries).flat();

    try {
      const custRes = await apiRequest<{ items: Array<{ id: string }> }>(
        '/api/v1/customers?include_archived=true&limit=200',
      );
      const all: LedgerEntry[] = [];
      for (const c of custRes.items) {
        const entries = await this.getEntriesForCustomer(c.id);
        all.push(...entries);
      }
      return all;
    } catch {
      return Object.values(_entries).flat();
    }
  },

  async addEntry(entry: LedgerEntry): Promise<void> {
    if (entry.type === 'reversal' && entry.reversesEntryId) {
      await apiRequest(`/api/v1/ledger/entries/${entry.reversesEntryId}/reverse`, {
        method: 'POST',
        body: { reason: entry.note || 'Reversed by shopkeeper' },
        idempotencyKey: `rev_${entry.id}`,
      });
    } else if (entry.type !== 'reversal') {
      const res = await apiRequest<{ entry: BackendEntry }>('/api/v1/ledger/entries', {
        method: 'POST',
        body: {
          customer_id: entry.customerId,
          type: entry.type,
          direction: entry.direction ?? undefined,
          amount_paisa: entry.amountPaisa,
          plan_id: entry.planId ?? undefined,
          note: entry.note || '',
          source: entry.source,
        },
        idempotencyKey: `ent_${entry.id}`,
      });
      const mapped = mapEntry(res.entry);
      const existing = _entries[entry.customerId] ?? [];
      _entries[entry.customerId] = [...existing, mapped];
      await setItem(ENTRIES_CACHE_KEY, JSON.stringify(_entries));
      return;
    }
    await this.getEntriesForCustomer(entry.customerId);
  },

  async appendEntries(customerId: string, newEntries: readonly LedgerEntry[]): Promise<void> {
    for (const entry of newEntries) {
      await this.addEntry(entry);
    }
    await this.getEntriesForCustomer(customerId);
  },

  async addAuditRecord(record: AuditRecord): Promise<void> {
    _audit = [..._audit, record];
    await setItem(AUDIT_CACHE_KEY, JSON.stringify(_audit));
  },

  async getAuditRecords(): Promise<AuditRecord[]> {
    return _audit;
  },

  async cachePlan(customerId: string, plan: Plan, installments: Installment[]): Promise<void> {
    _plans[customerId] = { plan, installments };
    await setItem(PLANS_CACHE_KEY, JSON.stringify(_plans));
  },

  async getPlanForCustomer(customerId: string): Promise<PlanRecord | null> {
    const session = await AuthStorage.getSession();
    if (!session?.accessToken) return _plans[customerId] ?? null;

    try {
      const detail = await apiRequest<{ active_plan?: BackendPlan | null; plans?: BackendPlan[] }>(
        `/api/v1/customers/${customerId}`,
      );
      const active = detail.active_plan ?? detail.plans?.[0] ?? null;
      if (!active) {
        delete _plans[customerId];
        return null;
      }
      const rec = mapPlanRecord(active);
      _plans[customerId] = rec;
      await setItem(PLANS_CACHE_KEY, JSON.stringify(_plans));
      return rec;
    } catch {
      return _plans[customerId] ?? null;
    }
  },

  async getAllPlans(): Promise<PlanWithInstallments[]> {
    const session = await AuthStorage.getSession();
    if (!session?.accessToken) {
      return Object.values(_plans).map((r) => ({ plan: r.plan, installments: r.installments }));
    }

    try {
      const custRes = await apiRequest<{
        items: Array<{ id: string; active_plan?: BackendPlan | null }>;
      }>('/api/v1/customers?include_archived=false&limit=200');
      const next: PlansStore = {};
      for (const c of custRes.items) {
        if (c.active_plan) {
          next[c.id] = mapPlanRecord(c.active_plan);
        }
      }
      _plans = next;
      await setItem(PLANS_CACHE_KEY, JSON.stringify(_plans));
      return Object.values(_plans).map((r) => ({ plan: r.plan, installments: r.installments }));
    } catch {
      return Object.values(_plans).map((r) => ({ plan: r.plan, installments: r.installments }));
    }
  },

  async savePlan(customerId: string, plan: Plan, _installments: Installment[]): Promise<void> {
    const res = await apiRequest<{ plan: BackendPlan }>('/api/v1/installment-plans', {
      method: 'POST',
      body: {
        customer_id: customerId,
        total_paisa: plan.totalPaisa,
        advance_paisa: plan.advancePaisa,
        count: plan.count,
        frequency: plan.frequency,
        custom_day: plan.customDay ?? undefined,
        first_due_date: plan.firstDueDate,
        note: `${plan.count} installments plan`,
        source: 'manual',
      },
      idempotencyKey: `plan_${plan.id}`,
    });
    _plans[customerId] = mapPlanRecord(res.plan);
    await setItem(PLANS_CACHE_KEY, JSON.stringify(_plans));
  },

  async updateInstallments(customerId: string, installments: Installment[]): Promise<void> {
    const prev = _plans[customerId]?.installments ?? [];
    for (const inst of installments) {
      const old = prev.find((p) => p.id === inst.id);
      if (old && old.dueDate !== inst.dueDate) {
        await apiRequest(`/api/v1/installments/${inst.id}`, {
          method: 'PATCH',
          body: {
            due_date: inst.dueDate,
            reason: 'Rescheduled by shopkeeper',
          },
        });
      }
    }
    if (_plans[customerId]) {
      _plans[customerId] = { ..._plans[customerId], installments };
      await setItem(PLANS_CACHE_KEY, JSON.stringify(_plans));
    }
  },

  async seedDemoData(): Promise<void> {
    // Removed: app now runs strictly on real Supabase data.
  },

  async clear(): Promise<void> {
    _entries = {};
    _plans = {};
    _audit = [];
    await setItem(ENTRIES_CACHE_KEY, '{}');
    await setItem(PLANS_CACHE_KEY, '{}');
    await setItem(AUDIT_CACHE_KEY, '[]');
  },
};
