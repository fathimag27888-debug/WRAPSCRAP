'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  LogOut,
  MapPin,
  Menu,
  PackageCheck,
  Search,
  ShoppingBasket,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { WrapscrapLogo } from '@wrapscrap/ui';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';
import { apiFetch } from '../lib/api';
import { CITY_OPTIONS } from '../lib/catalog';
import { useAuth, useBasket, useLocation } from './Providers';

export function Navbar() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { count } = useBasket();
  const { cityCode, pincode, cityName, setLocation } = useLocation();

  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [pinDraft, setPinDraft] = useState(pincode);
  const [svcMsg, setSvcMsg] = useState<string | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const locRef = useRef<HTMLDivElement>(null);

  const materialsQ = useQuery({
    queryKey: ['nav-materials', cityCode],
    queryFn: () =>
      apiFetch<{ materials: WasteMaterialDTO[] }>(`/api/v1/waste/materials?cityCode=${cityCode}`),
    staleTime: 60_000,
  });

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (locRef.current && !locRef.current.contains(e.target as Node)) setLocOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  useEffect(() => {
    setPinDraft(pincode);
  }, [pincode]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = materialsQ.data?.materials ?? [];
    if (!q) return list.slice(0, 5);
    return list
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.categoryGroup.toLowerCase().includes(q) ||
          m.description.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [query, materialsQ.data]);

  async function checkPincode() {
    setSvcMsg(null);
    if (!/^\d{6}$/.test(pinDraft)) {
      setSvcMsg('Enter a valid 6-digit pincode');
      return;
    }
    try {
      const res = await apiFetch<{ serviceable: boolean; zone?: { code: string; name: string; state: string } | null }>(
        `/api/v1/waste/serviceability?pincode=${pinDraft}`,
      );
      if (res.serviceable && res.zone) {
        setLocation({ cityCode: res.zone.code, pincode: pinDraft });
        setSvcMsg(`Serviceable in ${res.zone.name}, ${res.zone.state}`);
        setTimeout(() => setLocOpen(false), 700);
      } else {
        setSvcMsg('This pincode is not serviceable yet. Try another city or pincode.');
      }
    } catch {
      setSvcMsg('Could not check serviceability. Try again.');
    }
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim().toLowerCase();
    const match = (materialsQ.data?.materials ?? []).find(
      (m) => m.name.toLowerCase().includes(q) || m.slug.includes(q),
    );
    setSearchOpen(false);
    if (match) router.push(`/materials/${match.slug}`);
    else router.push(`/categories?q=${encodeURIComponent(query.trim())}`);
  }

  const navLinks = [
    { href: '/categories', label: 'Materials' },
    { href: '/how-it-works', label: 'How It Works' },
    { href: '/pricing', label: 'Pricing' },
    { href: '/sustainability', label: 'Impact' },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-emerald-950/[0.06] bg-white/95 backdrop-blur-xl">
      <div className="container-page flex items-center gap-3 py-3 lg:gap-6">
        <Link href="/" className="shrink-0" aria-label="WRAPSCRAP Home">
          <WrapscrapLogo />
        </Link>

        {/* Location selector */}
        <div className="relative hidden md:block" ref={locRef}>
          <button
            type="button"
            onClick={() => setLocOpen((v) => !v)}
            className="flex items-center gap-2 rounded-2xl border border-emerald-950/[0.08] bg-softBg px-3 py-2 text-left transition hover:border-emeraldBrand/30"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emeraldBrand/10 text-emeraldBrand">
              <MapPin className="h-4 w-4" />
            </span>
            <span className="leading-tight">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-charcoal/50">
                Pickup in 15 min
              </span>
              <span className="flex items-center gap-1 text-xs font-extrabold text-ink">
                {cityName} {pincode}
                <ChevronDown className="h-3.5 w-3.5 text-charcoal/50" />
              </span>
            </span>
          </button>

          {locOpen && (
            <div className="absolute left-0 top-full z-50 mt-2 w-80 rounded-3xl border border-emerald-950/[0.08] bg-white p-4 shadow-lift animate-pop">
              <div className="text-xs font-extrabold uppercase tracking-wider text-charcoal/50">
                Choose your city
              </div>
              <div className="mt-2 max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {CITY_OPTIONS.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      setLocation({ cityCode: c.code, pincode: c.defaultPincode });
                      setPinDraft(c.defaultPincode);
                      setSvcMsg(null);
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-sm font-bold transition ${
                      cityCode === c.code
                        ? 'bg-emeraldBrand text-white'
                        : 'bg-softBg text-ink hover:bg-emerald-50'
                    }`}
                  >
                    <span>
                      {c.name}
                      <span className="ml-1 text-[11px] font-semibold opacity-70">{c.state}</span>
                    </span>
                    {cityCode === c.code && <span className="text-xs">✓</span>}
                  </button>
                ))}
              </div>
              <div className="mt-4 border-t border-emerald-950/[0.06] pt-3">
                <label className="text-xs font-bold text-ink">Check another pincode</label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    value={pinDraft}
                    maxLength={6}
                    onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
                    placeholder="6-digit pincode"
                    className="input !rounded-xl !py-2 text-xs"
                  />
                  <button type="button" onClick={checkPincode} className="btn-primary !rounded-xl !px-4 !py-2 !text-xs">
                    Check
                  </button>
                </div>
                {svcMsg && <p className="mt-2 text-[11px] font-semibold text-charcoal/70">{svcMsg}</p>}
              </div>
            </div>
          )}
        </div>

        {/* Search */}
        <div className="relative hidden flex-1 md:block" ref={searchRef}>
          <form onSubmit={submitSearch} className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
            <input
              value={query}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search newspaper, plastic, copper, e-waste…"
              className="w-full rounded-2xl border border-emerald-950/[0.08] bg-softBg py-3 pl-11 pr-4 text-sm outline-none transition focus:border-emeraldBrand focus:bg-white focus:ring-4 focus:ring-emeraldBrand/10"
            />
          </form>
          {searchOpen && (
            <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-3xl border border-emerald-950/[0.08] bg-white p-2 shadow-lift animate-pop">
              <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-charcoal/40">
                {query.trim() ? 'Search results' : 'Popular materials'}
              </div>
              {suggestions.length === 0 ? (
                <div className="px-3 py-4 text-xs text-charcoal/60">
                  No matching material. Press Enter to browse categories.
                </div>
              ) : (
                suggestions.map((m) => (
                  <Link
                    key={m.id}
                    href={`/materials/${m.slug}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-between rounded-2xl px-3 py-2.5 text-sm transition hover:bg-softBg"
                  >
                    <span className="font-bold text-ink">{m.name}</span>
                    <span className="text-xs font-bold text-emeraldBrand">
                      {m.disposalFeePerUnitInr > 0
                        ? `₹${m.disposalFeePerUnitInr}/${m.unit.toLowerCase()} fee`
                        : m.ratePerUnitInr > 0
                          ? `+₹${m.ratePerUnitInr}/${m.unit.toLowerCase()}`
                          : 'Inspection'}
                    </span>
                  </Link>
                ))
              )}
            </div>
          )}
        </div>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-4 text-xs font-bold text-charcoal/70 xl:flex">
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} className="transition hover:text-emeraldBrand">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user && (
            <Link
              href="/customer?tab=orders"
              className="hidden items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold text-charcoal/75 transition hover:bg-softBg hover:text-emeraldBrand sm:flex"
            >
              <PackageCheck className="h-4 w-4" />
              Orders
            </Link>
          )}
          {user && (
            <Link
              href="/customer?tab=wallet"
              className="hidden items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold text-charcoal/75 transition hover:bg-softBg hover:text-emeraldBrand lg:flex"
            >
              <Wallet className="h-4 w-4" />
              Wallet
            </Link>
          )}

          <Link
            href="/basket"
            className="relative flex items-center gap-2 rounded-2xl bg-emeraldBrand px-3.5 py-2.5 text-xs font-extrabold text-white shadow-soft transition hover:bg-forest active:scale-95"
          >
            <ShoppingBasket className="h-4 w-4" />
            <span className="hidden sm:inline">Basket</span>
            {count > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-limeBrand px-1 text-[10px] font-extrabold text-forest">
                {count}
              </span>
            )}
          </Link>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/customer"
                className="flex items-center gap-1.5 rounded-2xl border border-emerald-950/[0.08] bg-white px-3 py-2 text-xs font-bold text-ink transition hover:border-emeraldBrand/30"
              >
                <User className="h-3.5 w-3.5 text-emeraldBrand" />
                {user.name?.split(' ')[0] || user.phone}
              </Link>
              <button
                onClick={logout}
                className="rounded-2xl border border-emerald-950/[0.08] p-2.5 text-charcoal/60 transition hover:bg-rose-50 hover:text-rose-600"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-ghost hidden !rounded-2xl !px-4 !py-2.5 !text-xs sm:inline-flex">
              Login
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-2xl border border-emerald-950/[0.08] p-2.5 text-ink md:hidden"
            aria-label="Menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile bar */}
      <div className="container-page flex items-center gap-2 pb-3 md:hidden">
        <button
          type="button"
          onClick={() => setLocOpen((v) => !v)}
          className="flex min-w-0 items-center gap-1.5 rounded-xl bg-softBg px-2.5 py-2 text-[11px] font-bold text-ink"
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-emeraldBrand" />
          <span className="truncate">{cityName} {pincode}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileSearch((v) => !v)}
          className="flex flex-1 items-center gap-2 rounded-xl border border-emerald-950/[0.08] bg-softBg px-3 py-2 text-[11px] font-semibold text-charcoal/50"
        >
          <Search className="h-3.5 w-3.5" />
          Search waste, plastic, metal…
        </button>
      </div>

      {locOpen && (
        <div className="border-t border-emerald-950/[0.06] bg-white px-4 py-3 md:hidden">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {CITY_OPTIONS.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => {
                  setLocation({ cityCode: c.code, pincode: c.defaultPincode });
                  setPinDraft(c.defaultPincode);
                  setSvcMsg(null);
                }}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
                  cityCode === c.code ? 'bg-emeraldBrand text-white' : 'bg-softBg text-ink'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <input
              value={pinDraft}
              maxLength={6}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, ''))}
              placeholder="6-digit pincode"
              className="input !rounded-xl !py-2 text-xs"
            />
            <button type="button" onClick={checkPincode} className="btn-primary !rounded-xl !px-4 !py-2 !text-xs">
              Check
            </button>
          </div>
          {svcMsg && <p className="mt-2 text-[11px] font-semibold text-charcoal/70">{svcMsg}</p>}
        </div>
      )}

      {mobileSearch && (
        <div className="container-page pb-3 md:hidden">
          <form onSubmit={submitSearch} className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchOpen(true);
              }}
              placeholder="Search materials…"
              className="w-full rounded-2xl border border-emeraldBrand/30 bg-white py-2.5 pl-10 pr-3 text-sm outline-none focus:ring-4 focus:ring-emeraldBrand/10"
            />
          </form>
          {query.trim() && suggestions.length > 0 && (
            <div className="mt-2 space-y-1 rounded-2xl border border-emerald-950/[0.08] bg-white p-2 shadow-soft">
              {suggestions.map((m) => (
                <Link
                  key={m.id}
                  href={`/materials/${m.slug}`}
                  onClick={() => {
                    setMobileSearch(false);
                    setQuery('');
                  }}
                  className="block rounded-xl px-3 py-2 text-sm font-bold text-ink hover:bg-softBg"
                >
                  {m.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Mobile menu drawer */}
      {mobileOpen && (
        <div className="border-t border-emerald-950/[0.06] bg-white px-4 py-4 md:hidden">
          <div className="grid grid-cols-2 gap-2">
            {[
              { href: '/categories', label: 'All Materials' },
              { href: '/basket', label: 'Your Pickup Basket' },
              { href: '/customer', label: 'My Account' },
              { href: '/how-it-works', label: 'How It Works' },
              { href: '/pricing', label: 'Material Pricing' },
              { href: '/sustainability', label: 'Impact' },
              { href: '/collector', label: 'Collector Portal' },
              { href: '/recycler', label: 'Recycler Portal' },
              { href: '/admin', label: 'Admin' },
            ].map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-2xl bg-softBg px-3 py-3 text-xs font-bold text-ink"
              >
                {l.label}
              </Link>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            {user ? (
              <button onClick={logout} className="btn-ghost flex-1 !py-2.5 !text-xs">
                Sign out ({user.name || user.phone})
              </button>
            ) : (
              <>
                <Link href="/login" onClick={() => setMobileOpen(false)} className="btn-ghost flex-1 !py-2.5 !text-xs">
                  Login
                </Link>
                <Link href="/register" onClick={() => setMobileOpen(false)} className="btn-primary flex-1 !py-2.5 !text-xs">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
