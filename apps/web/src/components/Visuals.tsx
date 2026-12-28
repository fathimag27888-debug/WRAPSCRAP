'use client';

import React from 'react';
import {
  BookOpen,
  Cable,
  Factory,
  GlassWater,
  Layers,
  Laptop,
  Leaf,
  Newspaper,
  Package,
  PackageOpen,
  Plug,
  Recycle,
  Trash2,
  Wrench,
  Zap,
  Wine,
} from 'lucide-react';
import type { CategoryIconKey } from '../lib/catalog';

const ICONS: Record<CategoryIconKey, React.ComponentType<{ className?: string }>> = {
  newspaper: Newspaper,
  book: BookOpen,
  package: Package,
  bottle: GlassWater,
  container: PackageOpen,
  iron: Wrench,
  aluminium: Layers,
  copper: Zap,
  glass: Wine,
  laptop: Laptop,
  cable: Cable,
  appliance: Plug,
  trash: Trash2,
  leaf: Leaf,
  factory: Factory,
};

export function CategoryGlyph({
  icon,
  className = 'h-7 w-7',
}: {
  icon: CategoryIconKey;
  className?: string;
}) {
  const Icon = ICONS[icon] ?? Recycle;
  return <Icon className={className} />;
}

export function CategoryIllustration({
  icon,
  visual,
  accent,
  size = 'md',
  className = '',
}: {
  icon: CategoryIconKey;
  visual: string;
  accent?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizes = {
    sm: 'h-16 w-16 rounded-2xl',
    md: 'h-full w-full min-h-[128px] rounded-2xl',
    lg: 'h-48 w-full rounded-3xl',
  };
  const iconSizes = {
    sm: 'h-7 w-7',
    md: 'h-12 w-12',
    lg: 'h-16 w-16',
  };
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br ${visual} ${sizes[size]} ${className}`}
    >
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/50 blur-2xl" />
      <div className="absolute -bottom-8 -left-4 h-24 w-24 rounded-full bg-white/40 blur-xl" />
      <div
        className={`relative flex items-center justify-center rounded-2xl bg-white/80 shadow-soft backdrop-blur ${
          size === 'sm' ? 'h-11 w-11' : size === 'md' ? 'h-20 w-20' : 'h-24 w-24'
        } ${accent || 'text-emeraldBrand'}`}
      >
        <CategoryGlyph icon={icon} className={iconSizes[size]} />
      </div>
    </div>
  );
}
