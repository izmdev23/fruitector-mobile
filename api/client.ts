import * as SecureStore from 'expo-secure-store';
import { Environment } from '../constants/environment';

const DEFAULT_TIMEOUT_MS = 15000;

const fetchWithTimeout = async (url: string, options: RequestInit, timeoutMs: number) => {
  if (!timeoutMs || timeoutMs <= 0) {
    return fetch(url, options);
  }

  const controller = options.signal ? null : new AbortController();
  const timeoutId = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const signal = options.signal || controller?.signal;

  try {
    return await fetch(url, { ...options, signal });
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
};

export const getApiBaseUrl = async () => {
  const storedUrl = await SecureStore.getItemAsync('api_base_url');
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  const fallbackUrl = `http://${Environment.API_URL}:${Environment.API_PORT}/api`;
  return storedUrl || envUrl || fallbackUrl;
};

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

const refreshAccessToken = async (): Promise<string | null> => {
  const refreshToken = await SecureStore.getItemAsync('refresh_token');
  if (!refreshToken) return null;

  try {
    const API_BASE_URL = await getApiBaseUrl();
    const response = await fetchWithTimeout(
      `${API_BASE_URL}/v1/auth/refresh`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken })
      },
      DEFAULT_TIMEOUT_MS
    );
    
    if (response.ok) {
      const data = await response.json();
      const newAccessToken = data.data?.access_token || data.access_token;
      if (newAccessToken) {
        await SecureStore.setItemAsync('access_token', newAccessToken);
        const newRefreshToken = data.data?.refresh_token || data.refresh_token;
        if (newRefreshToken) {
           await SecureStore.setItemAsync('refresh_token', newRefreshToken);
        }
        return newAccessToken;
      }
    }
    // Refresh failed or returned invalid response, clear tokens
    await SecureStore.deleteItemAsync('access_token');
    await SecureStore.deleteItemAsync('refresh_token');
    return null;
  } catch (e) {
    return null;
  }
};

export interface ApiResponse<T> {
  status: number;
  message: string;
  data: T | null;
  errorMessage: string | null;
}

interface FetchOptions extends RequestInit {
  params?: Record<string, string>;
  _isRetry?: boolean;
  timeoutMs?: number;
  skipAuth?: boolean;
}

export const apiClient = async <T>(endpoint: string, options: FetchOptions = {}): Promise<ApiResponse<T>> => {
  const token = await SecureStore.getItemAsync('access_token');
  
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (token && !options.skipAuth) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const API_BASE_URL = await getApiBaseUrl();
  let url = `${API_BASE_URL}${endpoint}`;
  if (options.params) {
    const searchParams = new URLSearchParams(options.params);
    url += `?${searchParams.toString()}`;
  }

  try {
    console.log(`[API Request] ${options.method || 'GET'} ${url}`);
    const { params, _isRetry, timeoutMs, skipAuth, ...fetchOptions } = options;
    const response = await fetchWithTimeout(
      url,
      {
        ...fetchOptions,
        headers,
      },
      timeoutMs ?? DEFAULT_TIMEOUT_MS
    );

    let data;
    const text = await response.text();
    try {
      data = text ? JSON.parse(text) : {};
    } catch (e) {
      data = text;
    }

    if (!response.ok) {
      if (response.status === 401 && !options._isRetry && !options.skipAuth) {
        if (!isRefreshing) {
          isRefreshing = true;
          refreshPromise = refreshAccessToken().finally(() => {
            isRefreshing = false;
            refreshPromise = null;
          });
        }
        
        // Wait for the ongoing refresh to finish
        const newToken = await refreshPromise;
        if (newToken) {
          // Token refreshed successfully, retry the original request
          return apiClient<T>(endpoint, { ...options, _isRetry: true });
        }
      }

      console.error(`\n========== API ERROR ==========`);
      console.error(`URL: ${options.method || 'GET'} ${url}`);
      console.error(`Status: ${response.status}`);
      console.error(`Payload:`, JSON.stringify(data, null, 2));
      console.error(`================================\n`);

      // Extract FastAPI error details
      let errorMsg = 'Server returned an error';
      if (data?.detail) {
        if (typeof data.detail === 'string') errorMsg = data.detail;
        else if (Array.isArray(data.detail)) errorMsg = data.detail.map((err: any) => err.msg || JSON.stringify(err)).join(', ');
      }

      return {
        status: response.status,
        message: 'Request failed',
        data: null,
        errorMessage: errorMsg,
      } as ApiResponse<T>;
    }

    // Try to normalize to ApiResponse format
    if (data && typeof data === 'object' && ('data' in data || 'errorMessage' in data)) {
      return {
        status: response.status,
        ...data,
      } as ApiResponse<T>;
    } else {
      return {
        status: response.status,
        message: 'Success',
        data: data as T,
        errorMessage: null,
      } as ApiResponse<T>;
    }
  } catch (error: any) {
    const isTimeout = error?.name === 'AbortError';
    console.error(`\n========== NETWORK ERROR ==========`);
    console.error(`URL: ${options.method || 'GET'} ${url}`);
    console.error(`Error:`, error?.message || error);
    console.error(`====================================\n`);

    return {
      status: 500,
      message: 'Network Error',
      data: null,
      errorMessage: isTimeout ? 'Request timed out' : (error?.message || 'An unexpected error occurred'),
    };
  }
};
