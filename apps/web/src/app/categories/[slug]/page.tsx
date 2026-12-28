'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Leaf,
  Package,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';
import { apiFetch } from '../../../lib/api';
import { CATALOG_CATEGORIES, findCategory } from '../../../lib/catalog';
import { CategoryIllustration } from '../../../components/Visuals';
import { MaterialCard } from '../../../components/MaterialCard';
import { useLocation } from '../../../components/Providers';

export default function CategoryDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const category = findCategory(slug || '');
  const { cityCode, cityName } = useLocation();

  const materialsQ = useQuery({
    queryKey: ['category-materials', cityCode],
    queryFn: () =>
      apiFetch<{ materials: WasteMaterialDTO[] }>(`/api/v1/waste/materials?cityCode=${cityCode}`),
  });

  const matched = useMemo(() => {
    if (!category) return [];
    const all = materialsQ.data?.materials ?? [];
    return category.materialSlugs
      .map((s) => all.find((m) => m.slug === s))
      .filter(Boolean) as WasteMaterialDTO[];
  }, [category, materialsQ.data]);

  const rates = matched.filter((m) => m.ratePerUnitInr > 0).map((m) => m.ratePerUnitInr);
  const fees = matched.filter((m) => m.disposalFeePerUnitInr > 0).map((m) => m.disposalFeePerUnitInr);
  const unit = matched[0]?.unit?.toLowerCase() || 'kg';

  const related = useMemo(() => {
    if (!category) return [];
    return CATALOG_CATEGORIES.filter(
      (c) => c.slug !== category.slug && c.categoryGroup === category.categoryGroup,
    ).slice(0, 4);
  }, [category]);

  if (!category) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Category not found</h1>
        <p className="mt-2 text-sm text-charcoal/60">This material category does not exist.</p>
        <Link href="/categories" className="btn-primary mt-6">
          <ArrowLeft className="h-4 w-4" /> Back to Marketplace
        </Link>
      </div>
    );
  }

  return (
    <div className="container-page space-y-8 py-8">
      <Link href="/categories" className="inline-flex items-center gap-1.5 text-xs font-bold text-charcoal/60 hover:text-emeraldBrand">
        <ArrowLeft className="h-3.5 w-3.5" /> All categories
      </Link>

      {/* Hero */}
      <section className="card overflow-hidden">
        <div className="grid grid-cols-1 gap-0 lg:grid-cols-[1.15fr_1.6fr]">
          <div className="p-5 sm:p-6">
            <div className="h-56 sm:h-64">
              <CategoryIllustration
                icon={category.icon}
                visual={category.visual}
                accent={category.accent}
                size="lg"
              />
            </div>
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:pl-0">
            <span className="eyebrow">{category.categoryGroup.replace('_', ' ')} collection</span>
            <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              {category.name}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-charcoal/70">{category.shortDesc}</p>

            <div className="mt-4 flex flex-wrap gap-2">
              {matched.map((m) => (
                <span key={m.id} className="rounded-full bg-softBg px-3 py-1.5 text-[11px] font-bold text-charcoal/70">
                  {m.name}
                </span>
              ))}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-softBg p-3">
                <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Estimated value</div>
                <div className="mt-1 text-sm font-extrabold text-emeraldBrand">
                  {rates.length > 0
                    ? `${formatINR(Math.min(...rates))} – ${formatINR(Math.max(...rates))}/${unit}`
                    : category.inspection
                      ? 'Assessment based'
                      : 'Inspection based'}
                </div>
              </div>
              <div className="rounded-2xl bg-softBg p-3">
                <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Disposal charges</div>
                <div className="mt-1 text-sm font-extrabold text-ink">
                  {fees.length > 0 ? `${formatINR(Math.min(...fees))}/${unit} +` : 'No disposal fee'}
                </div>
              </div>
              <div className="rounded-2xl bg-softBg p-3">
                <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Minimum pickup</div>
                <div className="mt-1 text-sm font-extrabold text-ink">
                  {matched[0] ? `${matched[0].minQty} ${matched[0].unit.toLowerCase()}` : '—'}
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/basket" className="btn-primary">
                Go to Pickup Basket <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href={`/categories?q=${encodeURIComponent(category.name)}`} className="btn-ghost">
                Compare materials
              </Link>
            </div>
            <p className="mt-3 text-[11px] text-charcoal/50">
              Pickup availability in {cityName}: {category.pickups.join(' · ')}. Rates are indicative and
              finalized after digital weight verification.
            </p>
          </div>
        </div>
      </section>

      {/* Details grid */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="card p-6">
          <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
            <CheckCircle2 className="h-4 w-4 text-emeraldBrand" /> Accepted materials
          </div>
          <ul className="mt-3 space-y-2 text-xs text-charcoal/70">
            {category.accepted.map((a) => (
              <li key={a} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emeraldBrand" /> {a}
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-6">
          <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
            <XCircle className="h-4 w-4 text-rose-500" /> Not accepted
          </div>
          <ul className="mt-3 space-y-2 text-xs text-charcoal/70">
            {category.rejected.map((a) => (
              <li key={a} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" /> {a}
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-6">
          <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
            <ShieldCheck className="h-4 w-4 text-emeraldBrand" /> Quality requirements
          </div>
          <ul className="mt-3 space-y-2 text-xs text-charcoal/70">
            {category.quality.map((a) => (
              <li key={a} className="flex items-start gap-2">
                <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emeraldBrand" /> {a}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Collection services */}
      <section className="card p-6">
        <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
          <CalendarClock className="h-4 w-4 text-emeraldBrand" /> Available collection services
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {category.pickups.map((p) => (
            <span key={p} className="rounded-full border border-emeraldBrand/15 bg-emeraldBrand/5 px-3 py-1.5 text-xs font-bold text-emeraldBrand">
              {p}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-charcoal/60">
          Add items to your pickup basket and choose your preferred collection type and slot at checkout.
          {category.inspection && ' This category requires physical inspection before final valuation.'}
        </p>
      </section>

      {/* Materials in category */}
      <section>
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-ink">Materials in {category.name}</h2>
            <p className="mt-1 text-xs text-charcoal/55">Indicative rates for {cityName}. Add to basket to schedule pickup.</p>
          </div>
        </div>
        {materialsQ.isLoading ? (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-3xl bg-emerald-950/[0.05]" />
            ))}
          </div>
        ) : matched.length === 0 ? (
          <div className="mt-4 card p-8 text-center text-sm text-charcoal/60">
            No active materials in this category for {cityName} right now.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {matched.map((m) => (
              <MaterialCard key={m.id} material={m} />
            ))}
          </div>
        )}
      </section>

      {/* Impact note */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emeraldBrand/15 bg-emeraldBrand/5 p-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emeraldBrand text-white">
            <Leaf className="h-5 w-5" />
          </span>
          <div>
            <div className="text-sm font-extrabold text-ink">Every kg counts</div>
            <p className="mt-0.5 text-xs text-charcoal/65">
              {matched[0]
                ? `Each ${matched[0].unit.toLowerCase()} of ${matched[0].name} recycled saves about ${matched[0].co2FactorKg} kg CO₂.`
                : 'Recycling verified materials reduces landfill load and CO₂ emissions.'}
            </p>
          </div>
        </div>
        <Link href="/sustainability" className="btn-ghost !py-2.5 !text-xs">
          <Package className="h-4 w-4" /> See our impact
        </Link>
      </section>

      {/* Related categories */}
      {related.length > 0 && (
        <section>
          <h2 className="font-display text-xl font-extrabold text-ink">Related categories</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {related.map((c) => (
              <Link key={c.slug} href={`/categories/${c.slug}`} className="card flex items-center gap-3 p-3 transition hover:-translate-y-0.5 hover:shadow-lift">
                <div className="h-14 w-14 shrink-0">
                  <CategoryIllustration icon={c.icon} visual={c.visual} accent={c.accent} size="sm" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-extrabold text-ink">{c.name}</div>
                  <div className="mt-0.5 truncate text-[10px] text-charcoal/55">{c.shortDesc}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
