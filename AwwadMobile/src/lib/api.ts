import axios, { AxiosError, type AxiosRequestConfig } from 'axios';
import { useStore } from './store';
import type { ApiEnvelope, Pagination } from '../types';

export class ApiError extends Error {
  code: string;
  status: number;
  errors: Record<string, string[]> | null;

  constructor(
    message: string,
    code = 'error',
    status = 0,
    errors: Record<string, string[]> | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.errors = errors;
  }
}

const http = axios.create({ timeout: 20000 });

http.interceptors.request.use(config => {
  const { token, baseUrl } = useStore.getState();
  config.baseURL = baseUrl;
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

http.interceptors.response.use(
  response => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      const state = useStore.getState();
      if (state.token) {
        void state.logout();
      }
    }
    return Promise.reject(error);
  },
);

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  if (axios.isAxiosError(error)) {
    const response = error.response;
    const envelope = response?.data as Partial<ApiEnvelope<unknown>> | undefined;
    if (envelope && typeof envelope === 'object' && typeof envelope.message === 'string') {
      return new ApiError(
        envelope.message,
        envelope.error_code ?? 'error',
        response?.status ?? 0,
        envelope.errors ?? null,
      );
    }
    if (!response) {
      return new ApiError(
        'Network error. Check the API base URL and your connection.',
        'network_error',
        0,
        null,
      );
    }
    return new ApiError(error.message, 'http_error', response.status, null);
  }
  return new ApiError(error instanceof Error ? error.message : 'Unexpected error', 'error', 0, null);
}

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response = await http.request<ApiEnvelope<T>>(config);
    const envelope = response.data;
    if (!envelope || envelope.success !== true) {
      throw new ApiError(
        envelope?.message ?? 'Request failed',
        envelope?.error_code ?? 'error',
        response.status,
        envelope?.errors ?? null,
      );
    }
    return envelope.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export interface ListResult<T> {
  data: T[];
  pagination: Pagination | null;
}

async function getList<T>(
  url: string,
  params?: Record<string, unknown>,
): Promise<ListResult<T>> {
  try {
    const response = await http.get<ApiEnvelope<T[]>>(url, { params });
    const envelope = response.data;
    if (!envelope || envelope.success !== true) {
      throw new ApiError(
        envelope?.message ?? 'Request failed',
        envelope?.error_code ?? 'error',
        response.status,
        envelope?.errors ?? null,
      );
    }
    return { data: envelope.data ?? [], pagination: envelope.pagination ?? null };
  } catch (error) {
    throw toApiError(error);
  }
}

export const api = {
  get: <T>(url: string, params?: Record<string, unknown>) => request<T>({ method: 'GET', url, params }),
  post: <T>(url: string, data?: unknown) => request<T>({ method: 'POST', url, data }),
  put: <T>(url: string, data?: unknown) => request<T>({ method: 'PUT', url, data }),
  del: <T>(url: string) => request<T>({ method: 'DELETE', url }),
  getList,
};

export function firstErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.errors) {
      for (const messages of Object.values(error.errors)) {
        if (Array.isArray(messages) && messages.length > 0) {
          return messages[0];
        }
      }
    }
    return error.message;
  }
  return error instanceof Error ? error.message : 'Unexpected error';
}
