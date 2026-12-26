/**
 * customerStorage.ts  —  Real Supabase-backed customer service via FastAPI `/api/v1/customers`.
 * ZERO mock/demo seed data. Keeps a local cache only for fast reads/offline fallback.
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { Installment, Plan } from '@/ledger-engine';
import { ApiError, apiRequest } from './apiClient';
import { AuthStorage } from './authStorage';
import { LedgerEntryStorage } from './ledgerEntryStorage';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  mode: 'cash' | 'kistein';
  notes?: string;
  archivedAt?: string | null;
  balancePaisa?: number;
  plan?: Plan;
  createdAt: string;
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
  installments?: BackendInstallment[];
}

interface BackendCustomer {
  id: string;
  name: string;
  phone_e164: string;
  notes?: string | null;
  mode: 'cash' | 'kistein';
  balance_paisa: number;
  archived_at?: string | null;
  created_at: string;
  active_plan?: BackendPlan | null;
}

export function normalizePkPhone(input: string): string | null {
  let cleaned = input.trim().replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('+92')) cleaned = cleaned.slice(3);
  else if (cleaned.startsWith('92')) cleaned = cleaned.slice(2);
  else if (cleaned.startsWith('0')) cleaned = cleaned.slice(1);
  if (!/^3\d{9}$/.test(cleaned)) return null;
  return `+92${cleaned}`;
}

export function formatPkPhoneDisplay(input: string): string {
  const canonical = normalizePkPhone(input);
  if (!canonical) return input;
  const local = canonical.slice(3);
  return `0${local.slice(0, 3)} ${local.slice(3)}`;
}

function mapPlan(p: BackendPlan): Plan {
  return {
    id: p.id,
    customerId: p.customer_id,
    totalPaisa: p.total_paisa,
    advancePaisa: p.advance_paisa,
    count: p.count,
    frequency: p.frequency,
    customDay: p.custom_day,
    firstDueDate: p.first_due_date,
    status: p.status,
  };
}

function mapInstallments(p: BackendPlan): Installment[] {
  return (p.installments ?? []).map((i) => ({
    id: i.id,
    planId: i.plan_id,
    seq: i.seq,
    dueDate: i.due_date,
    amountPaisa: i.amount_paisa,
    paidPaisa: i.paid_paisa,
    status: i.status,
  }));
}

function mapCustomer(bc: BackendCustomer): Customer {
  return {
    id: bc.id,
    name: bc.name,
    phone: bc.phone_e164,
    mode: bc.mode,
    notes: bc.notes ?? undefined,
    archivedAt: bc.archived_at ?? null,
    balancePaisa: bc.balance_paisa ?? 0,
    plan: bc.active_plan ? mapPlan(bc.active_plan) : undefined,
    createdAt: bc.created_at.slice(0, 10),
  };
}

const CACHE_KEY = 'sbortix_customers_cache_v1';
let inMemoryCustomers: Customer[] = [];

async function persistCache(list: Customer[]): Promise<void> {
  inMemoryCustomers = list;
  const json = JSON.stringify(list);
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      try { localStorage.setItem(CACHE_KEY, json); } catch {}
    }
    return;
  }
  try { await SecureStore.setItemAsync(CACHE_KEY, json); } catch {}
}

async function readCache(): Promise<Customer[]> {
  if (inMemoryCustomers.length > 0) return inMemoryCustomers;
  let raw: string | null = null;
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      try { raw = localStorage.getItem(CACHE_KEY); } catch {}
    }
  } else {
    try { raw = await SecureStore.getItemAsync(CACHE_KEY); } catch {}
  }
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        inMemoryCustomers = parsed;
        return parsed;
      }
    } catch {}
  }
  return [];
}

async function fetchFromBackend(includeArchived = true): Promise<Customer[]> {
  const session = await AuthStorage.getSession();
  if (!session?.accessToken) {
    return [];
  }

  try {
    const data = await apiRequest<{ items: BackendCustomer[] }>(
      `/api/v1/customers?include_archived=${includeArchived ? 'true' : 'false'}&limit=200`,
    );
    const mapped = data.items.map(mapCustomer);
    // Sync active plans into LedgerEntryStorage cache as well
    for (const bc of data.items) {
      if (bc.active_plan) {
        await LedgerEntryStorage.cachePlan(
          bc.id,
          mapPlan(bc.active_plan),
          mapInstallments(bc.active_plan),
        );
      }
    }
    await persistCache(mapped);
    return mapped;
  } catch {
    return readCache();
  }
}

export const CustomerStorage = {
  async getAll(): Promise<Customer[]> {
    const list = await fetchFromBackend(true);
    return list.filter((c) => !c.archivedAt);
  },

  async getAllIncludingArchived(): Promise<Customer[]> {
    return fetchFromBackend(true);
  },

  async getArchived(): Promise<Customer[]> {
    const list = await fetchFromBackend(true);
    return list.filter((c) => Boolean(c.archivedAt));
  },

  async addCustomer(params: {
    id?: string;
    name: string;
    phone: string;
    mode: 'cash' | 'kistein';
    notes?: string;
    plan?: Plan;
    createdAt?: string;
  }): Promise<{ success: boolean; customer?: Customer; error?: string; errorField?: 'name' | 'phone' }> {
    const trimmedName = params.name.trim();
    if (!trimmedName) {
      return { success: false, error: 'Grahak ka naam likhein', errorField: 'name' };
    }

    const canonicalPhone = normalizePkPhone(params.phone);
    if (!canonicalPhone) {
      return { success: false, error: 'Number theek nahi, dobara likhein', errorField: 'phone' };
    }

    try {
      const created = await apiRequest<BackendCustomer>('/api/v1/customers', {
        method: 'POST',
        body: {
          name: trimmedName,
          phone: canonicalPhone,
          notes: params.notes?.trim() || undefined,
        },
        idempotencyKey: `cust_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      const mapped = mapCustomer(created);
      await persistCache([mapped, ...inMemoryCustomers.filter((c) => c.id !== mapped.id)]);
      return { success: true, customer: mapped };
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DUPLICATE_PHONE') {
        return { success: false, error: 'Yeh number pehle se mojood hai', errorField: 'phone' };
      }
      if (err instanceof ApiError && err.code === 'INVALID_PHONE') {
        return { success: false, error: 'Number theek nahi, dobara likhein', errorField: 'phone' };
      }
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Customer save nahi ho saka',
      };
    }
  },

  async updateCustomer(
    id: string,
    params: { name: string; phone: string; notes?: string },
  ): Promise<{ success: boolean; customer?: Customer; error?: string; errorField?: 'name' | 'phone' }> {
    const trimmedName = params.name.trim();
    if (!trimmedName) {
      return { success: false, error: 'Grahak ka naam likhein', errorField: 'name' };
    }
    const canonicalPhone = normalizePkPhone(params.phone);
    if (!canonicalPhone) {
      return { success: false, error: 'Number theek nahi, dobara likhein', errorField: 'phone' };
    }

    try {
      const updated = await apiRequest<BackendCustomer>(`/api/v1/customers/${id}`, {
        method: 'PATCH',
        body: {
          name: trimmedName,
          phone: canonicalPhone,
          notes: params.notes?.trim() ?? '',
        },
      });
      const mapped = mapCustomer(updated);
      await persistCache(inMemoryCustomers.map((c) => (c.id === id ? mapped : c)));
      return { success: true, customer: mapped };
    } catch (err) {
      if (err instanceof ApiError && err.code === 'DUPLICATE_PHONE') {
        return { success: false, error: 'Yeh number pehle se mojood hai', errorField: 'phone' };
      }
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Update nahi ho saka',
      };
    }
  },

  async archiveCustomer(id: string, _archivedAt: string): Promise<Customer | null> {
    try {
      const updated = await apiRequest<BackendCustomer>(`/api/v1/customers/${id}`, {
        method: 'PATCH',
        body: { archived: true },
      });
      const mapped = mapCustomer(updated);
      await persistCache(inMemoryCustomers.map((c) => (c.id === id ? mapped : c)));
      return mapped;
    } catch {
      return null;
    }
  },

  async unarchiveCustomer(id: string): Promise<Customer | null> {
    try {
      const updated = await apiRequest<BackendCustomer>(`/api/v1/customers/${id}`, {
        method: 'PATCH',
        body: { archived: false },
      });
      const mapped = mapCustomer(updated);
      await persistCache(inMemoryCustomers.map((c) => (c.id === id ? mapped : c)));
      return mapped;
    } catch {
      return null;
    }
  },

  async attachPlan(id: string, plan: Plan): Promise<Customer | null> {
    const existing = inMemoryCustomers.find((c) => c.id === id);
    if (!existing) return null;
    const updated: Customer = { ...existing, mode: 'kistein', plan };
    await persistCache(inMemoryCustomers.map((c) => (c.id === id ? updated : c)));
    return updated;
  },

  async resetToDefault(): Promise<Customer[]> {
    await LedgerEntryStorage.clear();
    inMemoryCustomers = [];
    return fetchFromBackend(true);
  },
};
