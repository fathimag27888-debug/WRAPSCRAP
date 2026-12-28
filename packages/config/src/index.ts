export const BRAND = {
  name: 'WRAPSCRAP',
  tagline: 'Smart Waste Management & Recycling Marketplace',
  currency: 'INR',
  currencySymbol: '₹',
  timezone: 'Asia/Kolkata',
  dateFormat: 'DD-MM-YYYY',
  countryCode: '+91',
} as const;

export const BOOKING_LIFECYCLE = [
  'PENDING',
  'SEARCHING_COLLECTOR',
  'ASSIGNED',
  'ACCEPTED',
  'EN_ROUTE',
  'ARRIVED',
  'INSPECTING',
  'AWAITING_APPROVAL',
  'COMPLETED',
] as const;

export const BOOKING_TERMINAL_STATES = ['COMPLETED', 'CANCELLED', 'DISPUTED', 'FAILED'] as const;

export const BOOKING_TRANSITIONS: Record<string, readonly string[]> = {
  PENDING: ['SEARCHING_COLLECTOR', 'ASSIGNED', 'CANCELLED', 'FAILED'],
  SEARCHING_COLLECTOR: ['ASSIGNED', 'CANCELLED', 'FAILED'],
  ASSIGNED: ['ACCEPTED', 'SEARCHING_COLLECTOR', 'CANCELLED', 'FAILED'],
  ACCEPTED: ['EN_ROUTE', 'CANCELLED', 'FAILED'],
  EN_ROUTE: ['ARRIVED', 'CANCELLED', 'FAILED'],
  ARRIVED: ['INSPECTING', 'CANCELLED', 'FAILED'],
  INSPECTING: ['AWAITING_APPROVAL', 'DISPUTED', 'FAILED'],
  AWAITING_APPROVAL: ['COMPLETED', 'DISPUTED'],
  DISPUTED: ['INSPECTING', 'AWAITING_APPROVAL', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
  FAILED: [],
};

export interface ServiceZoneConfig {
  code: string;
  name: string;
  state: string;
  center: { lat: number; lng: number };
  radiusKm: number;
  pincodes: string[];
  active: boolean;
}

export const DEFAULT_SERVICE_ZONES: readonly ServiceZoneConfig[] = [
  {
    code: 'MYSURU',
    name: 'Mysuru',
    state: 'Karnataka',
    center: { lat: 12.2958, lng: 76.6394 },
    radiusKm: 25,
    pincodes: ['570001', '570002', '570004', '570009', '570011', '570017', '570023'],
    active: true,
  },
  {
    code: 'BENGALURU',
    name: 'Bengaluru',
    state: 'Karnataka',
    center: { lat: 12.9716, lng: 77.5946 },
    radiusKm: 35,
    pincodes: ['560001', '560034', '560038', '560066', '560076', '560102'],
    active: true,
  },
  {
    code: 'MANGALURU',
    name: 'Mangaluru',
    state: 'Karnataka',
    center: { lat: 12.9141, lng: 74.856 },
    radiusKm: 20,
    pincodes: ['575001', '575002', '575003', '575004'],
    active: true,
  },
];

export const CO2_FACTORS_KG_PER_KG: Record<string, number> = {
  PAPER: 1.35,
  PLASTIC: 2.0,
  METALS: 4.5,
  ELECTRONIC_WASTE: 12.0,
  GLASS: 0.5,
  OTHER: 1.1,
};

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateIST(input: Date | string): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('day')}-${get('month')}-${get('year')}`;
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10 && /^[6-9]/.test(digits)) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith('91') && /^[6-9]/.test(digits.slice(2))) {
    return `+${digits}`;
  }
  throw new Error('Invalid Indian mobile number (+91 followed by 10 digits starting with 6-9)');
}
