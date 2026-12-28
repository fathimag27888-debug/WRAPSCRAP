import React from 'react';
import Link from 'next/link';
import { ArrowRight, Recycle } from 'lucide-react';

export function CorporatePage({
  eyebrow,
  title,
  summary,
  sections,
  ctaLabel = 'Schedule Your Waste Pickup',
  ctaHref = '/categories',
}: {
  eyebrow: string;
  title: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
  ctaLabel?: string;
  ctaHref?: string;
}) {
  return (
    <div className="container-page space-y-8 py-10 sm:py-14">
      <div className="relative overflow-hidden rounded-[2.25rem] border border-emerald-950/[0.06] bg-gradient-to-br from-white via-softBg to-emerald-50 p-7 shadow-card sm:p-10">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-limeBrand/20 blur-3xl" />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emeraldBrand/10 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-emeraldBrand">
            <Recycle className="h-3.5 w-3.5" /> {eyebrow}
          </span>
          <h1 className="font-display mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{title}</h1>
          <p className="mt-3 text-sm leading-relaxed text-charcoal/65 sm:text-base">{summary}</p>
          <div className="mt-6">
            <Link href={ctaHref} className="btn-primary">
              {ctaLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {sections.map((s) => (
          <div key={s.heading} className="card p-6 transition hover:-translate-y-0.5 hover:shadow-lift">
            <h2 className="font-display text-base font-extrabold text-ink">{s.heading}</h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/65">{s.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
