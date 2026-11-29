import { AuthConfig } from '@/constants/config';
import { UserSession } from './authStorage';

export interface RequestOtpResponse {
  success: boolean;
  phone: string;
  error?: string;
}

export interface VerifyOtpResponse {
  success: boolean;
  accessToken?: string;
  refreshToken?: string;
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

/**
 * Auth & Shop Setup Service (Phase 1: Local/Mock implementation).
 * Uses AuthConfig.DEV_FIXED_OTP flag so real SMS/API can replace this in Phase 2.
 */
export const AuthApi = {
  async requestOtp(phone: string): Promise<RequestOtpResponse> {
    // When DEV_FIXED_OTP flag is enabled, skip any external SMS gateway call.
    if (AuthConfig.DEV_FIXED_OTP) {
      return {
        success: true,
        phone,
      };
    }

    // Phase 2 real SMS gateway integration goes here.
    return {
      success: true,
      phone,
    };
  },

  async verifyOtp(_phone: string, otp: string): Promise<VerifyOtpResponse> {
    if (AuthConfig.DEV_FIXED_OTP) {
      const isMatch = otp.trim() === AuthConfig.DEV_FIXED_OTP_VALUE;
      if (!isMatch) {
        return {
          success: false,
          error: 'INVALID_OTP',
        };
      }
      return {
        success: true,
        accessToken: 'mock_dev_access_token_15m',
        refreshToken: 'mock_dev_refresh_token_30d',
      };
    }

    // Phase 2 real backend verification goes here.
    return {
      success: false,
      error: 'INVALID_OTP',
    };
  },

  async saveShopProfile(params: SaveShopParams): Promise<SaveShopResponse> {
    const cleanShop = params.shopName.trim();
    const cleanOwner = params.ownerName.trim();
    const cleanCity = params.city.trim() || AuthConfig.DEFAULT_CITY;

    if (!cleanShop || !cleanOwner) {
      return {
        success: false,
        error: 'SAVE_FAILED',
      };
    }

    return {
      success: true,
      user: {
        id: `usr_${params.phone.replace(/[^0-9]/g, '').slice(-6)}`,
        phone: params.phone,
        name: cleanOwner,
        storeName: cleanShop,
        city: cleanCity,
        role: 'merchant',
      },
    };
  },

  getExistingUserProfile(phone: string): UserSession {
    return {
      id: `usr_${phone.replace(/[^0-9]/g, '').slice(-6)}`,
      phone,
      name: 'راشد بھائی',
      storeName: 'راشد جنرل اسٹور',
      city: AuthConfig.DEFAULT_CITY,
      role: 'merchant',
    };
  },
};
