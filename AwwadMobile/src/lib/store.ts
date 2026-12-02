import { create } from 'zustand';
import * as storage from './storage';
import type { StoredLang } from './storage';
import type { User } from '../types';

interface AppState {
  hydrated: boolean;
  baseUrl: string;
  token: string | null;
  user: User | null;
  lang: StoredLang;
  whatsappCountryCode: string;
  hydrate: () => Promise<void>;
  setBaseUrl: (url: string) => Promise<void>;
  setLang: (lang: StoredLang) => Promise<void>;
  setWhatsappCountryCode: (code: string) => void;
  login: (token: string, user: User) => Promise<void>;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
}

export const useStore = create<AppState>(set => ({
  hydrated: false,
  baseUrl: storage.DEFAULT_BASE_URL,
  token: null,
  user: null,
  lang: 'en',
  whatsappCountryCode: '966',
  hydrate: async () => {
    const [baseUrl, token, user, lang, whatsappCountryCode] = await Promise.all([
      storage.getBaseUrl(),
      storage.getToken(),
      storage.getStoredUser(),
      storage.getLang(),
      storage.getWhatsappCountryCode(),
    ]);
    set({ baseUrl, token, user, lang, whatsappCountryCode, hydrated: true });
  },
  setBaseUrl: async (url: string) => {
    const clean = url.trim().replace(/\/+$/, '');
    await storage.setBaseUrl(clean);
    set({ baseUrl: clean });
  },
  setLang: async (lang: StoredLang) => {
    await storage.setLang(lang);
    set({ lang });
  },
  setWhatsappCountryCode: (code: string) => {
    const clean = (code ?? '').replace(/[^0-9]/g, '');
    if (clean.length > 0) {
      void storage.setWhatsappCountryCode(clean);
      set({ whatsappCountryCode: clean });
    }
  },
  login: async (token: string, user: User) => {
    await Promise.all([storage.setToken(token), storage.setStoredUser(user)]);
    set({ token, user });
  },
  setUser: (user: User) => {
    set({ user });
    void storage.setStoredUser(user);
  },
  logout: async () => {
    await Promise.all([storage.setToken(null), storage.setStoredUser(null)]);
    set({ token: null, user: null });
  },
}));

export function hasPermission(permission: string): boolean {
  const user = useStore.getState().user;
  if (!user) {
    return false;
  }
  if (user.role_name === 'Administrator') {
    return true;
  }
  return Array.isArray(user.permissions) && user.permissions.includes(permission);
}
