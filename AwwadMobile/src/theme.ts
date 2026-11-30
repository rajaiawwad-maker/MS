import type { BookingStatus } from './types';

export const colors = {
  primary: '#4F46E5',
  primaryDark: '#4338CA',
  primarySoft: '#EEF2FF',
  accent: '#7C3AED',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  danger: '#E11D48',
  dangerSoft: '#FFE4E6',
  warning: '#F59E0B',
  warningSoft: '#FEF3C7',
  warningText: '#92400E',
  info: '#0EA5E9',
  infoSoft: '#E0F2FE',
  whatsapp: '#25D366',
  bg: '#F4F5FB',
  card: '#FFFFFF',
  text: '#111827',
  muted: '#6B7280',
  border: '#E8EAF1',
  white: '#FFFFFF',
  dark: '#1F2937',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
};

export const shadow = {
  card: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  floating: {
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 6,
  },
};

export function bookingStatusColor(status?: BookingStatus | string | null): string {
  switch (status) {
    case 'Draft':
      return colors.muted;
    case 'Quotation':
      return colors.info;
    case 'Confirmed':
      return colors.success;
    case 'Change Requested':
      return colors.warning;
    case 'Event Completed':
      return colors.primary;
    case 'Closed':
      return colors.dark;
    case 'Canceled':
      return colors.danger;
    default:
      return colors.muted;
  }
}

export function itemStatusColor(status?: string | null): string {
  switch (status) {
    case 'Available':
      return colors.success;
    case 'Rented':
      return colors.primary;
    case 'Maintenance':
    case 'Repair':
      return colors.warning;
    case 'Lost':
    case 'Damaged':
      return colors.danger;
    default:
      return colors.muted;
  }
}
