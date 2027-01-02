export interface SavedAddress {
  id: string;
  label: string;
  addressLine: string;
  pincode: string;
  lat: number;
  lng: number;
}

export interface CheckoutDraft {
  addressLine: string;
  pincode: string;
  cityCode: string;
  lat: number;
  lng: number;
  pickupType: string;
  date: string;
  slot: string;
  cadence: string;
  notes: string;
  photos: string[];
  couponCode: string;
  couponDiscountInr: number;
  savedAddresses: SavedAddress[];
}

const DRAFT_KEY = 'wrapscrap_checkout_draft_v1';

const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  MYSURU: { lat: 12.2958, lng: 76.6394 },
  BENGALURU: { lat: 12.9716, lng: 77.5946 },
  MANGALURU: { lat: 12.9141, lng: 74.856 },
};

export function defaultDraft(cityCode = 'MYSURU', pincode = '570017'): CheckoutDraft {
  const center = CITY_CENTERS[cityCode] ?? { lat: 20.5937, lng: 78.9629 };
  return {
    addressLine: '',
    pincode,
    cityCode,
    lat: center.lat,
    lng: center.lng,
    pickupType: 'INSTANT',
    date: '',
    slot: '10:00-12:00',
    cadence: 'WEEKLY',
    notes: '',
    photos: [],
    couponCode: '',
    couponDiscountInr: 0,
    savedAddresses: [],
  };
}

export function getDraft(cityCode?: string, pincode?: string): CheckoutDraft {
  const base = defaultDraft(cityCode, pincode);
  if (typeof window === 'undefined') return base;
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ...parsed,
      cityCode: cityCode ?? parsed.cityCode ?? base.cityCode,
      pincode: pincode ?? parsed.pincode ?? base.pincode,
    };
  } catch {
    return base;
  }
}

export function saveDraft(draft: CheckoutDraft) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore quota errors (e.g., large photos)
  }
}

export async function compressImageToDataUrl(file: File, maxDim = 800, quality = 0.65): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
