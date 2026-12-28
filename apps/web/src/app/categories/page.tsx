'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Filter, Search, Tag, X } from 'lucide-react';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';
import { apiFetch } from '../../lib/api';
import { CATALOG_CATEGORIES, CITY_OPTIONS } from '../../lib/catalog';
import { CategoryCard, MaterialCard } from '../../components/MaterialCard';
import { useLocation } from '../../components/Providers';

const GROUPS = [
  { id: 'ALL', label: 'All categories' },
  { id: 'PAPER', label: 'Paper' },
  { id: 'PLASTIC', label: 'Plastic' },
  { id: 'METALS', label: 'Metals' },
  { id: 'ELECTRONIC_WASTE', label: 'E-Waste' },
  { id: 'GLASS', label: 'Glass' },
  { id: 'OTHER', label: 'Waste & Organic' },
];

const COLLECTION_TYPES = [
  { id: 'ALL', label: 'Any collection' },
  { id: 'Instant Pickup', label: 'Instant' },
  { id: 'Scheduled Pickup', label: 'Scheduled' },
  { id: 'Recurring Pickup', label: 'Recurring' },
  { id: 'Bulk Pickup', label: 'Bulk' },
];

const GRADES = [
  { id: 'ALL', label: 'Any condition' },
  { id: 'GRADE_A', label: 'Premium / Grade A' },
  { id: 'GRADE_B', label: 'Standard / Grade B' },
  { id: 'MIXED', label: 'Mixed lot' },
];

type SortKey = 'popular' | 'high' | 'low' | 'recent';

export default function CategoriesPage() {
  const { cityCode, setLocation } = useLocation();
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('ALL');
  const [collection, setCollection] = useState('ALL');
  const [grade, setGrade] = useState('ALL');
  const [sort, setSort] = useState<SortKey>('popular');
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    if (q) setSearch(q);
  }, []);

  const materialsQ = useQuery({
    queryKey: ['categories-materials', cityCode],
    queryFn: () =>
      apiFetch<{ materials: WasteMaterialDTO[] }>(`/api/v1/waste/materials?cityCode=${cityCode}`),
  });

  const couponsQ = useQuery({
    queryKey: ['coupons-public'],
    queryFn: () =>
      apiFetch<{ coupons: Array<{ code: string; description: string; discountValue: number; discountType: string }> }>(
        '/api/v1/coupons',
      ),
  });

  const materials = materialsQ.data?.materials ?? [];
  const q = search.trim().toLowerCase();

  const filteredCategories = useMemo(() => {
    return CATALOG_CATEGORIES.filter((c) => {
      if (group !== 'ALL' && c.categoryGroup !== group) return false;
      if (collection !== 'ALL' && !c.pickups.includes(collection)) return false;
      if (q) {
        const hay = `${c.name} ${c.shortDesc} ${c.accepted.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [group, collection, q]);

  const filteredMaterials = useMemo(() => {
    const list = materials.filter((m) => {
      if (group !== 'ALL' && m.categoryGroup !== group) return false;
      if (grade !== 'ALL' && m.grade !== grade) return false;
      if (q) {
        const hay = `${m.name} ${m.description} ${m.categoryGroup} ${m.slug}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (collection !== 'ALL') {
        const cat = CATALOG_CATEGORIES.find((c) => c.materialSlugs.includes(m.slug));
        if (!cat || !cat.pickups.includes(collection)) return false;
      }
      return true;
    });
    const sorted = [...list];
    if (sort === 'high') sorted.sort((a, b) => b.ratePerUnitInr - a.ratePerUnitInr);
    else if (sort === 'low') sorted.sort((a, b) => a.ratePerUnitInr - b.ratePerUnitInr);
    else if (sort === 'recent') sorted.sort((a, b) => b.slug.localeCompare(a.slug));
    else sorted.sort((a, b) => b.co2FactorKg - a.co2FactorKg);
    return sorted;
  }, [materials, group, grade, collection, q, sort]);

  const activeFilters = [group !== 'ALL', collection !== 'ALL', grade !== 'ALL', q.length > 0].filter(Boolean).length;

  function resetFilters() {
    setGroup('ALL');
    setCollection('ALL');
    setGrade('ALL');
    setSearch('');
  }

  return (
    <div className="container-page space-y-8 py-8">
      {/* Header */}
      <div className="rounded-[2rem] border border-emerald-950/[0.06] bg-gradient-to-br from-white via-softBg to-emerald-50 p-6 shadow-card sm:p-8">
        <div className="eyebrow">Waste categories marketplace</div>
        <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          What would you like to recycle today?
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-charcoal/65">
          Browse 15 recyclable material categories with live indicative rates for{' '}
          <strong className="text-ink">{cityCode.charAt(0) + cityCode.slice(1).toLowerCase()}</strong>. Add items to
          your pickup basket and schedule a doorstep pickup.
        </p>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search newspaper, plastic bottles, copper, e-waste…"
              className="input !pl-11"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-charcoal/40 hover:bg-softBg"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <select
            value={cityCode}
            onChange={(e) => {
              const city = CITY_OPTIONS.find((c) => c.code === e.target.value);
              setLocation({ cityCode: e.target.value, pincode: city?.defaultPincode });
            }}
            className="input !w-auto min-w-[180px] font-bold"
            aria-label="Select city"
          >
            {CITY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}, {c.state}
              </option>
            ))}
          </select>
        </div>

        {/* Group chips */}
        <div className="mt-4 flex flex-wrap gap-2">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroup(g.id)}
              className={`chip ${group === g.id ? 'chip-active' : ''}`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Coupon strip */}
      {(couponsQ.data?.coupons ?? []).length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-lime-300/60 bg-lime-50 px-4 py-3 text-xs text-emerald-950">
          <span className="inline-flex items-center gap-1.5 font-extrabold">
            <Tag className="h-4 w-4" /> Offers:
          </span>
          {(couponsQ.data?.coupons ?? []).map((c) => (
            <span key={c.code} className="rounded-full border border-emerald-900/10 bg-white px-3 py-1 font-semibold">
              <strong className="font-extrabold text-emeraldBrand">{c.code}</strong> · {c.description}
            </span>
          ))}
        </div>
      )}

      {/* Advanced filters */}
      <div className="card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-ink">
            <Filter className="h-4 w-4 text-emeraldBrand" />
            Filters {activeFilters > 0 && <span className="rounded-full bg-emeraldBrand px-2 py-0.5 text-[10px] text-white">{activeFilters}</span>}
          </div>
          <div className="flex items-center gap-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold outline-none"
              aria-label="Sort materials"
            >
              <option value="popular">Sort: Popularity</option>
              <option value="high">Sort: Highest estimated value</option>
              <option value="low">Sort: Lowest estimated value</option>
              <option value="recent">Sort: Recently added</option>
            </select>
            {activeFilters > 0 && (
              <button type="button" onClick={resetFilters} className="text-xs font-bold text-emeraldBrand hover:underline">
                Clear all
              </button>
            )}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="text-[11px] font-bold text-charcoal/60">Collection type</label>
            <select
              value={collection}
              onChange={(e) => setCollection(e.target.value)}
              className="mt-1 w-full rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold outline-none"
            >
              {COLLECTION_TYPES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-charcoal/60">Material condition</label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="mt-1 w-full rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold outline-none"
            >
              {GRADES.map((g) => (
                <option key={g.id} value={g.id}>{g.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-charcoal/60">Estimated value</label>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-1 w-full rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-left text-xs font-bold outline-none"
            >
              {sort === 'high' ? 'Highest value first' : sort === 'low' ? 'Lowest value first' : 'Any value — use sort'}
            </button>
          </div>
        </div>
      </div>

      {/* Category grid */}
      <section>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold text-ink">
            Material categories <span className="text-sm font-bold text-charcoal/40">({filteredCategories.length})</span>
          </h2>
        </div>
        {filteredCategories.length === 0 ? (
          <div className="mt-4 card p-10 text-center">
            <p className="text-sm font-bold text-ink">No categories match your search.</p>
            <button type="button" onClick={resetFilters} className="btn-primary mt-4 !py-2.5 !text-xs">
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-5">
            {filteredCategories.map((cat) => (
              <CategoryCard key={cat.slug} category={cat} materials={materials} />
            ))}
          </div>
        )}
      </section>

      {/* Materials grid */}
      <section>
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-ink">
              All materials <span className="text-sm font-bold text-charcoal/40">({filteredMaterials.length})</span>
            </h2>
            <p className="mt-1 text-xs text-charcoal/55">
              Indicative regional rates. Final valuation is confirmed after digital weighing at pickup.
            </p>
          </div>
          <Link href="/pricing" className="hidden items-center gap-1 text-xs font-extrabold text-emeraldBrand hover:underline sm:inline-flex">
            Full price list <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {materialsQ.isLoading ? (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-3xl bg-emerald-950/[0.05]" />
            ))}
          </div>
        ) : filteredMaterials.length === 0 ? (
          <div className="mt-4 card p-10 text-center">
            <p className="text-sm font-bold text-ink">No materials match these filters.</p>
            <button type="button" onClick={resetFilters} className="btn-primary mt-4 !py-2.5 !text-xs">
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredMaterials.map((m) => (
              <MaterialCard key={m.id} material={m} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
