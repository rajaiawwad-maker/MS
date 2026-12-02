import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '../types';

const KEYS = {
  baseUrl: 'am.baseUrl',
  token: 'am.token',
  user: 'am.user',
  lang: 'am.lang',
  whatsappCountryCode: 'am.whatsappCountryCode',
} as const;

export const DEFAULT_BASE_URL = 'https://awwadevents.com/api/v1';

export type StoredLang = 'en' | 'ar';

export async function getBaseUrl(): Promise<string> {
  const value = await AsyncStorage.getItem(KEYS.baseUrl);
  return value && value.length > 0 ? value : DEFAULT_BASE_URL;
}

export async function setBaseUrl(url: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.baseUrl, url);
}

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.token);
}

export async function setToken(token: string | null): Promise<void> {
  if (token === null) {
    await AsyncStorage.removeItem(KEYS.token);
  } else {
    await AsyncStorage.setItem(KEYS.token, token);
  }
}

export async function getStoredUser(): Promise<User | null> {
  const raw = await AsyncStorage.getItem(KEYS.user);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export async function setStoredUser(user: User | null): Promise<void> {
  if (user === null) {
    await AsyncStorage.removeItem(KEYS.user);
  } else {
    await AsyncStorage.setItem(KEYS.user, JSON.stringify(user));
  }
}

export async function getLang(): Promise<StoredLang> {
  const value = await AsyncStorage.getItem(KEYS.lang);
  return value === 'ar' ? 'ar' : 'en';
}

export async function setLang(lang: StoredLang): Promise<void> {
  await AsyncStorage.setItem(KEYS.lang, lang);
}

export async function getWhatsappCountryCode(): Promise<string> {
  const value = await AsyncStorage.getItem(KEYS.whatsappCountryCode);
  return value && value.length > 0 ? value : '966';
}

export async function setWhatsappCountryCode(code: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.whatsappCountryCode, code);
}
