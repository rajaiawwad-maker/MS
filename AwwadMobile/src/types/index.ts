export interface Pagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  pagination?: Pagination | null;
  error_code?: string;
  errors?: Record<string, string[]> | null;
}

export interface User {
  id: number;
  name: string;
  username: string;
  email: string | null;
  phone: string | null;
  role_id: number;
  role_name: string;
  active: boolean;
  permissions: string[];
  lang: string;
  whatsapp_country_code?: string;
}

export interface LoginResponse {
  token_type: string;
  access_token: string;
  expires_at: string;
  user: User;
}

export interface Client {
  id: number;
  name: string;
  phone: string;
  alt_phone: string | null;
  country_code: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  active: number | boolean;
  bookings_count?: number;
  created_at?: string;
}

export type BookingStatus =
  | 'Draft'
  | 'Quotation'
  | 'Confirmed'
  | 'Change Requested'
  | 'Event Completed'
  | 'Closed'
  | 'Canceled';

export interface Booking {
  id: number;
  booking_number: string;
  client_id: number;
  date_from: string;
  date_to: string;
  location?: string | null;
  event_start_time?: string | null;
  event_end_time?: string | null;
  quoted_amount: number | string;
  dj_rak_amount: number | string;
  status: BookingStatus;
  payment_status?: string | null;
  internal_notes?: string | null;
  client_name?: string;
  client_phone?: string;
  client_country_code?: string | null;
  customer_confirmation_token?: string | null;
  created_at?: string;
}

export interface BookingItem {
  id: number;
  booking_id: number;
  item_type_id: number;
  quantity: number;
  rental_value: number | string;
  item_type_name?: string;
  category_name?: string;
}

export interface Payment {
  id: number;
  booking_id: number;
  amount: number | string;
  payment_date: string;
  payment_method?: string | null;
  notes?: string | null;
  collected_by?: number | null;
}

export interface BookingTotals {
  quoted_amount: number;
  dj_rak_amount: number;
  collected: number;
  pending: number;
}

export interface BookingDetail extends Booking {
  items: BookingItem[];
  payments: Payment[];
  invoice_url: string | null;
  confirmation_url: string | null;
  totals: BookingTotals;
}

export interface PendingPaymentRow {
  id: number;
  booking_number: string;
  quoted_amount: number | string;
  date_from: string;
  client_name: string;
  collected: number | string;
}

export interface TopClientRow {
  id: number;
  name: string;
  booking_count: number | string;
  total_value: number | string;
}

export interface DashboardStats {
  total_bookings: number;
  total_quoted: number;
  confirmed_count: number;
  pending_count: number;
  canceled_count: number;
  dj_rak_amount: number;
  collected: number;
  pending_balance: number;
  expenses: number;
  collection_pct: number;
  dj_rak_pct: number;
  item_types: {
    total_types: number;
    total_units: number;
    booked_units: number;
  };
  monthly: DashboardMonthStats[];
  recent: {
    upcoming_bookings: Booking[];
    pending_payments: PendingPaymentRow[];
    top_clients: TopClientRow[];
  };
}

export interface DashboardMonthStats {
  month: string;
  total_bookings: number;
  total_quoted: number;
  collected: number;
  pending_balance: number;
  dj_rak_amount: number;
}

export interface Category {
  id: number;
  name: string;
  description?: string | null;
  active: number | boolean;
}

export interface ItemType {
  id: number;
  name: string;
  category_id: number;
  category_name?: string;
  quantity: number;
  daily_rate: number | string;
  hourly_rate: number | string;
  description?: string | null;
  status?: string;
  active: number | boolean;
}

export interface InventoryItem {
  id: number;
  item_type_id: number;
  item_type_name?: string;
  category_name?: string;
  serial_number: string;
  asset_tag?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  status: string;
  purchase_date?: string | null;
  purchase_cost?: number | string | null;
  notes?: string | null;
  condition?: string | null;
  active: number | boolean;
}

export interface ExpenseType {
  id: number;
  name: string;
  description?: string | null;
  active: number | boolean;
}

export interface Expense {
  id: number;
  type_id: number;
  type_name?: string;
  date: string;
  amount: number | string;
  description?: string | null;
  payment_method?: string | null;
  reference?: string | null;
  booking_id?: number | null;
  booking_number?: string | null;
  notes?: string | null;
  user_name?: string | null;
  created_at?: string;
}

export interface ClientStatement {
  summary: {
    booked: number;
    collected: number;
    pending: number;
  };
  recent_bookings: Array<{
    id: number;
    booking_number: string;
    date_from: string;
    quoted_amount: number | string;
    status: BookingStatus;
    payment_status?: string | null;
  }>;
  recent_payments: Payment[];
}
