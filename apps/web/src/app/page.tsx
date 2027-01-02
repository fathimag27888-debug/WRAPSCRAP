'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Factory,
  Leaf,
  MapPin,
  Package,
  Recycle,
  Repeat,
  Scale,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Truck,
  Zap,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { CATALOG_CATEGORIES } from '../lib/catalog';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';
import { CategoryCard, MaterialCard } from '../components/MaterialCard';
import { useAuth, useLocation } from '../components/Providers';

const QUICK_ACTIONS = [
  {
    title: 'Sell Scrap',
    desc: 'Get the best regional rates for paper, plastic, metal and e-waste.',
    href: '/categories',
    cta: 'Explore rates',
    icon: Recycle,
    visual: 'from-emerald-50 to-emerald-100',
    accent: 'text-emeraldBrand',
  },
  {
    title: 'Schedule Waste Pickup',
    desc: 'Pick a slot that works for you — instant or scheduled doorstep pickup.',
    href: '/basket',
    cta: 'Build basket',
    icon: CalendarClock,
    visual: 'from-sky-50 to-cyan-100',
    accent: 'text-sky-700',
  },
  {
    title: 'Request Garbage Collection',
    desc: 'Daily dry and wet waste picked up responsibly from your doorstep.',
    href: '/categories/household-dry-waste',
    cta: 'Book collection',
    icon: Trash2,
    visual: 'from-lime-50 to-green-100',
    accent: 'text-lime-700',
  },
  {
    title: 'Bulk Waste Collection',
    desc: 'Factory, warehouse, office and society scrap cleared in one go.',
    href: '/categories/bulk-industrial-scrap',
    cta: 'Get bulk quote',
    icon: Factory,
    visual: 'from-stone-50 to-stone-200',
    accent: 'text-stone-700',
  },
  {
    title: 'E-Waste Pickup',
    desc: 'Certified collection for phones, laptops, appliances and cables.',
    href: '/categories/electronic-waste',
    cta: 'Request pickup',
    icon: Zap,
    visual: 'from-violet-50 to-fuchsia-100',
    accent: 'text-violet-700',
  },
  {
    title: 'Recurring Pickup',
    desc: 'Weekly or monthly doorstep collection on a schedule you choose.',
    href: '/categories/organic-waste',
    cta: 'Set schedule',
    icon: Repeat,
    visual: 'from-amber-50 to-orange-100',
    accent: 'text-amber-700',
  },
];

const PROMO_BANNERS = [
  {
    id: 'news',
    eyebrow: 'Newspaper special',
    title: 'Turn Old Newspapers Into Money.',
    desc: 'Bundle your newspapers and get paid per kg with free doorstep pickup.',
    href: '/categories/newspaper-magazines',
    cta: 'Sell newspapers',
    visual: 'from-emeraldBrand via-forest to-emerald-900',
  },
  {
    id: 'earn',
    eyebrow: 'Scrap = value',
    title: 'Recycle More. Earn More.',
    desc: 'Copper, aluminium and e-waste fetch higher rates — get indicative values upfront.',
    href: '/pricing',
    cta: 'View live rates',
    visual: 'from-emerald-700 via-emeraldBrand to-teal-800',
  },
  {
    id: 'free',
    eyebrow: 'Limited offer',
    title: 'Free Pickup on Eligible Orders.',
    desc: 'Every pickup carries a ₹29 pickup fee. Instant pickups get ₹20 off with INSTANT20.',
    href: '/basket',
    cta: 'Apply coupon',
    visual: 'from-teal-700 via-emerald-700 to-forest',
  },
  {
    id: 'weekly',
    eyebrow: 'Zero effort',
    title: 'Schedule Your Weekly Waste Collection.',
    desc: 'Set a recurring pickup and never miss a collection day again.',
    href: '/how-it-works',
    cta: 'See how it works',
    visual: 'from-forest via-emerald-800 to-emeraldBrand',
  },
  {
    id: 'ewaste',
    eyebrow: 'Safe & certified',
    title: 'Responsible E-Waste Disposal.',
    desc: 'Phones, laptops and appliances collected by verified partners.',
    href: '/categories/electronic-waste',
    cta: 'Book e-waste pickup',
    visual: 'from-violet-800 via-indigo-700 to-emerald-800',
  },
];

const HOW_STEPS = [
  {
    title: 'Select your waste',
    desc: 'Browse material categories, check indicative rates and add items to your pickup basket.',
    icon: Package,
  },
  {
    title: 'Schedule doorstep pickup',
    desc: 'Choose your address, pickup slot and collection type — instant, scheduled or recurring.',
    icon: CalendarClock,
  },
  {
    title: 'Collector verifies materials',
    desc: 'A verified partner arrives, inspects and records digital weights at your doorstep.',
    icon: Scale,
  },
  {
    title: 'Get paid or dispose responsibly',
    desc: 'Approve the final valuation for instant wallet credit, or pay disposal fees via Razorpay.',
    icon: ShieldCheck,
  },
];

export default function HomePage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { cityCode, pincode, cityName } = useLocation();

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?next=/');
    }
  }, [authLoading, user, router]);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [aiQuery, setAiQuery] = useState('');
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);

  const materialsQ = useQuery({
    queryKey: ['home-materials', cityCode],
    queryFn: () =>
      apiFetch<{ materials: WasteMaterialDTO[] }>(`/api/v1/waste/materials?cityCode=${cityCode}`),
  });

  const statsQ = useQuery({
    queryKey: ['public-stats'],
    queryFn: () =>
      apiFetch<{
        stats: {
          completedPickups: number;
          totalWasteKg: number;
          totalCo2SavedKg: number;
          totalSettlementValueInr: number;
          activeHouseholds: number;
          verifiedCollectors: number;
          verifiedRecyclers: number;
        };
      }>('/api/v1/stats/public'),
  });

  const serviceQ = useQuery({
    queryKey: ['serviceability', pincode],
    queryFn: () =>
      apiFetch<{ serviceable: boolean; zone?: { name: string; state: string } | null }>(
        `/api/v1/waste/serviceability?pincode=${pincode}`,
      ),
    enabled: /^\d{6}$/.test(pincode),
  });

  useEffect(() => {
    const t = setInterval(() => setBannerIdx((i) => (i + 1) % PROMO_BANNERS.length), 6000);
    return () => clearInterval(t);
  }, []);

  const materials = materialsQ.data?.materials ?? [];
  const popularSlugs = [
    'newspaper',
    'pet-bottles',
    'aluminium',
    'laptops-computers',
    'cardboard',
    'iron-steel',
    'copper-brass',
    'glass-bottles',
  ];
  const popular = useMemo(() => {
    const bySlug = new Map(materials.map((m) => [m.slug, m]));
    return popularSlugs.map((s) => bySlug.get(s)).filter(Boolean) as WasteMaterialDTO[];
  }, [materials]);

  const stats = statsQ.data?.stats;
  const banner = PROMO_BANNERS[bannerIdx];

  if (authLoading || !user) {
    return (
      <div className="container-page py-20 text-center text-sm font-semibold text-charcoal/60">
        Opening sign in…
      </div>
    );
  }

  async function askAi(e: React.FormEvent) {
    e.preventDefault();
    if (!aiQuery.trim()) return;
    setAiBusy(true);
    try {
      const res = await apiFetch<{ reply: string }>('/api/v1/support/assistant', {
        method: 'POST',
        body: JSON.stringify({ message: aiQuery }),
      });
      setAiReply(res.reply);
    } catch (err) {
      setAiReply(err instanceof Error ? err.message : 'Please sign in to chat with WRAPSCRAP AI.');
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <div className="space-y-14 pb-6">
      {/* HERO */}
      <section className="container-page pt-5">
        <div className="relative overflow-hidden rounded-[2.25rem] border border-emerald-950/[0.06] bg-gradient-to-br from-white via-softBg to-emerald-50/70 shadow-card">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-limeBrand/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 rounded-full bg-emeraldBrand/10 blur-3xl" />
          <div className="relative grid grid-cols-1 items-center gap-8 p-6 sm:p-10 lg:grid-cols-2 lg:gap-6 lg:p-12">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-emeraldBrand/15 bg-white px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emeraldBrand shadow-soft">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emeraldBrand text-white">
                  <Leaf className="h-3 w-3" />
                </span>
                India&apos;s smart doorstep recycling marketplace
              </div>
              <h1 className="font-display mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
                Turn Your Waste <br className="hidden sm:block" />
                Into <span className="relative whitespace-nowrap text-emeraldBrand">Worth.
                  <svg className="absolute -bottom-1 left-0 h-2.5 w-full text-limeBrand" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden>
                    <path d="M2 7 C60 1 140 1 198 6" stroke="currentColor" strokeWidth="5" strokeLinecap="round" fill="none" />
                  </svg>
                </span>
              </h1>
              <p className="mt-5 max-w-lg text-sm leading-relaxed text-charcoal/70 sm:text-base">
                Sell your scrap, schedule doorstep collection and make recycling effortless with
                WRAPSCRAP. Fresh rates, verified collectors and live tracking — at quick-commerce
                speed.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/categories" className="btn-primary !px-6 !py-3.5 !text-sm">
                  Schedule a Pickup
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/categories" className="btn-ghost !px-6 !py-3.5 !text-sm">
                  Explore Materials
                </Link>
              </div>

              <div className="mt-6 flex items-center gap-2 rounded-2xl border border-emerald-950/[0.06] bg-white/80 px-3.5 py-2.5 text-xs font-semibold text-charcoal/75 shadow-soft backdrop-blur sm:inline-flex">
                <MapPin className="h-4 w-4 text-emeraldBrand" />
                {serviceQ.data ? (
                  serviceQ.data.serviceable ? (
                    <span>
                      Pickup available in <strong className="text-ink">{serviceQ.data.zone?.name}</strong> · {cityName} {pincode}
                    </span>
                  ) : (
                    <span>
                      Not yet in {pincode}. Try another city or pincode.
                    </span>
                  )
                ) : (
                  <span>Checking pickup availability in {cityName} {pincode}…</span>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-bold text-charcoal/60">
                <span className="inline-flex items-center gap-1.5">
                  <BadgeCheck className="h-4 w-4 text-emeraldBrand" /> Verified collectors
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Scale className="h-4 w-4 text-emeraldBrand" /> Digital weighing
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emeraldBrand" /> Secure Razorpay
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-emeraldBrand" /> Instant or scheduled slots
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.1, ease: 'easeOut' }}
              className="relative"
            >
              <div className="overflow-hidden rounded-[1.75rem] border border-white bg-white shadow-lift">
                <Image
                  src="/images/hero.jpg"
                  alt="WRAPSCRAP doorstep recycling pickup with newspapers, bottles, cans and e-waste"
                  width={1392}
                  height={752}
                  priority
                  className="h-auto w-full object-cover"
                />
              </div>
              <div className="absolute -bottom-3 left-4 flex items-center gap-2 rounded-2xl border border-emerald-950/[0.06] bg-white px-3.5 py-2.5 shadow-lift animate-float">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-limeBrand text-forest">
                  <Truck className="h-4 w-4" />
                </span>
                <div className="leading-tight">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-charcoal/50">Doorstep pickup</div>
                  <div className="text-xs font-extrabold text-ink">Instant or scheduled</div>
                </div>
              </div>
              <div className="absolute -right-1 top-4 hidden items-center gap-2 rounded-2xl border border-emerald-950/[0.06] bg-white px-3.5 py-2.5 shadow-lift sm:flex">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emeraldBrand/10 text-emeraldBrand">
                  <Recycle className="h-4 w-4" />
                </span>
                <div className="leading-tight">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-charcoal/50">Scrap payout</div>
                  <div className="text-xs font-extrabold text-ink">Credited to wallet</div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* PROMO BANNER CAROUSEL */}
      <section className="container-page">
        <div className={`relative overflow-hidden rounded-[2rem] bg-gradient-to-r ${banner.visual} p-7 text-white shadow-lift sm:p-10`}>
          <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-limeBrand/20 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 right-10 hidden gap-2 opacity-90 lg:flex">
            {[Package, Recycle, Zap].map((Icon, i) => (
              <span
                key={i}
                className="flex h-24 w-24 items-center justify-center rounded-3xl bg-white/10 backdrop-blur-sm"
                style={{ marginTop: i === 1 ? '2rem' : 0 }}
              >
                <Icon className="h-10 w-10 text-limeBrand" />
              </span>
            ))}
          </div>
          <div className="relative max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-limeBrand">
              <Sparkles className="h-3 w-3" /> {banner.eyebrow}
            </span>
            <h2 className="font-display mt-3 text-2xl font-extrabold leading-tight sm:text-3xl">{banner.title}</h2>
            <p className="mt-2 text-sm text-emerald-50/90">{banner.desc}</p>
            <Link href={banner.href} className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-limeBrand px-5 py-3 text-xs font-extrabold text-forest transition hover:bg-lime-300">
              {banner.cta} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="relative mt-6 flex items-center gap-3">
            <button
              type="button"
              aria-label="Previous offer"
              onClick={() => setBannerIdx((i) => (i - 1 + PROMO_BANNERS.length) % PROMO_BANNERS.length)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex gap-1.5">
              {PROMO_BANNERS.map((b, i) => (
                <button
                  key={b.id}
                  aria-label={`Show offer ${i + 1}`}
                  onClick={() => setBannerIdx(i)}
                  className={`h-1.5 rounded-full transition-all ${i === bannerIdx ? 'w-6 bg-limeBrand' : 'w-2 bg-white/40'}`}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Next offer"
              onClick={() => setBannerIdx((i) => (i + 1) % PROMO_BANNERS.length)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 transition hover:bg-white/25"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* QUICK ACTIONS */}
      <section className="container-page">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="eyebrow">Quick actions</div>
            <h2 className="font-display mt-1.5 text-2xl font-extrabold text-ink sm:text-3xl">What do you want to clear today?</h2>
          </div>
          <Link href="/categories" className="hidden text-xs font-extrabold text-emeraldBrand hover:underline sm:inline-flex">
            View all categories →
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_ACTIONS.map((a, i) => (
            <motion.div
              key={a.title}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: i * 0.05 }}
            >
              <Link
                href={a.href}
                className="group card flex items-center gap-4 p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-lift sm:p-5"
              >
                <div className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${a.visual} ${a.accent} transition-transform duration-300 group-hover:scale-105`}>
                  <a.icon className="h-7 w-7" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-base font-extrabold text-ink group-hover:text-emeraldBrand">{a.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-charcoal/60">{a.desc}</p>
                  <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-extrabold text-emeraldBrand">
                    {a.cta} <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="container-page">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="eyebrow">Shop by material</div>
            <h2 className="font-display mt-1.5 text-2xl font-extrabold text-ink sm:text-3xl">Waste categories marketplace</h2>
            <p className="mt-1.5 text-sm text-charcoal/60">Every recyclable category, priced by your city and verified on pickup.</p>
          </div>
          <Link href="/categories" className="hidden text-xs font-extrabold text-emeraldBrand hover:underline sm:inline-flex">
            All 15 categories →
          </Link>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-5">
          {CATALOG_CATEGORIES.map((cat) => (
            <CategoryCard key={cat.slug} category={cat} materials={materials} />
          ))}
        </div>
      </section>

      {/* POPULAR MATERIALS */}
      <section className="container-page">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="eyebrow">Popular right now</div>
            <h2 className="font-display mt-1.5 text-2xl font-extrabold text-ink sm:text-3xl">Top scrap materials in {cityName}</h2>
            <p className="mt-1.5 text-sm text-charcoal/60">Live indicative rates from your city. Final value confirmed by digital weighing.</p>
          </div>
          <Link href="/pricing" className="hidden text-xs font-extrabold text-emeraldBrand hover:underline sm:inline-flex">
            Full price list →
          </Link>
        </div>
        {materialsQ.isLoading ? (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-80 animate-pulse rounded-3xl bg-emerald-950/[0.05]" />
            ))}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {popular.map((m) => (
              <MaterialCard key={m.id} material={m} />
            ))}
          </div>
        )}
        <div className="mt-5 text-center sm:hidden">
          <Link href="/categories" className="btn-ghost !py-2.5 !text-xs">Browse all materials</Link>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="container-page">
        <div className="rounded-[2.25rem] border border-emerald-950/[0.06] bg-white p-6 shadow-card sm:p-10">
          <div className="text-center">
            <div className="eyebrow">How WRAPSCRAP works</div>
            <h2 className="font-display mt-1.5 text-2xl font-extrabold text-ink sm:text-3xl">Recycling, as easy as ordering groceries</h2>
          </div>
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {HOW_STEPS.map((s, i) => (
              <div key={s.title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-emeraldBrand/10 text-emeraldBrand">
                    <s.icon className="h-6 w-6" />
                    <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-emeraldBrand text-[11px] font-extrabold text-white">
                      {i + 1}
                    </span>
                  </span>
                  <h3 className="font-display text-base font-extrabold text-ink">{s.title}</h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-charcoal/65">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SUSTAINABILITY / IMPACT */}
      <section className="container-page">
        <div className="overflow-hidden rounded-[2.25rem] bg-gradient-to-br from-forest via-emeraldBrand to-emerald-800 p-6 text-white shadow-lift sm:p-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.1fr_1.4fr] lg:items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-limeBrand">
                <Leaf className="h-3 w-3" /> Measured impact
              </div>
              <h2 className="font-display mt-3 text-2xl font-extrabold leading-tight sm:text-3xl">Sustainability you can actually count.</h2>
              <p className="mt-3 text-sm leading-relaxed text-emerald-50/85">
                Every number below is computed from completed, weight-verified pickups on the
                WRAPSCRAP network — no fabricated live statistics.
              </p>
              <Link href="/sustainability" className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-limeBrand px-5 py-3 text-xs font-extrabold text-forest transition hover:bg-lime-300">
                Explore our impact <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[
                { label: 'Waste collected', value: `${(stats?.totalWasteKg ?? 0).toLocaleString('en-IN')} kg`, icon: Recycle },
                { label: 'CO₂ saved', value: `${(stats?.totalCo2SavedKg ?? 0).toLocaleString('en-IN')} kg`, icon: Leaf },
                { label: 'Completed pickups', value: stats?.completedPickups ?? 0, icon: ShieldCheck },
                { label: 'Active households', value: stats?.activeHouseholds ?? 0, icon: MapPin },
                { label: 'Verified collectors', value: stats?.verifiedCollectors ?? 0, icon: Truck },
                { label: 'Verified recyclers', value: stats?.verifiedRecyclers ?? 0, icon: Factory },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm">
                  <s.icon className="h-5 w-5 text-limeBrand" />
                  <div className="mt-3 text-xl font-extrabold">{s.value}</div>
                  <div className="mt-0.5 text-[11px] font-semibold text-emerald-50/70">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* AI ASSISTANT */}
      <section className="container-page">
        <div className="card grid grid-cols-1 items-center gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-emeraldBrand/10 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emeraldBrand">
              <Bot className="h-3.5 w-3.5" /> WRAPSCRAP AI · Gemini
            </div>
            <h2 className="font-display mt-3 text-2xl font-extrabold text-ink">Not sure what&apos;s recyclable?</h2>
            <p className="mt-2 text-sm leading-relaxed text-charcoal/65">
              Ask our AI concierge, powered by Google Gemini, about materials, rates, recycling
              guidelines or your latest pickup status. It uses live platform data — it will never invent a booking or a price.
            </p>
          </div>
          <div>
            <form onSubmit={askAi} className="flex gap-2">
              <input
                value={aiQuery}
                onChange={(e) => setAiQuery(e.target.value)}
                placeholder="e.g., How do I recycle old phones?"
                className="input"
              />
              <button type="submit" disabled={aiBusy} className="btn-primary shrink-0 !px-5">
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">{aiBusy ? 'Thinking…' : 'Ask'}</span>
              </button>
            </form>
            {aiReply && (
              <div className="mt-3 rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 p-4 text-xs leading-relaxed text-ink">
                {aiReply}
              </div>
            )}
            {!user && (
              <p className="mt-2 text-[11px] text-charcoal/50">
                Pickup-status questions require a signed-in account.{' '}
                <Link href="/login" className="font-bold text-emeraldBrand hover:underline">Sign in</Link>
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
