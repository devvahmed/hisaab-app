/**
 * apiClient.ts
 * Shared HTTP client for FastAPI backend (`/api/v1`).
 * Attaches Bearer access token, handles automatic 401 token refresh,
 * and parses PRD Section 12 structured error responses.
 */
import { ApiConfig } from '@/constants/config';
import { AuthStorage } from './authStorage';

export interface ApiErrorBody {
  code: string;
  message: string;
  retryable: boolean;
  field: string | null;
  trace_id?: string;
}

export class ApiError extends Error {
  status: number;
  code: string;
  retryable: boolean;
  field: string | null;

  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.message || `Request failed (${status})`);
    this.status = status;
    this.code = body.code || 'HTTP_ERROR';
    this.retryable = Boolean(body.retryable);
    this.field = body.field ?? null;
  }
}

export function getApiBaseUrl(): string {
  return (ApiConfig.BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');
}

async function tryRefreshToken(): Promise<string | null> {
  const session = await AuthStorage.getSession();
  if (!session?.refreshToken) return null;

  try {
    const resp = await fetch(`${getApiBaseUrl()}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { access_token?: string };
    if (!data.access_token) return null;

    await AuthStorage.saveAuthSession({
      ...session,
      accessToken: data.access_token,
    });
    return data.access_token;
  } catch {
    return null;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    idempotencyKey?: string;
    skipAuth?: boolean;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const method = options.method || 'GET';
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  const makeHeaders = async (overrideToken?: string): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {};
    if (!isFormData && options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }
    if (!options.skipAuth) {
      const token = overrideToken ?? (await AuthStorage.getSession())?.accessToken;
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  const execute = async (overrideToken?: string): Promise<Response> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 12000);
    try {
      return await fetch(url, {
        method,
        headers: await makeHeaders(overrideToken),
        body: isFormData
          ? (options.body as FormData)
          : options.body !== undefined
            ? JSON.stringify(options.body)
            : undefined,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  };

  let resp = await execute();

  if (resp.status === 401 && !options.skipAuth) {
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      resp = await execute(refreshed);
    }
  }

  if (!resp.ok) {
    let errBody: Partial<ApiErrorBody> = { message: `HTTP ${resp.status}` };
    try {
      const json = (await resp.json()) as { error?: ApiErrorBody; detail?: string };
      if (json.error) errBody = json.error;
      else if (typeof json.detail === 'string') errBody = { message: json.detail };
    } catch {}
    throw new ApiError(resp.status, errBody);
  }

  return (await resp.json()) as T;
}
