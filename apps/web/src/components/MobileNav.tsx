'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, LayoutGrid, ShoppingBasket, PackageCheck, User } from 'lucide-react';
import { useBasket } from './Providers';

export function MobileNav() {
  const pathname = usePathname();
  const { count } = useBasket();

  const items = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/categories', label: 'Materials', icon: LayoutGrid },
    { href: '/basket', label: 'Basket', icon: ShoppingBasket, badge: count },
    { href: '/customer?tab=orders', label: 'Orders', icon: PackageCheck },
    { href: '/customer', label: 'Account', icon: User },
  ];

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-emerald-950/[0.08] bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      aria-label="Mobile navigation"
    >
      <div className="grid grid-cols-5">
        {items.map((item) => {
          const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href.split('?')[0]);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold transition ${
                active ? 'text-emeraldBrand' : 'text-charcoal/50'
              }`}
            >
              <span className="relative">
                <item.icon className="h-5 w-5" />
                {item.badge ? (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emeraldBrand px-1 text-[9px] font-extrabold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </span>
              {item.label}
              {active && <span className="absolute bottom-0 h-0.5 w-8 rounded-full bg-emeraldBrand" />}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
