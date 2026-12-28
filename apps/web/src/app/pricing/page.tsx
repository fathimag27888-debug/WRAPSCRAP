'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ArrowUpDown, Leaf, Search, Tag } from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';
import { apiFetch } from '../../lib/api';
import { CITY_OPTIONS } from '../../lib/catalog';
import { useLocation } from '../../components/Providers';

export default function PricingPage() {
  const { cityCode, setLocation } = useLocation();
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('ALL');
  const [sortHigh, setSortHigh] = useState(true);

  const { data, isLoading } = useQuery({
    queryKey: ['pricing', cityCode],
    queryFn: () =>
      apiFetch<{ materials: WasteMaterialDTO[] }>(`/api/v1/waste/materials?cityCode=${cityCode}`),
  });

  const couponsQ = useQuery({
    queryKey: ['pricing-coupons'],
    queryFn: () => apiFetch<{ coupons: any[] }>('/api/v1/coupons'),
  });

  const materials = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = (data?.materials ?? []).filter((m) => {
      if (group !== 'ALL' && m.categoryGroup !== group) return false;
      if (q && !`${m.name} ${m.description} ${m.categoryGroup}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) =>
      sortHigh ? b.ratePerUnitInr - a.ratePerUnitInr : a.ratePerUnitInr - b.ratePerUnitInr,
    );
  }, [data, search, group, sortHigh]);

  return (
    <div className="container-page space-y-6 py-8 sm:py-10">
      <div className="rounded-[2rem] border border-emerald-950/[0.06] bg-gradient-to-br from-white via-softBg to-emerald-50 p-6 shadow-card sm:p-8">
        <div className="eyebrow">Live material pricing</div>
        <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Transparent rates, verified at your doorstep
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-charcoal/65">
          Indicative rates per kg/piece for{' '}
          <strong className="text-ink">{cityCode.charAt(0) + cityCode.slice(1).toLowerCase()}</strong>. Final
          valuation is calculated authoritatively by the backend after physical digital weighing at pickup.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {CITY_OPTIONS.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setLocation({ cityCode: c.code, pincode: c.defaultPincode })}
              className={`chip ${cityCode === c.code ? 'chip-active' : ''}`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      {(() => {
        const coupons = couponsQ.data?.coupons ?? [];
        if (coupons.length === 0) return null;
        return (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-lime-300/60 bg-lime-50 px-4 py-3 text-xs text-emerald-950">
            <span className="inline-flex items-center gap-1.5 font-extrabold">
              <Tag className="h-4 w-4" /> Offers:
            </span>
            {coupons.map((c: any) => (
              <span key={c.code} className="rounded-full border border-emerald-900/10 bg-white px-3 py-1 font-semibold">
                <strong className="font-extrabold text-emeraldBrand">{c.code}</strong> · {c.description}
              </span>
            ))}
          </div>
        );
      })()}

      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search material…"
            className="input !py-2.5 !pl-10 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {['ALL', 'PAPER', 'PLASTIC', 'METALS', 'ELECTRONIC_WASTE', 'GLASS', 'OTHER'].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              className={`chip ${group === g ? 'chip-active' : ''}`}
            >
              {g === 'ALL' ? 'All' : g.replace('_', ' ')}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setSortHigh((v) => !v)} className="btn-ghost !py-2.5 !text-xs">
          <ArrowUpDown className="h-3.5 w-3.5" /> {sortHigh ? 'Highest value first' : 'Lowest value first'}
        </button>
      </div>

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-3xl bg-emerald-950/[0.05]" />
      ) : materials.length === 0 ? (
        <div className="card p-10 text-center text-sm text-charcoal/55">No materials match your filter.</div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="card hidden overflow-hidden md:block">
            <table className="w-full text-left text-xs">
              <thead className="bg-softBg uppercase text-charcoal/50">
                <tr>
                  <th className="px-5 py-3.5">Material</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Grade</th>
                  <th className="px-5 py-3.5">Unit</th>
                  <th className="px-5 py-3.5">Scrap payout (indicative)</th>
                  <th className="px-5 py-3.5">Disposal fee</th>
                  <th className="px-5 py-3.5">CO₂ saved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-950/[0.05]">
                {materials.map((m) => (
                  <tr key={m.id} className="transition hover:bg-softBg/60">
                    <td className="px-5 py-3.5">
                      <Link href={`/materials/${m.slug}`} className="font-extrabold text-ink hover:text-emeraldBrand">
                        {m.name}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">{String(m.categoryGroup).replace('_', ' ')}</td>
                    <td className="px-5 py-3.5">{String(m.grade).replace('_', ' ')}</td>
                    <td className="px-5 py-3.5">{m.unit}</td>
                    <td className="px-5 py-3.5 font-extrabold text-emeraldBrand">
                      {m.ratePerUnitInr > 0 ? `+${formatINR(m.ratePerUnitInr)}` : '—'}
                    </td>
                    <td className="px-5 py-3.5 font-bold text-amber-700">
                      {m.disposalFeePerUnitInr > 0 ? formatINR(m.disposalFeePerUnitInr) : '₹0'}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1 font-semibold text-emeraldBrand">
                        <Leaf className="h-3.5 w-3.5" /> {m.co2FactorKg} kg/{m.unit.toLowerCase()}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="space-y-3 md:hidden">
            {materials.map((m) => (
              <Link key={m.id} href={`/materials/${m.slug}`} className="card block p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-extrabold text-ink">{m.name}</div>
                    <div className="mt-0.5 text-[11px] text-charcoal/55">
                      {String(m.categoryGroup).replace('_', ' ')} · Grade {String(m.grade).replace('_', ' ')} · per {m.unit.toLowerCase()}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-emeraldBrand" />
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {m.ratePerUnitInr > 0 && (
                    <span className="rounded-full bg-emeraldBrand/10 px-3 py-1 font-extrabold text-emeraldBrand">
                      +{formatINR(m.ratePerUnitInr)}/{m.unit.toLowerCase()}
                    </span>
                  )}
                  {m.disposalFeePerUnitInr > 0 && (
                    <span className="rounded-full bg-amber-100 px-3 py-1 font-bold text-amber-800">
                      Fee {formatINR(m.disposalFeePerUnitInr)}/{m.unit.toLowerCase()}
                    </span>
                  )}
                  <span className="rounded-full bg-softBg px-3 py-1 font-semibold text-charcoal/60">
                    {m.co2FactorKg} kg CO₂ saved
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}

      <div className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div>
          <div className="text-sm font-extrabold text-ink">Ready to turn your waste into worth?</div>
          <p className="mt-1 text-xs text-charcoal/60">Add materials to your basket and schedule a doorstep pickup.</p>
        </div>
        <Link href="/categories" className="btn-primary !py-2.5 !text-xs">
          Explore Materials <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
