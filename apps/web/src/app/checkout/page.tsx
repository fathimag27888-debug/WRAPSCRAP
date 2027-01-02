'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  CreditCard,
  LocateFixed,
  MapPin,
  Package,
  Plus,
  Repeat,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import { apiFetch } from '../../lib/api';
import { CITY_OPTIONS } from '../../lib/catalog';
import { useAuth, useBasket, useLocation } from '../../components/Providers';
import {
  CheckoutDraft,
  SavedAddress,
  compressImageToDataUrl,
  getDraft,
  saveDraft,
} from '../../lib/checkoutDraft';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on?: (e: string, cb: (...a: any[]) => void) => void };
  }
}

const STEPS = [
  'Review basket',
  'Pickup address',
  'Date & time slot',
  'Collection type',
  'Instructions & photos',
  'Review valuation',
  'Confirm pickup',
];

const INSTANT_FEE = 29;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(ok);
    };
    const timer = setTimeout(() => finish(Boolean(window.Razorpay)), 15000);
    // Remove any stuck script tag (for example one that failed earlier) and load a fresh copy.
    document
      .querySelectorAll<HTMLScriptElement>('script[src*="checkout.razorpay.com"]')
      .forEach((el) => el.remove());
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => finish(Boolean(window.Razorpay));
    script.onerror = () => finish(false);
    document.body.appendChild(script);
  });
}

const PICKUP_TYPES = [
  { id: 'INSTANT', title: 'Instant Pickup', desc: 'Collector dispatched right away', fee: '₹29 pickup fee' },
  { id: 'SCHEDULED', title: 'Scheduled Pickup', desc: 'Choose a convenient date and slot', fee: '₹29 pickup fee' },
  { id: 'RECURRING', title: 'Recurring Pickup', desc: 'Weekly / bi-weekly / monthly collection', fee: '₹29 pickup fee' },
  { id: 'BULK', title: 'Bulk / Commercial', desc: 'Factories, warehouses and large lots', fee: '₹29 pickup fee · inspection' },
  { id: 'APARTMENT', title: 'Apartment Collection', desc: 'Society-level dry & organic waste', fee: '₹29 pickup fee' },
  { id: 'COMMERCIAL', title: 'Commercial Pickup', desc: 'Offices, retail stores and hotels', fee: '₹29 pickup fee · inspection' },
];

const SLOTS = [
  { id: '08:00-10:00', start: '08:00', label: '08:00 AM – 10:00 AM' },
  { id: '10:00-12:00', start: '10:00', label: '10:00 AM – 12:00 PM' },
  { id: '12:00-14:00', start: '12:00', label: '12:00 PM – 02:00 PM' },
  { id: '14:00-16:00', start: '14:00', label: '02:00 PM – 04:00 PM' },
  { id: '16:00-18:00', start: '16:00', label: '04:00 PM – 06:00 PM' },
  { id: '18:00-20:00', start: '18:00', label: '06:00 PM – 08:00 PM' },
];

export default function CheckoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, loading: authLoading } = useAuth();
  const { items, clear, count } = useBasket();
  const { cityCode, pincode, cityName } = useLocation();

  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<CheckoutDraft>(() => getDraft(cityCode, pincode));
  const [savedLabel, setSavedLabel] = useState('Home');
  const [couponState, setCouponState] = useState<{ discountInr: number; message: string }>({
    discountInr: 0,
    message: '',
  });
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [createdBooking, setCreatedBooking] = useState<{ _id: string; bookingRef: string; collectionFeeInr: number } | null>(null);
  const [mockRzp, setMockRzp] = useState<{ bookingId: string; razorpayOrderId: string; amountInr: number } | null>(null);
  const [rzpOpen, setRzpOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<'razorpay' | 'wallet'>('razorpay');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const d = getDraft(cityCode, pincode);
    setDraft(d);
  }, [cityCode, pincode]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?next=/checkout');
    }
  }, [user, authLoading, router]);

  const walletQ = useQuery({
    queryKey: ['my-wallet'],
    queryFn: () => apiFetch<{ wallet: { withdrawableBalanceInr: number; promoCreditsInr: number } }>('/api/v1/wallet'),
    enabled: Boolean(user),
  });
  const walletBalance =
    Math.round(((walletQ.data?.wallet.withdrawableBalanceInr ?? 0) + (walletQ.data?.wallet.promoCreditsInr ?? 0)) * 100) / 100;

  const rzpStatusQ = useQuery({
    queryKey: ['razorpay-status'],
    queryFn: () => apiFetch<{ configured: boolean; testMode: boolean; keyId: string }>('/api/v1/payments/razorpay/status'),
    enabled: Boolean(user),
  });
  const razorpayReady = rzpStatusQ.data?.configured ?? true;
  const razorpayTestMode = Boolean(rzpStatusQ.data?.testMode);

  const serviceQ = useQuery({
    queryKey: ['checkout-serviceability', draft.pincode],
    queryFn: () =>
      apiFetch<{ serviceable: boolean; zone?: { code: string; name: string; state: string } | null }>(
        `/api/v1/waste/serviceability?pincode=${draft.pincode}`,
      ),
    enabled: /^\d{6}$/.test(draft.pincode || ''),
  });

  function patchDraft(next: Partial<CheckoutDraft>) {
    setDraft((prev) => {
      const merged = { ...prev, ...next };
      saveDraft(merged);
      return merged;
    });
  }

  const pickupFee = INSTANT_FEE;

  useEffect(() => {
    let cancelled = false;
    async function validateSavedCoupon() {
      if (!draft.couponCode) {
        setCouponState({ discountInr: 0, message: '' });
        return;
      }
      try {
        const res = await apiFetch<{ valid: boolean; discountInr: number; message: string }>(
          '/api/v1/coupons/validate',
          { method: 'POST', body: JSON.stringify({ code: draft.couponCode, feeInr: pickupFee }) },
        );
        if (cancelled) return;
        if (res.valid) {
          setCouponState({ discountInr: res.discountInr, message: res.message });
          if (draft.couponDiscountInr !== res.discountInr) patchDraft({ couponDiscountInr: res.discountInr });
        } else {
          setCouponState({ discountInr: 0, message: res.message });
          patchDraft({ couponDiscountInr: 0 });
        }
      } catch {
        if (!cancelled) setCouponState({ discountInr: 0, message: '' });
      }
    }
    validateSavedCoupon();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.couponCode, pickupFee]);

  const summary = useMemo(() => {
    let estPayout = 0;
    let disposalFee = 0;
    let co2 = 0;
    for (const item of items) {
      estPayout += item.ratePerUnitInr * item.qty;
      disposalFee += item.disposalFeePerUnitInr * item.qty;
      co2 += item.co2FactorKg * item.qty;
    }
    const discount = Math.min(couponState.discountInr || 0, pickupFee);
    const collectionCharges = Math.round(Math.max(0, disposalFee + pickupFee - discount) * 100) / 100;
    const est = Math.round(estPayout * 100) / 100;
    return {
      estPayout: est,
      disposalFee: Math.round(disposalFee * 100) / 100,
      pickupFee,
      discount,
      collectionCharges,
      netSettlement: Math.round((est - collectionCharges) * 100) / 100,
      co2: Math.round(co2 * 10) / 10,
    };
  }, [items, pickupFee, couponState.discountInr]);

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function tomorrowStr() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function validateStep(current: number): string | null {
    if (current === 1 && count === 0) return 'Your pickup basket is empty.';
    if (current === 2) {
      if (!draft.addressLine || draft.addressLine.trim().length < 5) return 'Enter a complete pickup address.';
      if (!/^\d{6}$/.test(draft.pincode)) return 'Enter a valid 6-digit pincode.';
      if (serviceQ.data && !serviceQ.data.serviceable) return 'This pincode is not serviceable yet. Try another address or city.';
    }
    if (current === 3) {
      const needsSlot = draft.pickupType !== 'INSTANT';
      if (needsSlot && !draft.date) return 'Choose a pickup date.';
    }
    return null;
  }

  function nextStep() {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(7, s + 1));
  }

  function prevStep() {
    setError(null);
    setStep((s) => Math.max(1, s - 1));
  }

  function saveCurrentAddress() {
    if (!draft.addressLine.trim() || !/^\d{6}$/.test(draft.pincode)) {
      setError('Enter address and valid pincode before saving.');
      return;
    }
    const addr: SavedAddress = {
      id: `addr_${Date.now()}`,
      label: savedLabel.trim() || 'Home',
      addressLine: draft.addressLine.trim(),
      pincode: draft.pincode,
      lat: draft.lat,
      lng: draft.lng,
    };
    patchDraft({ savedAddresses: [addr, ...draft.savedAddresses].slice(0, 6) });
    setError(null);
  }

  function applySavedAddress(addr: SavedAddress) {
    patchDraft({
      addressLine: addr.addressLine,
      pincode: addr.pincode,
      lat: addr.lat,
      lng: addr.lng,
    });
  }

  function removeSavedAddress(id: string) {
    patchDraft({ savedAddresses: draft.savedAddresses.filter((a) => a.id !== id) });
  }

  function useCurrentLocation() {
    setGeoMsg(null);
    if (!navigator.geolocation) {
      setGeoMsg('Location services are not available in this browser. Enter your address manually.');
      return;
    }
    setGeoMsg('Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        patchDraft({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGeoMsg('Current location captured for pickup routing.');
      },
      () => {
        setGeoMsg('Could not access your location. Allow location permission or enter your address manually.');
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function handlePhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setPhotoBusy(true);
    try {
      const remaining = Math.max(0, 4 - draft.photos.length);
      const picked = Array.from(files).slice(0, remaining);
      const urls: string[] = [];
      for (const f of picked) urls.push(await compressImageToDataUrl(f));
      patchDraft({ photos: [...draft.photos, ...urls] });
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function buildScheduledAt(): string | undefined {
    if (draft.pickupType === 'INSTANT') return undefined;
    if (!draft.date) return undefined;
    const slot = SLOTS.find((s) => s.id === draft.slot) ?? SLOTS[0];
    const dt = new Date(`${draft.date}T${slot.start}:00+05:30`);
    return dt.toISOString();
  }

  function buildNotes(): string {
    const parts: string[] = [];
    if (draft.notes.trim()) parts.push(draft.notes.trim());
    if (draft.pickupType === 'RECURRING') parts.push(`Recurring cadence requested: ${draft.cadence}`);
    const itemBits = items
      .filter((i) => i.note || i.condition)
      .map((i) => `${i.name}: ${i.condition || 'Good'}${i.note ? ` — ${i.note}` : ''}`);
    if (itemBits.length > 0) parts.push(`Item details: ${itemBits.join('; ')}`);
    return parts.join(' | ').slice(0, 500);
  }

  async function confirmBooking() {
    const err = validateStep(2) || validateStep(3) || validateStep(1);
    if (err) {
      setError(err);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const useWallet = summary.collectionCharges > 0 && payMethod === 'wallet';
      if (summary.collectionCharges > 0 && !useWallet) {
        const rzpStatus = await apiFetch<{ configured: boolean; testMode: boolean }>(
          '/api/v1/payments/razorpay/status',
        );
        if (!rzpStatus.configured) {
          setError(
            'Razorpay is not configured. Add your Razorpay Test Key ID and Test Key Secret in Admin → Integration Center → Razorpay, then try again.',
          );
          return;
        }
      }
      if (useWallet && walletBalance < summary.collectionCharges) {
        setError('Your wallet balance is lower than the payable amount. Choose Razorpay or add balance first.');
        return;
      }
      const res = await apiFetch<{
        booking: { _id?: string; id?: string; bookingRef: string; collectionFeeInr: number };
      }>(
        '/api/v1/bookings',
        {
          method: 'POST',
          body: JSON.stringify({
            cityCode,
            pickupType: draft.pickupType,
            addressLine: draft.addressLine.trim(),
            pincode: draft.pincode,
            lat: draft.lat,
            lng: draft.lng,
            scheduledAt: buildScheduledAt(),
            photos: draft.photos,
            notes: buildNotes() || undefined,
            couponCode: draft.couponCode && couponState.discountInr > 0 ? draft.couponCode : undefined,
            items: items.map((i) => ({
              materialId: i.materialId,
              estimatedQty: i.qty,
              condition: i.condition || 'Good',
              note: i.note || undefined,
              customName: i.customName || (i.materialId.includes('::custom:') ? i.name : undefined),
            })),
          }),
        },
      );
      const booking = {
        ...res.booking,
        _id: res.booking._id || res.booking.id || '',
      };
      if (!booking._id) {
        throw new Error('Booking was created but its id is missing from the server response. Please check My Pickups.');
      }
      setCreatedBooking(booking);
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });

      if (booking.collectionFeeInr > 0) {
        try {
          if (useWallet) await payFromWallet(booking);
          else await startPayment(booking);
        } catch (payErr) {
          setRzpOpen(false);
          // Payment could not start, so cancel the booking instead of taking the order unpaid.
          try {
            await apiFetch(`/api/v1/bookings/${booking._id}/status`, {
              method: 'POST',
              body: JSON.stringify({ status: 'CANCELLED', note: 'Payment could not be started' }),
            });
          } catch {
            // ignore cancel failure
          }
          setCreatedBooking(null);
          queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
          throw payErr;
        }
      } else {
        clear();
        router.push(`/track/${booking._id}?new=1`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not confirm pickup. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function payFromWallet(booking: { _id: string; bookingRef: string; collectionFeeInr: number }) {
    await apiFetch('/api/v1/payments/wallet/pay', {
      method: 'POST',
      body: JSON.stringify({ bookingId: booking._id }),
    });
    queryClient.invalidateQueries({ queryKey: ['my-wallet'] });
    clear();
    router.push(`/track/${booking._id}?paid=1&wallet=1`);
  }

  async function startPayment(booking: { _id: string; bookingRef: string; collectionFeeInr: number }) {
    const rzpOrderRes = await apiFetch<{
      razorpayOrder: {
        id: string;
        amount: number;
        currency: string;
        mode: string;
        keyId: string;
        testMode?: boolean;
      };
    }>('/api/v1/payments/razorpay/order', {
      method: 'POST',
      body: JSON.stringify({ bookingId: booking._id, idempotencyKey: `idem_${booking._id}` }),
    });
    const order = rzpOrderRes.razorpayOrder;
    const realOrder = order.mode === 'live' && Boolean(order.keyId) && Boolean(order.id) && !order.id.startsWith('order_mock_');
    if (realOrder) {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not load Razorpay Checkout. Check your internet connection and try again.');
      }
      setRzpOpen(true);
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency || 'INR',
        name: 'WRAPSCRAP',
        description: `Pickup ${booking.bookingRef}${order.testMode ? ' (Test Mode)' : ''}`,
        order_id: order.id,
        theme: { color: '#0B6B43' },
        handler: async (resp: any) => {
          try {
            await apiFetch('/api/v1/payments/razorpay/verify', {
              method: 'POST',
              body: JSON.stringify({
                bookingId: booking._id,
                razorpayOrderId: resp.razorpay_order_id,
                razorpayPaymentId: resp.razorpay_payment_id,
                razorpaySignature: resp.razorpay_signature,
              }),
            });
            clear();
            router.push(`/track/${booking._id}?paid=1`);
          } catch (e) {
            setError(e instanceof Error ? e.message : 'Payment verification failed. Do not retry payment until you check your booking.');
          }
        },
        modal: {
          ondismiss: () => {
            setRzpOpen(false);
            setBusy(false);
            setError('Payment window closed. Your pickup is saved — you can complete payment from the pickup page.');
          },
        },
      });
      rzp.on?.('payment.failed', (resp: any) => {
        setRzpOpen(false);
        setBusy(false);
        setError(resp?.error?.description || 'Payment failed. Try again.');
      });
      rzp.open();
      return;
    }
    setMockRzp({
      bookingId: booking._id,
      razorpayOrderId: order.id,
      amountInr: booking.collectionFeeInr,
    });
  }

  async function confirmMockRazorpay() {
    if (!mockRzp) return;
    setBusy(true);
    try {
      await apiFetch('/api/v1/payments/razorpay/verify', {
        method: 'POST',
        body: JSON.stringify({
          bookingId: mockRzp.bookingId,
          razorpayOrderId: mockRzp.razorpayOrderId,
          razorpayPaymentId: `pay_mock_${Date.now()}`,
          razorpaySignature: 'mock_checkout_signature',
        }),
      });
      const id = mockRzp.bookingId;
      setMockRzp(null);
      clear();
      router.push(`/track/${id}?paid=1`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Payment failed');
    } finally {
      setBusy(false);
    }
  }

  if (authLoading || !user) {
    return null;
  }

  if (count === 0 && !createdBooking) {
    return (
      <div className="container-page py-14">
        <div className="card mx-auto max-w-xl p-10 text-center">
          <Package className="mx-auto h-10 w-10 text-emeraldBrand" />
          <h1 className="font-display mt-4 text-2xl font-extrabold text-ink">Add materials before checkout</h1>
          <p className="mt-2 text-sm text-charcoal/60">Your pickup basket is empty.</p>
          <Link href="/categories" className="btn-primary mt-6">
            Explore Materials <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  if (createdBooking && !mockRzp && !rzpOpen) {
    // Payment pending state (e.g., Razorpay dismissed or failure) — booking already created
    return (
      <div className="container-page py-12">
        <div className="card mx-auto max-w-xl p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <CreditCard className="h-7 w-7" />
          </span>
          <h1 className="font-display mt-4 text-2xl font-extrabold text-ink">Pickup {createdBooking.bookingRef} created</h1>
          <p className="mt-2 text-sm text-charcoal/60">
            Payment of {formatINR(createdBooking.collectionFeeInr)} is pending for this pickup.
          </p>
          {razorpayTestMode && (
            <p className="mt-2 inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold text-amber-800">
              Razorpay Test Mode
            </p>
          )}
          {error && <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-xs font-semibold text-amber-900">{error}</p>}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  await startPayment(createdBooking);
                } catch (e) {
                  setError(e instanceof Error ? e.message : 'Could not start payment');
                } finally {
                  setBusy(false);
                }
              }}
              className="btn-primary"
            >
              <CreditCard className="h-4 w-4" /> Pay {formatINR(createdBooking.collectionFeeInr)} via Razorpay
            </button>
            {walletBalance >= createdBooking.collectionFeeInr && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await payFromWallet(createdBooking);
                  } catch (e) {
                    setError(e instanceof Error ? e.message : 'Could not pay from wallet');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="btn-primary"
              >
                <Wallet className="h-4 w-4" /> Pay {formatINR(createdBooking.collectionFeeInr)} from wallet
              </button>
            )}
            <Link href={`/track/${createdBooking._id}`} className="btn-ghost">
              View pickup
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/basket" className="inline-flex items-center gap-1.5 text-xs font-bold text-charcoal/60 hover:text-emeraldBrand">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to basket
          </Link>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight text-ink">Schedule Pickup</h1>
          <p className="mt-1 text-sm text-charcoal/60">
            {cityName} {draft.pincode} · {count} material{count === 1 ? '' : 's'}
          </p>
        </div>
        <div className="rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 px-4 py-2.5 text-xs font-bold text-emeraldBrand">
          Est. settlement {formatINR(Math.abs(summary.netSettlement))}{' '}
          <span className="font-semibold text-charcoal/55">{summary.netSettlement >= 0 ? 'to you' : 'payable'}</span>
        </div>
      </div>

      {/* Step indicator */}
      <div className="mt-5 overflow-x-auto no-scrollbar">
        <ol className="flex min-w-max items-center gap-2">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const done = step > n;
            const active = step === n;
            return (
              <li key={label} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => (n < step ? setStep(n) : undefined)}
                  className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-extrabold transition ${
                    active
                      ? 'border-emeraldBrand bg-emeraldBrand text-white'
                      : done
                        ? 'border-emeraldBrand/20 bg-emeraldBrand/5 text-emeraldBrand'
                        : 'border-emerald-950/[0.08] bg-white text-charcoal/45'
                  }`}
                >
                  <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] ${active ? 'bg-white/20' : done ? 'bg-emeraldBrand/15' : 'bg-softBg'}`}>
                    {done ? <Check className="h-3 w-3" /> : n}
                  </span>
                  {label}
                </button>
                {i < STEPS.length - 1 && <span className="h-px w-4 bg-emerald-950/10" />}
              </li>
            );
          })}
        </ol>
      </div>

      {error && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="card p-5 sm:p-6">
          {/* STEP 1: Review basket */}
          {step === 1 && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">Review pickup basket</h2>
              <p className="mt-1 text-xs text-charcoal/55">Confirm the materials and estimated quantities.</p>
              <div className="mt-4 space-y-2">
                {items.map((item) => (
                  <div key={item.materialId} className="flex items-center justify-between gap-3 rounded-2xl bg-softBg px-4 py-3 text-xs">
                    <div>
                      <div className="font-extrabold text-ink">{item.name}</div>
                      <div className="mt-0.5 text-charcoal/55">
                        {item.qty} {item.unit.toLowerCase()} · {item.condition || 'Good'}
                        {item.ratePerUnitInr > 0
                          ? ` · +${formatINR(item.ratePerUnitInr)}/${item.unit.toLowerCase()}`
                          : ` · ${formatINR(item.disposalFeePerUnitInr)}/${item.unit.toLowerCase()} fee`}
                      </div>
                    </div>
                    <span className="font-extrabold text-emeraldBrand">
                      {formatINR(
                        item.ratePerUnitInr > 0
                          ? item.ratePerUnitInr * item.qty
                          : item.disposalFeePerUnitInr * item.qty,
                      )}
                    </span>
                  </div>
                ))}
              </div>
              <Link href="/basket" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emeraldBrand hover:underline">
                Edit quantities in basket →
              </Link>
            </div>
          )}

          {/* STEP 2: Address */}
          {step === 2 && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">Select pickup address</h2>
              <p className="mt-1 text-xs text-charcoal/55">
                Choose a saved address, use your current location, or enter a new address.
              </p>

              {draft.savedAddresses.length > 0 && (
                <div className="mt-4 space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wide text-charcoal/50">Saved addresses</div>
                  {draft.savedAddresses.map((a) => (
                    <div
                      key={a.id}
                      className={`flex items-start justify-between gap-2 rounded-2xl border p-3 text-xs transition ${
                        draft.addressLine === a.addressLine && draft.pincode === a.pincode
                          ? 'border-emeraldBrand bg-emeraldBrand/5'
                          : 'border-emerald-950/[0.08] bg-white'
                      }`}
                    >
                      <button type="button" onClick={() => applySavedAddress(a)} className="flex-1 text-left">
                        <div className="font-extrabold text-ink">{a.label}</div>
                        <div className="mt-0.5 text-charcoal/60">{a.addressLine}</div>
                        <div className="mt-0.5 font-semibold text-charcoal/45">Pincode {a.pincode}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSavedAddress(a.id)}
                        className="rounded-lg p-1 text-charcoal/35 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Remove saved address"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4 space-y-3">
                <div>
                  <label className="text-xs font-bold text-ink">Full pickup address</label>
                  <textarea
                    rows={2}
                    value={draft.addressLine}
                    onChange={(e) => patchDraft({ addressLine: e.target.value })}
                    placeholder="House / flat number, street, area, landmark"
                    className="input mt-1 !text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-ink">Pincode</label>
                    <input
                      value={draft.pincode}
                      maxLength={6}
                      onChange={(e) => patchDraft({ pincode: e.target.value.replace(/\D/g, '') })}
                      placeholder="6-digit pincode"
                      className="input mt-1 !py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink">City</label>
                    <select
                      value={cityCode}
                      onChange={(e) => {
                        const city = CITY_OPTIONS.find((c) => c.code === e.target.value);
                        patchDraft({
                          cityCode: e.target.value,
                          pincode: city?.defaultPincode || draft.pincode,
                        });
                      }}
                      className="input mt-1 !py-2.5 text-sm font-bold"
                    >
                      {CITY_OPTIONS.map((c) => (
                        <option key={c.code} value={c.code}>{c.name}, {c.state}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {serviceQ.data && (
                  <div
                    className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
                      serviceQ.data.serviceable
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    {serviceQ.data.serviceable
                      ? `Serviceable in ${serviceQ.data.zone?.name}, ${serviceQ.data.zone?.state}.`
                      : 'This pincode is not serviceable yet. Contact ops@wrapscrap.in for bulk onboarding.'}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-softBg p-3">
                  <button type="button" onClick={useCurrentLocation} className="btn-ghost !px-3.5 !py-2 !text-xs">
                    <LocateFixed className="h-3.5 w-3.5" /> Use current location
                  </button>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-charcoal/55">
                    <MapPin className="h-3.5 w-3.5 text-emeraldBrand" />
                    Pin: {draft.lat.toFixed(4)}, {draft.lng.toFixed(4)}
                  </span>
                  {geoMsg && <span className="w-full text-[11px] text-charcoal/60">{geoMsg}</span>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={savedLabel}
                    onChange={(e) => setSavedLabel(e.target.value)}
                    className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold outline-none"
                    aria-label="Address label"
                  >
                    {['Home', 'Work', 'Other'].map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                  <button type="button" onClick={saveCurrentAddress} className="btn-ghost !px-4 !py-2 !text-xs">
                    <Plus className="h-3.5 w-3.5" /> Save address
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Date & slot */}
          {step === 3 && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">Choose date & time slot</h2>
              <p className="mt-1 text-xs text-charcoal/55">
                {draft.pickupType === 'INSTANT'
                  ? 'Instant pickups are dispatched to the nearest available collector right away.'
                  : 'Pick a date and a 2-hour pickup window.'}
              </p>

              {draft.pickupType === 'INSTANT' ? (
                <div className="mt-4 rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 p-4 text-xs text-charcoal/70">
                  <div className="flex items-center gap-2 font-extrabold text-emeraldBrand">
                    <Truck className="h-4 w-4" /> Collector assigned automatically
                  </div>
                  <p className="mt-1.5">
                    We match your pickup with the nearest verified online collector in {cityName}. You can
                    track their arrival live once they accept.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-4">
                  <div>
                    <label className="text-xs font-bold text-ink">Pickup date</label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => patchDraft({ date: todayStr() })}
                        className={`chip ${draft.date === todayStr() ? 'chip-active' : ''}`}
                      >
                        Today
                      </button>
                      <button
                        type="button"
                        onClick={() => patchDraft({ date: tomorrowStr() })}
                        className={`chip ${draft.date === tomorrowStr() ? 'chip-active' : ''}`}
                      >
                        Tomorrow
                      </button>
                    </div>
                    <input
                      type="date"
                      min={todayStr()}
                      value={draft.date}
                      onChange={(e) => patchDraft({ date: e.target.value })}
                      className="input mt-2 !py-2.5 text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-ink">Available time slot</label>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {SLOTS.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => patchDraft({ slot: s.id })}
                          className={`rounded-xl border px-3 py-2.5 text-[11px] font-bold transition ${
                            draft.slot === s.id
                              ? 'border-emeraldBrand bg-emeraldBrand text-white'
                              : 'border-emerald-950/10 bg-white text-charcoal/70 hover:border-emeraldBrand/30'
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {draft.pickupType === 'RECURRING' && (
                <div className="mt-4">
                  <label className="text-xs font-bold text-ink">Recurring cadence</label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {['WEEKLY', 'BIWEEKLY', 'MONTHLY'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => patchDraft({ cadence: c })}
                        className={`chip ${draft.cadence === c ? 'chip-active' : ''}`}
                      >
                        <Repeat className="h-3.5 w-3.5" />
                        {c === 'BIWEEKLY' ? 'Bi-weekly' : c.charAt(0) + c.slice(1).toLowerCase()}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: Collection type */}
          {step === 4 && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">Choose collection type</h2>
              <p className="mt-1 text-xs text-charcoal/55">Pick the service that matches your waste and schedule.</p>
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PICKUP_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => patchDraft({ pickupType: t.id, date: t.id === 'INSTANT' ? '' : draft.date })}
                    className={`rounded-2xl border p-4 text-left transition ${
                      draft.pickupType === t.id
                        ? 'border-emeraldBrand bg-emeraldBrand/5 shadow-soft'
                        : 'border-emerald-950/[0.08] bg-white hover:border-emeraldBrand/30'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-ink">{t.title}</span>
                      {draft.pickupType === t.id && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emeraldBrand text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-charcoal/60">{t.desc}</div>
                    <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-softBg px-2.5 py-1 text-[10px] font-extrabold text-emeraldBrand">
                      <CalendarClock className="h-3 w-3" /> {t.fee}
                    </div>
                  </button>
                ))}
              </div>
              {draft.couponCode && draft.pickupType !== 'INSTANT' && (
                <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-[11px] font-semibold text-amber-900">
                  Coupon {draft.couponCode} applies to Instant pickup fees only. Your scheduled pickup already has ₹0 pickup fee.
                </p>
              )}
            </div>
          )}

          {/* STEP 5: Instructions & photos */}
          {step === 5 && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">Special instructions & photographs</h2>
              <p className="mt-1 text-xs text-charcoal/55">
                Help the collector find and verify your materials. Photos are optional.
              </p>
              <textarea
                rows={3}
                value={draft.notes}
                onChange={(e) => patchDraft({ notes: e.target.value })}
                placeholder="Gate code, floor, where the materials are kept, call before arriving…"
                className="input mt-3 !text-sm"
              />
              <div className="mt-4 flex flex-wrap gap-2">
                {draft.photos.map((p, i) => (
                  <div key={i} className="relative h-24 w-24 overflow-hidden rounded-2xl border border-emerald-950/10">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p} alt={`Pickup photo ${i + 1}`} className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => patchDraft({ photos: draft.photos.filter((_, idx) => idx !== i) })}
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-white"
                      aria-label="Remove photo"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {draft.photos.length < 4 && (
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    disabled={photoBusy}
                    className="flex h-24 w-24 flex-col items-center justify-center rounded-2xl border border-dashed border-emeraldBrand/40 bg-emeraldBrand/5 text-[10px] font-bold text-emeraldBrand transition hover:bg-emeraldBrand/10"
                  >
                    <Camera className="mb-1 h-4 w-4" />
                    {photoBusy ? 'Adding…' : 'Add photo'}
                  </button>
                )}
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => handlePhotos(e.target.files)}
                />
              </div>
              {draft.photos.length > 0 && (
                <p className="mt-2 text-[11px] text-charcoal/50">
                  {draft.photos.length} photo{draft.photos.length === 1 ? '' : 's'} attached to this pickup request.
                </p>
              )}
            </div>
          )}

          {/* STEP 6: Review valuation */}
          {step === 6 && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">Review estimated valuation & charges</h2>
              <p className="mt-1 text-xs text-charcoal/55">
                Final valuation is calculated by the backend after digital weighing at pickup.
              </p>

              <div className="mt-4 space-y-2 rounded-2xl bg-softBg p-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-charcoal/65">Estimated scrap purchase value</span>
                  <span className="font-extrabold text-emeraldBrand">+{formatINR(summary.estPayout)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-charcoal/65">Disposal / collection charges</span>
                  <span className="font-bold text-charcoal/80">{formatINR(summary.disposalFee)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-charcoal/65">
                    {draft.pickupType === 'INSTANT' ? 'Instant pickup fee' : 'Pickup fee'}
                  </span>
                  <span className="font-bold text-charcoal/80">{formatINR(summary.pickupFee)}</span>
                </div>
                {summary.discount > 0 && (
                  <div className="flex justify-between text-emeraldBrand">
                    <span>Coupon {draft.couponCode}</span>
                    <span className="font-extrabold">-{formatINR(summary.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-emerald-950/[0.06] pt-2">
                  <span className="text-charcoal/65">Collection charges payable to WRAPSCRAP</span>
                  <span className="font-extrabold text-ink">{formatINR(summary.collectionCharges)}</span>
                </div>
                <div className="flex justify-between border-t border-emerald-950/[0.06] pt-2 text-sm font-extrabold">
                  <span>
                    {summary.netSettlement >= 0 ? 'Estimated final settlement to you' : 'Estimated payable now'}
                  </span>
                  <span className={summary.netSettlement >= 0 ? 'text-emeraldBrand' : 'text-amber-800'}>
                    {formatINR(Math.abs(summary.netSettlement))}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-emerald-950/[0.06] p-4 text-xs">
                  <div className="font-extrabold text-ink">Pickup summary</div>
                  <div className="mt-2 space-y-1.5 text-charcoal/65">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldBrand" />
                      {draft.addressLine}, {draft.pincode}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Truck className="h-3.5 w-3.5 text-emeraldBrand" />
                      {PICKUP_TYPES.find((t) => t.id === draft.pickupType)?.title}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-emeraldBrand" />
                      {draft.pickupType === 'INSTANT'
                        ? 'Immediate dispatch'
                        : `${draft.date || 'Date not set'} · ${draft.slot}`}
                    </div>
                    {draft.notes && <div className="text-charcoal/50">Note: {draft.notes}</div>}
                  </div>
                </div>
                <div className="rounded-2xl border border-emerald-950/[0.06] p-4 text-xs">
                  <div className="font-extrabold text-ink">Payment & payout</div>
                  <p className="mt-2 leading-relaxed text-charcoal/65">
                    {summary.collectionCharges > 0
                      ? `You will pay ${formatINR(summary.collectionCharges)} at confirmation via Razorpay${razorpayTestMode ? ' Test Mode' : ''} (UPI / cards / netbanking) or from your WRAPSCRAP wallet (balance ${formatINR(walletBalance)}).`
                      : 'No payment is needed now — pickup fees are ₹0.'}
                  </p>
                  <p className="mt-2 leading-relaxed text-charcoal/65">
                    {summary.estPayout > 0
                      ? `Once you approve the verified valuation after weighing, ${formatINR(summary.estPayout)} (indicative) is credited to your WRAPSCRAP wallet.`
                      : 'After weighing, the verified valuation determines whether any amount is paid to you.'}
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1.5 font-bold text-emeraldBrand">
                    <ShieldCheck className="h-3.5 w-3.5" /> Card details are never stored.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* STEP 7: Confirm */}
          {step === 7 && (
            <div>
              <h2 className="font-display text-lg font-extrabold text-ink">Confirm pickup request</h2>
              <p className="mt-1 text-xs text-charcoal/55">
                By confirming, a pickup order ID is generated and the nearest verified collector is notified.
              </p>
              <div className="mt-4 rounded-3xl border border-emeraldBrand/15 bg-emeraldBrand/5 p-5">
                <div className="flex items-center gap-2 text-sm font-extrabold text-emeraldBrand">
                  <CheckCircle2 className="h-5 w-5" /> Ready to schedule
                </div>
                <div className="mt-3 space-y-1.5 text-xs text-charcoal/70">
                  <div><strong className="text-ink">Materials:</strong> {count} item{count === 1 ? '' : 's'}</div>
                  <div><strong className="text-ink">Address:</strong> {draft.addressLine}, {draft.pincode}</div>
                  <div>
                    <strong className="text-ink">Collection:</strong> {PICKUP_TYPES.find((t) => t.id === draft.pickupType)?.title}
                    {draft.pickupType !== 'INSTANT' && draft.date ? ` · ${draft.date} · ${draft.slot}` : ' · Immediate dispatch'}
                  </div>
                  <div><strong className="text-ink">Payable now:</strong> {formatINR(summary.collectionCharges)}
                    {draft.couponCode && summary.discount > 0 ? ` (after ${draft.couponCode})` : ''}
                  </div>

                  <div>
                    <strong className="text-ink">Estimated settlement:</strong> {formatINR(Math.abs(summary.netSettlement))}{' '}
                    {summary.netSettlement >= 0 ? 'to you after approval' : 'payable'}
                  </div>
                </div>
              </div>
              {summary.collectionCharges > 0 && (
                <div className="mt-4 space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wide text-charcoal/50">Payment method</div>
                  <button
                    type="button"
                    onClick={() => setPayMethod('razorpay')}
                    disabled={!razorpayReady}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-xs transition ${
                      payMethod === 'razorpay'
                        ? 'border-emeraldBrand bg-emeraldBrand/5'
                        : 'border-emerald-950/[0.08] bg-white'
                    } ${!razorpayReady ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <span className="flex items-center gap-2 font-extrabold text-ink">
                      <CreditCard className="h-4 w-4 text-emeraldBrand" /> Razorpay
                      <span className="font-semibold text-charcoal/50">UPI / Cards / Netbanking</span>
                      {razorpayTestMode && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800">
                          Test Mode
                        </span>
                      )}
                    </span>
                    {payMethod === 'razorpay' && <Check className="h-4 w-4 text-emeraldBrand" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayMethod('wallet')}
                    disabled={walletBalance < summary.collectionCharges}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left text-xs transition ${
                      payMethod === 'wallet'
                        ? 'border-emeraldBrand bg-emeraldBrand/5'
                        : 'border-emerald-950/[0.08] bg-white'
                    } ${walletBalance < summary.collectionCharges ? 'cursor-not-allowed opacity-50' : ''}`}
                  >
                    <span className="flex items-center gap-2 font-extrabold text-ink">
                      <Wallet className="h-4 w-4 text-emeraldBrand" /> WRAPSCRAP Wallet
                      <span className="font-semibold text-charcoal/50">Balance {formatINR(walletBalance)}</span>
                    </span>
                    {payMethod === 'wallet' && <Check className="h-4 w-4 text-emeraldBrand" />}
                  </button>
                  {walletBalance < summary.collectionCharges && (
                    <p className="text-[11px] text-charcoal/50">
                      Wallet balance is not enough for this payment. Choose Razorpay.
                    </p>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={confirmBooking}
                disabled={busy}
                className="btn-primary mt-5 w-full"
              >
                {summary.collectionCharges > 0 && payMethod === 'wallet' ? <Wallet className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                {busy
                  ? 'Confirming pickup…'
                  : summary.collectionCharges > 0
                    ? payMethod === 'wallet'
                      ? `Confirm & Pay ${formatINR(summary.collectionCharges)} from Wallet`
                      : `Confirm & Pay ${formatINR(summary.collectionCharges)} via Razorpay`
                    : 'Confirm Pickup Request'}
              </button>
            </div>
          )}

          {/* Step nav */}
          <div className="mt-6 flex items-center justify-between border-t border-emerald-950/[0.06] pt-4">
            <button
              type="button"
              onClick={prevStep}
              disabled={step === 1}
              className="btn-ghost !py-2.5 !text-xs disabled:invisible"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            {step < 7 && (
              <button type="button" onClick={nextStep} className="btn-primary !py-2.5 !text-xs">
                Continue <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Sticky order summary */}
        <aside className="h-fit space-y-4 lg:sticky lg:top-24">
          <div className="card p-5">
            <h3 className="font-display text-base font-extrabold text-ink">Pickup summary</h3>
            <div className="mt-3 space-y-2 text-xs">
              {items.map((i) => (
                <div key={i.materialId} className="flex justify-between gap-2">
                  <span className="truncate text-charcoal/65">
                    {i.name} <span className="text-charcoal/40">× {i.qty} {i.unit.toLowerCase()}</span>
                  </span>
                  <span className="shrink-0 font-bold text-ink">
                    {i.disposalFeePerUnitInr > 0
                      ? formatINR(i.disposalFeePerUnitInr * i.qty)
                      : `+${formatINR(i.ratePerUnitInr * i.qty)}`}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 space-y-1.5 border-t border-emerald-950/[0.06] pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-charcoal/60">Est. scrap value</span>
                <span className="font-bold text-emeraldBrand">+{formatINR(summary.estPayout)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-charcoal/60">Charges payable</span>
                <span className="font-bold text-ink">{formatINR(summary.collectionCharges)}</span>
              </div>
              <div className="flex justify-between border-t border-emerald-950/[0.06] pt-1.5 text-sm font-extrabold">
                <span>{summary.netSettlement >= 0 ? 'Est. to you' : 'Est. payable'}</span>
                <span className={summary.netSettlement >= 0 ? 'text-emeraldBrand' : 'text-amber-800'}>
                  {formatINR(Math.abs(summary.netSettlement))}
                </span>
              </div>
            </div>
            {draft.couponCode && summary.discount > 0 && (
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emeraldBrand/10 px-3 py-1.5 text-[11px] font-extrabold text-emeraldBrand">
                <Tag className="h-3.5 w-3.5" /> {draft.couponCode} · -{formatINR(summary.discount)}
              </div>
            )}
            <div className="mt-3 text-[11px] text-charcoal/50">
              Est. {summary.co2} kg CO₂ saved by recycling these materials.
            </div>
          </div>
          <Link href="/basket" className="btn-ghost w-full !py-2.5 !text-xs">
            <ArrowLeft className="h-3.5 w-3.5" /> Edit Pickup Basket
          </Link>
        </aside>
      </div>

      {/* Mock Razorpay modal (when no live keys configured) */}
      {mockRzp && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl animate-pop">
            <h3 className="font-display text-lg font-extrabold text-ink">Razorpay Checkout</h3>
            <p className="text-xs text-charcoal/50">Order: {mockRzp.razorpayOrderId}</p>
            <div className="my-4 rounded-2xl bg-softBg p-4 text-center">
              <div className="text-2xl font-extrabold text-ink">{formatINR(mockRzp.amountInr)}</div>
              <div className="mt-1 inline-flex items-center gap-1 text-xs text-emeraldBrand">
                <ShieldCheck className="h-4 w-4" /> Test Mode (UPI / Cards / Netbanking)
              </div>
            </div>
            <p className="mb-4 text-[11px] text-charcoal/55">
              Live Razorpay keys are not configured, so this test checkout simulates a successful
              server-verified payment.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMockRzp(null)}
                className="btn-ghost flex-1 !py-2.5 !text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmMockRazorpay}
                disabled={busy}
                className="btn-primary flex-1 !py-2.5 !text-xs"
              >
                {busy ? 'Verifying…' : 'Complete Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
