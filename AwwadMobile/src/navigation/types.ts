import type { Category, Expense, ExpenseType, ItemType } from '../types';

export type RootStackParamList = {
  Login: undefined;
  Settings: undefined;
  Tabs: undefined;
  BookingDetail: { id: number };
  BookingCreate: undefined;
  BookingEdit: { id: number };
  ClientDetail: { id: number };
  ClientForm: { id?: number };
  CategoryForm: { category?: Category };
  ItemTypeForm: { itemType?: ItemType };
  ExpenseForm: { expense?: Expense };
  ExpenseTypeForm: { expenseType?: ExpenseType };
};

export type TabParamList = {
  Dashboard: undefined;
  Bookings: undefined;
  Clients: undefined;
  Inventory: undefined;
  Expenses: undefined;
  Settings: undefined;
};
