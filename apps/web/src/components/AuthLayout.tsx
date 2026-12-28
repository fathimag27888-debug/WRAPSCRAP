'use client';

import React from 'react';
import Link from 'next/link';
import { CheckCircle2, Leaf, Recycle, ShieldCheck, Sparkles, Truck } from 'lucide-react';

export function AuthAlert({
  kind,
  children,
}: {
  kind: 'error' | 'success' | 'info';
  children: React.ReactNode;
}) {
  const styles =
    kind === 'error'
      ? 'border-rose-200 bg-rose-50 text-rose-800'
      : kind === 'success'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : 'border-amber-200 bg-amber-50 text-amber-900';
  const Icon = kind === 'success' ? CheckCircle2 : kind === 'error' ? ShieldCheck : Sparkles;
  return (
    <div className={`flex items-start gap-2 rounded-2xl border px-3.5 py-3 text-xs font-semibold leading-relaxed ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div>{children}</div>
    </div>
  );
}

export function AuthLayout({
  title,
  subtitle,
  children,
  wide,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="min-h-[calc(100vh-72px)] bg-[radial-gradient(circle_at_top_right,_rgba(163,230,53,0.16),_transparent_45%),linear-gradient(180deg,#f7faf7_0%,#eef7f1_100%)]">
      <div className="container-page flex min-h-[calc(100vh-72px)] items-center py-8 lg:py-12">
        <div className="grid w-full overflow-hidden rounded-[2rem] border border-emerald-950/[0.07] bg-white shadow-lift lg:grid-cols-[1.02fr_1fr]">
          {/* Branded artwork panel */}
          <div className="relative hidden overflow-hidden bg-gradient-to-br from-forest via-emeraldBrand to-[#0e8a58] p-10 text-white lg:flex lg:flex-col lg:justify-between">
            <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-limeBrand/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-emerald-300/20 blur-3xl" />
            <div className="relative">
              <Link href="/" className="inline-flex items-center gap-2.5">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-limeBrand text-forest">
                  <Recycle className="h-6 w-6" />
                </span>
                <span>
                  <span className="block font-display text-xl font-extrabold tracking-tight">WRAPSCRAP</span>
                  <span className="block text-[11px] font-semibold text-emerald-100/80">Your Waste. Our Responsibility.</span>
                </span>
              </Link>
              <h2 className="mt-10 max-w-sm font-display text-3xl font-extrabold leading-tight">
                Smart doorstep recycling, built for every role in the loop.
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-emerald-50/85">
                Households, collectors, recyclers and corporate partners share one secure, real-time platform.
              </p>
            </div>

            <div className="relative mt-10 space-y-3">
              {[
                { icon: Truck, title: 'Live pickup tracking', text: 'Verified collectors, digital weighing and instant updates.' },
                { icon: ShieldCheck, title: 'Role-based security', text: 'Separate dashboards with backend-verified permissions.' },
                { icon: Leaf, title: 'Measurable impact', text: 'Every completed pickup records verified CO₂ savings.' },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3 rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15">
                    <item.icon className="h-4.5 w-4.5 h-5 w-5 text-limeBrand" />
                  </span>
                  <div>
                    <div className="text-sm font-extrabold">{item.title}</div>
                    <div className="text-[11px] text-emerald-50/80">{item.text}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="relative mt-8 flex items-center gap-2 text-[11px] font-semibold text-emerald-100/70">
              <Sparkles className="h-3.5 w-3.5 text-limeBrand" />
              Secure sessions · Encrypted credentials · Audit logs
            </div>
          </div>

          {/* Form panel */}
          <div className={`flex flex-col justify-center px-5 py-8 sm:px-10 lg:py-12 ${wide ? '' : 'lg:px-12'}`}>
            <div className="mx-auto w-full max-w-md">
              <div className="mb-6 lg:hidden">
                <Link href="/" className="inline-flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emeraldBrand text-white">
                    <Recycle className="h-5 w-5" />
                  </span>
                  <span className="font-display text-lg font-extrabold text-ink">WRAPSCRAP</span>
                </Link>
              </div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink">{title}</h1>
              {subtitle && <p className="mt-1.5 text-sm text-charcoal/60">{subtitle}</p>}
              <div className="mt-6">{children}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
