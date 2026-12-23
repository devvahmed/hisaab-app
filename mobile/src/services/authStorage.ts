import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'sbortix_auth_session_v2';
const LEGACY_ACCESS_KEY = 'sbortix_access_token';
const LEGACY_REFRESH_KEY = 'sbortix_refresh_token';
const LEGACY_USER_KEY = 'sbortix_user_profile';

// In-memory fallback for web SSR / restricted storage environments
const memoryStorage: Record<string, string> = {};

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.setItem(key, value);
    } catch {
      memoryStorage[key] = value;
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return localStorage.getItem(key);
    } catch {
      return memoryStorage[key] || null;
    }
  }
  return await SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.removeItem(key);
    } catch {
      delete memoryStorage[key];
    }
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {}
}

export interface UserSession {
  id: string;
  phone: string;
  name: string;
  storeName: string;
  city: string;
  role: 'merchant';
}

export interface StoredAuthSession {
  accessToken: string;
  refreshToken: string;
  user: UserSession;
  savedAt: string;
}

export const AuthStorage = {
  async saveAuthSession(params: {
    accessToken: string;
    refreshToken: string;
    user: UserSession;
  }): Promise<StoredAuthSession> {
    const payload: StoredAuthSession = {
      accessToken: params.accessToken,
      refreshToken: params.refreshToken,
      user: params.user,
      savedAt: new Date().toISOString(),
    };
    await setItem(SESSION_KEY, JSON.stringify(payload));
    return payload;
  },

  async getSession(): Promise<StoredAuthSession | null> {
    const raw = await getItem(SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as StoredAuthSession;
    } catch {
      return null;
    }
  },

  async getUserProfile(): Promise<UserSession | null> {
    const session = await this.getSession();
    return session?.user ?? null;
  },

  async clearSession(): Promise<void> {
    await Promise.all([
      deleteItem(SESSION_KEY),
      deleteItem(LEGACY_ACCESS_KEY),
      deleteItem(LEGACY_REFRESH_KEY),
      deleteItem(LEGACY_USER_KEY),
    ]);
  },
};
