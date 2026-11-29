/**
 * Application Theme Constants
 *
 * Requirements:
 * - White base (#FFFFFF)
 * - One emerald accent (#10A37F)
 * - Tint (#E8F7F2)
 * - Text (#111827 and #6B7280)
 * - Alert red (#E5484D)
 * - Minimum 56px touch targets (exceeds NFR-08 48dp)
 */

export const Colors = {
  white: '#FFFFFF',
  background: '#FFFFFF',
  surface: '#F9FAFB',
  surfaceAlt: '#F3F4F6',
  card: '#FFFFFF',
  cardBackground: '#F7F8FA',
  emeraldAccent: '#10A37F',
  primary: '#10A37F',
  primaryFixed: '#D1FAE5',
  primaryFixedDim: '#A7F3D0',
  tint: '#E8F7F2',
  secondaryContainer: '#E8F7F2',
  text: '#111827',
  textSecondary: '#6B7280',
  alertRed: '#E5484D',
  alert: '#E5484D',
  alertTint: '#FDECEC',
  border: '#E5E7EB',
  divider: '#F3F4F6',
  tabBar: {
    active: '#10A37F',
    inactive: '#6B7280',
    background: '#FFFFFF',
    border: '#E5E7EB',
  },
};

export const Layout = {
  minTouchTarget: 56, // 56px minimum touch target size
  minLinkTarget: 48,  // 48dp minimum touch target for secondary actions/links
  borderRadius: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  typography: {
    heading: 24,
    subheading: 18,
    body: 15,
    caption: 13,
    small: 11,
  },
};
