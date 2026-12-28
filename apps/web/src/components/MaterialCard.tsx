'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Minus, Plus, ShieldCheck } from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';
import { MATERIAL_ART } from '../lib/catalog';
import { useAuth, useBasket } from './Providers';
import { CategoryIllustration } from './Visuals';
import type { CatalogCategory } from '../lib/catalog';

const INSPECTION_SLUGS = new Set([
  'appliances',
  'electrical-cables',
  'bulky-furniture-appliances',
  'copper-brass',
  'bulk-industrial-scrap',
  'laptops-computers',
]);

export function MaterialPrice({ material }: { material: WasteMaterialDTO }) {
  if (material.disposalFeePerUnitInr > 0) {
    return (
      <div className="text-right">
        <div className="text-sm font-extrabold text-amber-700">
          {formatINR(material.disposalFeePerUnitInr)}
          <span className="text-[11px] font-bold text-amber-700/70">/{material.unit.toLowerCase()}</span>
        </div>
        <div className="text-[10px] font-bold uppercase tracking-wide text-charcoal/40">Disposal fee</div>
      </div>
    );
  }
  return (
    <div className="text-right">
      <div className="text-sm font-extrabold text-emeraldBrand">
        +{formatINR(material.ratePerUnitInr)}
        <span className="text-[11px] font-bold text-emeraldBrand/70">/{material.unit.toLowerCase()}</span>
      </div>
      <div className="text-[10px] font-bold uppercase tracking-wide text-charcoal/40">
        {INSPECTION_SLUGS.has(material.slug) ? 'Indicative · Inspection' : 'Indicative rate'}
      </div>
    </div>
  );
}

export function MaterialCard({ material }: { material: WasteMaterialDTO }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const { items, addItem, setQty } = useBasket();
  const inBasket = items.find((i) => i.materialId === material.id);

  function requireLogin(): boolean {
    if (user) return true;
    router.push(`/login?next=${encodeURIComponent(pathname || '/')}`);
    return false;
  }
  const art = MATERIAL_ART[material.slug] ?? {
    visual: 'from-emerald-50 to-emerald-100',
    icon: 'package' as const,
  };
  const step = material.unit === 'KG' && material.minQty < 1 ? 0.5 : 1;

  return (
    <div className="group card flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift">
      <Link href={`/materials/${material.slug}`} className="block p-3 pb-0">
        <div className="h-36">
          <CategoryIllustration
            icon={art.icon}
            visual={art.visual}
            size="md"
            className="transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <span className="rounded-full bg-softBg px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-emeraldBrand">
            {material.categoryGroup.replace('_', ' ')}
          </span>
          <MaterialPrice material={material} />
        </div>
        <Link href={`/materials/${material.slug}`} className="mt-2">
          <h3 className="font-display text-sm font-extrabold leading-snug text-ink group-hover:text-emeraldBrand">
            {material.name}
          </h3>
        </Link>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-charcoal/60">
          {material.description}
        </p>
        <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-charcoal/50">
          <ShieldCheck className="h-3.5 w-3.5 text-emeraldBrand" />
          Min {material.minQty} {material.unit.toLowerCase()} · {material.co2FactorKg} kg CO₂ saved/{material.unit.toLowerCase()}
        </div>

        <div className="mt-4 flex-1" />
        {inBasket ? (
          <div className="flex items-center justify-between rounded-2xl bg-emeraldBrand p-1.5 text-white">
            <button
              type="button"
              aria-label={`Reduce ${material.name}`}
              onClick={() => setQty(material.id, Math.max(0, Math.round((inBasket.qty - step) * 100) / 100))}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 transition hover:bg-white/25"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="text-xs font-extrabold">
              {inBasket.qty} {material.unit.toLowerCase()}
            </span>
            <button
              type="button"
              aria-label={`Add ${material.name}`}
              onClick={() => setQty(material.id, Math.round((inBasket.qty + step) * 100) / 100)}
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15 transition hover:bg-white/25"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (!requireLogin()) return;
              addItem(material, material.minQty);
            }}
            className="btn-primary w-full !rounded-2xl !py-2.5 !text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add to Pickup Basket
          </button>
        )}
      </div>
    </div>
  );
}

export function CategoryCard({
  category,
  materials,
}: {
  category: CatalogCategory;
  materials: WasteMaterialDTO[];
}) {
  const matched = materials.filter(
    (m) => m.categoryGroup === category.categoryGroup && category.materialSlugs.includes(m.slug),
  );
  const rates = matched.map((m) => m.ratePerUnitInr).filter((r) => r > 0);
  const fee = matched.map((m) => m.disposalFeePerUnitInr).filter((r) => r > 0);
  const priceLabel =
    rates.length > 0
      ? `Up to ${formatINR(Math.max(...rates))}/${matched[0]?.unit.toLowerCase() || 'kg'}`
      : fee.length > 0
        ? `From ${formatINR(Math.min(...fee))}/${matched[0]?.unit.toLowerCase() || 'kg'}`
        : 'Inspection based';

  return (
    <Link
      href={`/categories/${category.slug}`}
      className="group card flex flex-col overflow-hidden p-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
    >
      <div className="h-32">
        <CategoryIllustration
          icon={category.icon}
          visual={category.visual}
          accent={category.accent}
          size="md"
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="mt-3 flex flex-1 flex-col px-1 pb-1">
        <h3 className="font-display text-sm font-extrabold text-ink group-hover:text-emeraldBrand">
          {category.name}
        </h3>
        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-charcoal/60">
          {category.shortDesc}
        </p>
        <div className="mt-3 flex items-center justify-between">
          <span className="rounded-full bg-emeraldBrand/10 px-2.5 py-1 text-[10px] font-extrabold text-emeraldBrand">
            {priceLabel}
          </span>
          <span className="text-[11px] font-extrabold text-emeraldBrand opacity-0 transition group-hover:opacity-100">
            Explore →
          </span>
        </div>
      </div>
    </Link>
  );
}
