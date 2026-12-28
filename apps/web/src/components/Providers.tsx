'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AuthUserDTO } from '@wrapscrap/shared-types';
import { apiFetch, clearTokens, getRefreshToken, getToken, setTokens } from '../lib/api';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';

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

const CITY_NAMES: Record<string, string> = {
  MYSURU: 'Mysuru',
  BENGALURU: 'Bengaluru',
  MANGALURU: 'Mangaluru',
};

export function Providers({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [loading, setLoading] = useState(true);

  // Basket + location state
  const [items, setItems] = useState<BasketItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [cityCode, setCityCode] = useState('MYSURU');
  const [pincode, setPincode] = useState('570017');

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
      cityName: CITY_NAMES[cityCode] || cityCode,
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
          <BasketContext.Provider value={basketValue}>{children}</BasketContext.Provider>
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
