'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Leaf,
  Minus,
  Plus,
  Recycle,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';
import { apiFetch } from '../../../lib/api';
import {
  CATALOG_CATEGORIES,
  MATERIAL_ART,
  categoryForMaterialSlug,
} from '../../../lib/catalog';
import { CategoryIllustration } from '../../../components/Visuals';
import { MaterialCard, MaterialPrice } from '../../../components/MaterialCard';
import { useAuth, useBasket, useLocation } from '../../../components/Providers';

export default function MaterialDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params.slug) ? params.slug[0] : params.slug;
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const { cityCode, cityName, pincode } = useLocation();
  const { items, addItem, setQty } = useBasket();
  const [qty, setLocalQty] = useState<number | null>(null);

  const materialsQ = useQuery({
    queryKey: ['material-detail', cityCode],
    queryFn: () =>
      apiFetch<{ materials: WasteMaterialDTO[] }>(`/api/v1/waste/materials?cityCode=${cityCode}`),
  });

  const material = useMemo(
    () => (materialsQ.data?.materials ?? []).find((m) => m.slug === slug),
    [materialsQ.data, slug],
  );
  const category = categoryForMaterialSlug(slug || '');
  const art = MATERIAL_ART[slug || ''] ?? { visual: 'from-emerald-50 to-emerald-100', icon: 'package' as const };
  const inBasket = material ? items.find((i) => i.materialId === material.id) : undefined;

  const related = useMemo(() => {
    if (!material) return [];
    return (materialsQ.data?.materials ?? []).filter(
      (m) => m.id !== material.id && m.categoryGroup === material.categoryGroup,
    ).slice(0, 4);
  }, [materialsQ.data, material]);

  if (materialsQ.isLoading) {
    return (
      <div className="container-page py-10">
        <div className="h-96 animate-pulse rounded-[2rem] bg-emerald-950/[0.05]" />
      </div>
    );
  }

  if (!material) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Material not found</h1>
        <p className="mt-2 text-sm text-charcoal/60">This material is not available in {cityName} right now.</p>
        <Link href="/categories" className="btn-primary mt-6">
          <ArrowLeft className="h-4 w-4" /> Browse Materials
        </Link>
      </div>
    );
  }

  const isFee = material.disposalFeePerUnitInr > 0;
  const step = material.unit === 'KG' && material.minQty < 1 ? 0.5 : 1;
  const selectedQty = qty ?? inBasket?.qty ?? material.minQty;
  const categoriesForGroup = CATALOG_CATEGORIES.filter((c) => c.materialSlugs.includes(material.slug));
  const categoryMeta = category ?? categoriesForGroup[0];

  return (
    <div className="container-page space-y-8 py-8">
      <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-charcoal/50">
        <Link href="/categories" className="hover:text-emeraldBrand">Materials</Link>
        <span>/</span>
        {categoryMeta && (
          <>
            <Link href={`/categories/${categoryMeta.slug}`} className="hover:text-emeraldBrand">
              {categoryMeta.name}
            </Link>
            <span>/</span>
          </>
        )}
        <span className="text-ink">{material.name}</span>
      </div>

      <section className="card overflow-hidden">
        <div className="grid grid-cols-1 gap-0 lg:grid-cols-2">
          <div className="p-5 sm:p-6">
            <div className="h-72 sm:h-80">
              <CategoryIllustration
                icon={art.icon}
                visual={art.visual}
                accent={categoryMeta?.accent}
                size="lg"
                className="!h-full"
              />
            </div>
          </div>
          <div className="flex flex-col justify-center p-6 sm:p-8 lg:pl-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emeraldBrand/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-emeraldBrand">
                {material.categoryGroup.replace('_', ' ')}
              </span>
              <span className="rounded-full bg-softBg px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-charcoal/60">
                Grade {material.grade.replace('_', ' ')}
              </span>
              {categoryMeta?.inspection && (
                <span className="rounded-full bg-amber-100 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wide text-amber-800">
                  Inspection required
                </span>
              )}
            </div>
            <h1 className="font-display mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              {material.name}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-charcoal/70">{material.description}</p>

            <div className="mt-5 flex flex-wrap items-center gap-4 rounded-2xl bg-softBg p-4">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">
                  {isFee ? 'Disposal fee' : 'Indicative payout'}
                </div>
                <div className={`mt-0.5 text-2xl font-extrabold ${isFee ? 'text-amber-700' : 'text-emeraldBrand'}`}>
                  {isFee ? '' : '+'}
                  {formatINR(isFee ? material.disposalFeePerUnitInr : material.ratePerUnitInr)}
                  <span className="text-xs font-bold text-charcoal/50">/{material.unit.toLowerCase()}</span>
                </div>
              </div>
              <div className="h-10 w-px bg-emerald-950/10" />
              <div className="text-xs text-charcoal/65">
                <div className="font-bold text-ink">
                  {categoryMeta?.inspection ? 'Indicative — final value after inspection' : 'Indicative rate — final value after weighing'}
                </div>
                <div>
                  Min {material.minQty} {material.unit.toLowerCase()} · Up to {material.maxQty.toLocaleString('en-IN')} {material.unit.toLowerCase()}
                </div>
              </div>
            </div>

            {/* Quantity + CTA */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-950/10 bg-white p-1.5">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setLocalQty(Math.max(material.minQty, Math.round((selectedQty - step) * 100) / 100))}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-softBg text-ink transition hover:bg-emerald-50"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-[72px] text-center text-sm font-extrabold text-ink">
                  {selectedQty} {material.unit.toLowerCase()}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setLocalQty(Math.round((selectedQty + step) * 100) / 100)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-softBg text-ink transition hover:bg-emerald-50"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    router.push(`/login?next=${encodeURIComponent(pathname || `/materials/${slug}`)}`);
                    return;
                  }
                  if (inBasket) {
                    setQty(material.id, selectedQty);
                  } else {
                    addItem(material, selectedQty);
                  }
                  setLocalQty(null);
                }}
                className="btn-primary flex-1 sm:flex-none"
              >
                <Plus className="h-4 w-4" />
                {inBasket ? 'Update Pickup Basket' : 'Add to Pickup Basket'}
              </button>
              <Link href="/basket" className="btn-ghost">
                View Basket
              </Link>
            </div>
            <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-charcoal/55">
              <ShieldCheck className="h-3.5 w-3.5 text-emeraldBrand" />
              {categoryMeta?.pickups.join(' · ') || 'Scheduled Pickup'} · Serviceable in {cityName} {pincode}
            </p>
          </div>
        </div>
      </section>

      {/* Detail cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {categoryMeta ? (
          <>
            <div className="card p-6">
              <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                <CheckCircle2 className="h-4 w-4 text-emeraldBrand" /> Accepted material types
              </div>
              <ul className="mt-3 space-y-2 text-xs text-charcoal/70">
                {categoryMeta.accepted.map((a) => (
                  <li key={a} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emeraldBrand" /> {a}
                  </li>
                ))}
              </ul>
            </div>
            <div className="card p-6">
              <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                <XCircle className="h-4 w-4 text-rose-500" /> Rejected / restricted items
              </div>
              <ul className="mt-3 space-y-2 text-xs text-charcoal/70">
                {categoryMeta.rejected.map((a) => (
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
                {categoryMeta.quality.map((a) => (
                  <li key={a} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emeraldBrand" /> {a}
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : (
          <div className="card p-6 md:col-span-3 text-sm text-charcoal/60">
            Quality guidelines are reviewed by the collector during inspection at pickup.
          </div>
        )}
      </section>

      {/* Specs */}
      <section className="card p-6">
        <h2 className="font-display text-lg font-extrabold text-ink">Pickup & valuation details</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Unit</div>
            <div className="mt-1 text-sm font-bold text-ink">{material.unit === 'KG' ? 'Per kilogram' : 'Per piece'}</div>
          </div>
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Minimum collection</div>
            <div className="mt-1 text-sm font-bold text-ink">{material.minQty} {material.unit.toLowerCase()}</div>
          </div>
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Available services</div>
            <div className="mt-1 text-sm font-bold text-ink">{categoryMeta?.pickups.join(', ')}</div>
          </div>
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Environmental impact</div>
            <div className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-emeraldBrand">
              <Leaf className="h-4 w-4" /> {material.co2FactorKg} kg CO₂/{material.unit.toLowerCase()}
            </div>
          </div>
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-2xl bg-amber-50 p-4 text-xs text-amber-900">
          <Truck className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {isFee
              ? `A disposal/collection fee of ${formatINR(material.disposalFeePerUnitInr)} per ${material.unit.toLowerCase()} applies for this item. Instant pickup adds a ₹29 pickup fee.`
              : `Estimated scrap value is credited to your WRAPSCRAP wallet after you approve the verified weight and valuation at pickup. Instant pickup adds a ₹29 pickup fee; scheduled pickups are free.`}
          </span>
        </div>
      </section>

      {/* Related */}
      {related.length > 0 && (
        <section>
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-ink">Related materials</h2>
              <p className="mt-1 text-xs text-charcoal/55">More recyclables people sell in {cityName}.</p>
            </div>
            <Link href="/categories" className="text-xs font-extrabold text-emeraldBrand hover:underline">
              View all →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((m) => (
              <MaterialCard key={m.id} material={m} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
