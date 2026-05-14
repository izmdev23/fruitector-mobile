import { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../api/client';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

// In-memory cache store outside of React tree to persist across unmounts
const cacheStore = new Map<string, CacheEntry<any>>();

const DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes

interface UseCacheOptions {
  ttl?: number;
  enabled?: boolean;
}

export function useCache<T>(
  key: string,
  endpoint: string,
  options?: UseCacheOptions
) {
  const [data, setData] = useState<T | null>(() => {
    // Initialize from cache if valid
    const cached = cacheStore.get(key);
    if (cached && Date.now() - cached.timestamp < (options?.ttl || DEFAULT_TTL)) {
      return cached.data;
    }
    return null;
  });
  
  const [loading, setLoading] = useState<boolean>(!data && (options?.enabled !== false));
  const [error, setError] = useState<string | null>(null);
  
  const ttl = options?.ttl || DEFAULT_TTL;
  const enabled = options?.enabled !== false;

  const fetchData = useCallback(async (ignoreCache = false) => {
    if (!enabled) return;
    
    const now = Date.now();
    const cached = cacheStore.get(key);

    if (!ignoreCache && cached && now - cached.timestamp < ttl) {
      setData(cached.data);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const response = await apiClient<T>(endpoint);

    if (response.status >= 200 && response.status < 300 && response.data !== null) {
      setData(response.data);
      cacheStore.set(key, {
        data: response.data,
        timestamp: now,
      });
    } else {
      setError(response.errorMessage || 'Failed to fetch data');
    }
    setLoading(false);
  }, [key, endpoint, ttl, enabled]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const revalidate = () => {
    return fetchData(true);
  };

  const mutate = (newData: T) => {
    setData(newData);
    cacheStore.set(key, {
      data: newData,
      timestamp: Date.now(),
    });
  };

  return { data, loading, error, revalidate, mutate };
}

// Utility to manually invalidate cache for a specific key
export const invalidateCache = (key: string) => {
  cacheStore.delete(key);
};
