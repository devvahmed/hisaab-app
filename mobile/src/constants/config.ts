/**
 * Application feature flags & development configuration.
 * Toggle DEV_FIXED_OTP to false before pilot release.
 */
export const AuthConfig = {
  DEV_FIXED_OTP: process.env.EXPO_PUBLIC_DEV_FIXED_OTP !== 'false',
  DEV_FIXED_OTP_VALUE: process.env.EXPO_PUBLIC_DEV_FIXED_OTP_VALUE || '1234',
  OTP_RESEND_SECONDS: 30,
  DEFAULT_CITY: 'Karachi',
} as const;

export const ApiConfig = {
  BASE_URL: (process.env.EXPO_PUBLIC_API_BASE_URL || '').replace(/\/+$/, ''),
  VOICE_TIMEOUT_MS: 8000,
} as const;
