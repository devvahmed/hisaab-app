/**
 * Real Backend Auth & Shop Setup Service (`POST /api/v1/auth/*`, `PUT /api/v1/shop`).
 */
import { AuthConfig } from '@/constants/config';
import { ApiError, apiRequest } from './apiClient';
import { AuthStorage, UserSession } from './authStorage';

export interface RequestOtpResponse {
  success: boolean;
  phone: string;
  error?: string;
}

export interface VerifyOtpResponse {
  success: boolean;
  accessToken?: string;
  refreshToken?: string;
  user?: UserSession;
  isNewUser?: boolean;
  error?: string;
}

export interface SaveShopParams {
  phone: string;
  shopName: string;
  ownerName: string;
  city: string;
}

export interface SaveShopResponse {
  success: boolean;
  user?: UserSession;
  error?: string;
}

interface BackendTokenResponse {
  access_token: string;
  refresh_token: string;
  user: {
    id: string;
    phone: string;
    name: string;
    store_name: string;
    role: 'merchant';
  };
}

interface BackendShopResponse {
  id: string;
  owner_id: string;
  name: string;
  owner_name: string;
  city: string;
  currency: string;
}

export const AuthApi = {
  async requestOtp(phone: string): Promise<RequestOtpResponse> {
    try {
      await apiRequest('/api/v1/auth/otp/request', {
        method: 'POST',
        body: { phone },
        skipAuth: true,
      });
      return { success: true, phone };
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'NETWORK_ERROR';
      return { success: false, phone, error: code };
    }
  },

  async verifyOtp(phone: string, otp: string): Promise<VerifyOtpResponse> {
    try {
      const data = await apiRequest<BackendTokenResponse>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: { phone, otp: otp.trim() },
        skipAuth: true,
      });

      const user: UserSession = {
        id: data.user.id,
        phone: data.user.phone,
        name: data.user.name || '',
        storeName: data.user.store_name || '',
        city: AuthConfig.DEFAULT_CITY,
        role: 'merchant',
      };

      await AuthStorage.saveAuthSession({
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        user,
      });

      return {
        success: true,
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        user,
        isNewUser: !user.storeName.trim(),
      };
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'INVALID_OTP';
      return { success: false, error: code };
    }
  },

  async saveShopProfile(params: SaveShopParams): Promise<SaveShopResponse> {
    const cleanShop = params.shopName.trim();
    const cleanOwner = params.ownerName.trim();
    const cleanCity = params.city.trim() || AuthConfig.DEFAULT_CITY;

    if (!cleanShop || !cleanOwner) {
      return { success: false, error: 'SAVE_FAILED' };
    }

    try {
      const shop = await apiRequest<BackendShopResponse>('/api/v1/shop', {
        method: 'PUT',
        body: {
          name: cleanShop,
          owner_name: cleanOwner,
          city: cleanCity,
          currency: 'PKR',
        },
      });

      const session = await AuthStorage.getSession();
      const user: UserSession = {
        id: session?.user.id ?? shop.owner_id,
        phone: session?.user.phone ?? params.phone,
        name: shop.owner_name,
        storeName: shop.name,
        city: shop.city,
        role: 'merchant',
      };

      if (session) {
        await AuthStorage.saveAuthSession({
          ...session,
          user,
        });
      }

      return { success: true, user };
    } catch {
      return { success: false, error: 'SAVE_FAILED' };
    }
  },

  getExistingUserProfile(phone: string): UserSession {
    return {
      id: '',
      phone,
      name: '',
      storeName: '',
      city: AuthConfig.DEFAULT_CITY,
      role: 'merchant',
    };
  },
};
