import type { MetadataRoute } from 'next';
import { CATALOG_CATEGORIES } from '../lib/catalog';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

const STATIC_ROUTES = [
  '',
  '/categories',
  '/how-it-works',
  '/pricing',
  '/sustainability',
  '/about',
  '/faq',
  '/contact',
  '/households',
  '/businesses',
  '/become-collector',
  '/become-recycler',
  '/login',
  '/register',
];

const MATERIAL_SLUGS = [
  'household-mixed-waste',
  'wet-organic-waste',
  'bulky-furniture-appliances',
  'newspaper',
  'cardboard',
  'pet-bottles',
  'mixed-plastic',
  'iron-steel',
  'aluminium',
  'copper-brass',
  'laptops-computers',
  'phones-batteries',
  'glass-bottles',
  'books-notebooks',
  'electrical-cables',
  'appliances',
  'bulk-industrial-scrap',
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    ...STATIC_ROUTES.map((route) => ({
      url: `${SITE_URL}${route}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: route === '' ? 1 : 0.7,
    })),
    ...CATALOG_CATEGORIES.map((c) => ({
      url: `${SITE_URL}/categories/${c.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...MATERIAL_SLUGS.map((slug) => ({
      url: `${SITE_URL}/materials/${slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
  ];
}
