import type { Category, ItemType } from '../types';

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
};

export type TabParamList = {
  Dashboard: undefined;
  Bookings: undefined;
  Clients: undefined;
  Inventory: undefined;
  Settings: undefined;
};
