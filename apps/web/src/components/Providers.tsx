'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AuthUserDTO } from '@wrapscrap/shared-types';
import { apiFetch, clearTokens, getRefreshToken, getToken, setTokens } from '../lib/api';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';
import { CITY_OPTIONS } from '../lib/catalog';
import { AiConcierge } from './AiConcierge';

interface AuthCtx {
  user: AuthUserDTO | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setSession: (accessToken: string, refreshToken: string, user: AuthUserDTO) => void;
  logout: () => void;
}

export interface BasketItem {
  materialId: string;
  slug: string;
  name: string;
  categoryGroup: string;
  grade?: string;
  unit: 'KG' | 'PIECE';
  ratePerUnitInr: number;
  disposalFeePerUnitInr: number;
  co2FactorKg: number;
  qty: number;
  condition?: string;
  note?: string;
  /** Set when the customer adds a custom item name that is not in the catalog. */
  customName?: string;
}

export interface BasketAddInput {
  id: string;
  slug: string;
  name: string;
  categoryGroup: string;
  grade?: string;
  unit: 'KG' | 'PIECE';
  ratePerUnitInr: number;
  disposalFeePerUnitInr: number;
  co2FactorKg: number;
  minQty?: number;
  qty?: number;
  customName?: string;
  condition?: string;
  note?: string;
}

interface BasketCtx {
  items: BasketItem[];
  count: number;
  addItem: (material: BasketAddInput, qty?: number) => void;
  setQty: (materialId: string, qty: number) => void;
  removeItem: (materialId: string) => void;
  updateItem: (materialId: string, patch: Partial<BasketItem>) => void;
  clear: () => void;
  hydrated: boolean;
}

interface LocationCtx {
  cityCode: string;
  pincode: string;
  cityName: string;
  setLocation: (next: { cityCode?: string; pincode?: string }) => void;
}

const AuthContext = createContext<AuthCtx | null>(null);
const BasketContext = createContext<BasketCtx | null>(null);
const LocationContext = createContext<LocationCtx | null>(null);
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000, retry: 1 } } });

const BASKET_KEY = 'wrapscrap_basket_v1';
const LOCATION_KEY = 'wrapscrap_location_v1';

export function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  // Basket + location state
  const [items, setItems] = useState<BasketItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [cityCode, setCityCode] = useState('MYSURU');
  const [pincode, setPincode] = useState('570017');
  const [apiOffline, setApiOffline] = useState(false);
  const [apiRecovering, setApiRecovering] = useState(false);

  async function refreshUser() {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<AuthUserDTO>('/api/v1/auth/me');
      setUser(res);
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  // Small error monitor: catches UI errors and watches API health. When the API
  // comes back, it refreshes queries automatically so the user does not reload.
  useEffect(() => {
    let cancelled = false;
    let wasOffline = false;
    const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    function onOffline() {
      wasOffline = true;
      setApiOffline(true);
    }

    async function checkApi() {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4000);
      try {
        const res = await fetch(`${apiBase}/health`, { signal: controller.signal });
        clearTimeout(timer);
        if (cancelled) return;
        const data = (await res.json().catch(() => ({}))) as {
          database?: { connected?: boolean };
        };
        if (!res.ok) {
          onOffline();
          return;
        }
        // If the API is up but the database is down, ask the API monitor to fix it now.
        if (data?.database?.connected === false) {
          setApiRecovering(true);
          fetch(`${apiBase}/health/errors/recover`).catch(() => undefined);
        } else {
          setApiRecovering(false);
        }
        if (wasOffline) {
          wasOffline = false;
          setApiOffline(false);
          queryClient.invalidateQueries();
        } else {
          setApiOffline(false);
        }
      } catch {
        clearTimeout(timer);
        if (!cancelled) {
          wasOffline = true;
          setApiOffline(true);
        }
      }
    }

    function onError(event: ErrorEvent) {
      console.warn('[WRAPSCRAP monitor] UI error:', event.message);
    }
    function onRejection(event: PromiseRejectionEvent) {
      console.warn('[WRAPSCRAP monitor] Unhandled request error:', event.reason);
    }

    window.addEventListener('wrapscrap-api-offline', onOffline);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    void checkApi();
    const poll = setInterval(() => void checkApi(), 8000);
    return () => {
      cancelled = true;
      clearInterval(poll);
      window.removeEventListener('wrapscrap-api-offline', onOffline);
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);

  useEffect(() => {
    refreshUser();
    try {
      const rawBasket = localStorage.getItem(BASKET_KEY);
      if (rawBasket) {
        const parsed = JSON.parse(rawBasket);
        if (Array.isArray(parsed)) setItems(parsed);
      }
      const rawLoc = localStorage.getItem(LOCATION_KEY);
      if (rawLoc) {
        const parsed = JSON.parse(rawLoc);
        if (parsed?.cityCode) setCityCode(parsed.cityCode);
        if (parsed?.pincode) setPincode(parsed.pincode);
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(BASKET_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota
    }
  }, [items, hydrated]);

  // A signed-out visitor must not keep a basket.
  useEffect(() => {
    if (!loading && !user) {
      setItems((prev) => (prev.length ? [] : prev));
    }
  }, [loading, user]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(LOCATION_KEY, JSON.stringify({ cityCode, pincode }));
    } catch {
      // ignore
    }
  }, [cityCode, pincode, hydrated]);

  function setSession(accessToken: string, refreshToken: string, nextUser: AuthUserDTO) {
    setTokens(accessToken, refreshToken);
    setUser(nextUser);
  }

  function logout() {
    const refreshToken = getRefreshToken();
    apiFetch('/api/v1/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: refreshToken || undefined }),
    }).catch(() => undefined);
    clearTokens();
    setUser(null);
    setItems([]);
  }

  function addItem(material: BasketAddInput, qty?: number) {
    if (!user) return;
    setItems((prev) => {
      const existing = prev.find((i) => i.materialId === material.id);
      const addQty = qty ?? material.minQty ?? 1;
      if (existing) {
        return prev.map((i) =>
          i.materialId === material.id ? { ...i, qty: Math.round((i.qty + addQty) * 100) / 100 } : i,
        );
      }
      return [
        ...prev,
        {
          materialId: material.id,
          slug: material.slug,
          name: material.name,
          categoryGroup: material.categoryGroup,
          grade: material.grade,
          unit: material.unit,
          ratePerUnitInr: material.ratePerUnitInr,
          disposalFeePerUnitInr: material.disposalFeePerUnitInr,
          co2FactorKg: material.co2FactorKg,
          qty: addQty,
          ...(material.customName ? { customName: material.customName } : {}),
          ...(material.condition ? { condition: material.condition } : {}),
          ...(material.note ? { note: material.note } : {}),
        },
      ];
    });
  }

  function setQty(materialId: string, qty: number) {
    setItems((prev) =>
      prev
        .map((i) => (i.materialId === materialId ? { ...i, qty: Math.max(0, qty) } : i))
        .filter((i) => i.qty > 0),
    );
  }

  function removeItem(materialId: string) {
    setItems((prev) => prev.filter((i) => i.materialId !== materialId));
  }

  function updateItem(materialId: string, patch: Partial<BasketItem>) {
    setItems((prev) => prev.map((i) => (i.materialId === materialId ? { ...i, ...patch } : i)));
  }

  function clear() {
    setItems([]);
  }

  const basketValue = useMemo<BasketCtx>(
    () => ({
      items,
      count: items.length,
      addItem,
      setQty,
      removeItem,
      updateItem,
      clear,
      hydrated,
    }),
    [items, hydrated, user],
  );

  const locationValue = useMemo<LocationCtx>(
    () => ({
      cityCode,
      pincode,
      cityName: CITY_OPTIONS.find((c) => c.code === cityCode)?.name || cityCode,
      setLocation: (next) => {
        if (next.cityCode) setCityCode(next.cityCode);
        if (next.pincode) setPincode(next.pincode);
      },
    }),
    [cityCode, pincode],
  );

  return (
          <QueryClientProvider client={queryClient}>
        <AuthContext.Provider value={{ user, loading, refreshUser, setSession, logout }}>
          <LocationContext.Provider value={locationValue}>
            <BasketContext.Provider value={basketValue}>
              {children}
              <AiConcierge />
              {(apiOffline || apiRecovering) && (
                <div className="fixed bottom-4 left-1/2 z-[100] -translate-x-1/2 rounded-2xl bg-amber-900 px-4 py-2.5 text-center text-xs font-bold text-white shadow-lift">
                  {apiOffline
                    ? 'WRAPSCRAP API is not reachable. The monitor is retrying automatically…'
                    : 'Database is reconnecting. The monitor is fixing it automatically…'}
                </div>
              )}
            </BasketContext.Provider>
          </LocationContext.Provider>
        </AuthContext.Provider>
      </QueryClientProvider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside Providers');
  return ctx;
}

export function useBasket() {
  const ctx = useContext(BasketContext);
  if (!ctx) throw new Error('useBasket must be used inside Providers');
  return ctx;
}

export function useLocation() {
  const ctx = useContext(LocationContext);
  if (!ctx) throw new Error('useLocation must be used inside Providers');
  return ctx;
}

export type { WasteMaterialDTO };
