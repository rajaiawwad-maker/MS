import type { BookingStatus } from './types';

export const colors = {
  primary: '#007bff',
  primaryDark: '#0062cc',
  success: '#28a745',
  danger: '#dc3545',
  warning: '#ffc107',
  info: '#17a2b8',
  bg: '#f4f6f9',
  card: '#ffffff',
  text: '#212529',
  muted: '#6c757d',
  border: '#e2e6ea',
  white: '#ffffff',
  dark: '#343a40',
  warningText: '#856404',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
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
