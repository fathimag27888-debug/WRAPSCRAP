import React from 'react';
import Link from 'next/link';
import { Leaf, Mail, MapPin, Recycle, ShieldCheck, Truck } from 'lucide-react';
import { WrapscrapLogo } from '@wrapscrap/ui';

const COLUMNS = [
  {
    title: 'Marketplace',
    links: [
      { href: '/categories', label: 'All Material Categories' },
      { href: '/basket', label: 'Your Pickup Basket' },
      { href: '/pricing', label: 'Live Material Pricing' },
      { href: '/how-it-works', label: 'How WRAPSCRAP Works' },
      { href: '/sustainability', label: 'Sustainability Impact' },
    ],
  },
  {
    title: 'Solutions',
    links: [
      { href: '/households', label: 'For Households' },
      { href: '/businesses', label: 'For Businesses' },
      { href: '/become-collector', label: 'Become a Collector' },
      { href: '/become-recycler', label: 'Become a Recycler' },
      { href: '/customer', label: 'Customer Account' },
    ],
  },
  {
    title: 'Support & Legal',
    links: [
      { href: '/faq', label: 'FAQ' },
      { href: '/contact', label: 'Contact Us' },
      { href: '/about', label: 'About WRAPSCRAP' },
      { href: '/terms', label: 'Terms & Conditions' },
      { href: '/privacy', label: 'Privacy Policy' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-20 bg-forest text-emerald-50">
      <div className="container-page grid grid-cols-1 gap-10 py-14 md:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <div className="rounded-3xl bg-white/95 p-3 inline-block">
            <WrapscrapLogo subtitle="Your Waste. Our Responsibility." />
          </div>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-emerald-100/80">
            India&apos;s smart doorstep recycling and waste collection marketplace. Sell scrap,
            schedule pickups and track verified collectors live — just like quick commerce, for
            a cleaner planet.
          </p>
          <div className="mt-5 grid max-w-sm grid-cols-3 gap-2 text-[11px] font-bold">
            <div className="flex items-center gap-1.5 rounded-2xl bg-white/10 px-3 py-2">
              <Truck className="h-4 w-4 text-limeBrand" /> Doorstep Pickup
            </div>
            <div className="flex items-center gap-1.5 rounded-2xl bg-white/10 px-3 py-2">
              <ShieldCheck className="h-4 w-4 text-limeBrand" /> Verified Partners
            </div>
            <div className="flex items-center gap-1.5 rounded-2xl bg-white/10 px-3 py-2">
              <Recycle className="h-4 w-4 text-limeBrand" /> Traceable Recycling
            </div>
          </div>
          <div className="mt-5 space-y-1.5 text-xs text-emerald-100/70">
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5" /> ops@wrapscrap.in
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5" /> Mysuru · Bengaluru · Mangaluru, Karnataka
            </div>
          </div>
        </div>

        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h3 className="text-xs font-extrabold uppercase tracking-[0.16em] text-limeBrand">
              {col.title}
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-emerald-100/80">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition hover:text-limeBrand">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-white/10">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-[11px] text-emerald-100/60 sm:flex-row">
          <span>© {new Date().getFullYear()} WRAPSCRAP. All rights reserved.</span>
          <span className="inline-flex items-center gap-1.5">
            <Leaf className="h-3.5 w-3.5 text-limeBrand" />
            Your Waste. Our Responsibility. · INR (₹) · Asia/Kolkata
          </span>
        </div>
      </div>
    </footer>
  );
}
