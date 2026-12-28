'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Info,
  Leaf,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBasket,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import { apiFetch } from '../../lib/api';
import { MATERIAL_ART } from '../../lib/catalog';
import { CategoryIllustration } from '../../components/Visuals';
import { useAuth, useBasket, useLocation } from '../../components/Providers';
import {
  CheckoutDraft,
  compressImageToDataUrl,
  getDraft,
  saveDraft,
} from '../../lib/checkoutDraft';

const CONDITIONS = ['Good', 'Fair', 'Needs inspection'];

const PICKUP_FEE_INSTANT = 29;

export default function BasketPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { items, setQty, removeItem, updateItem, clear, count } = useBasket();
  const { cityCode, pincode, cityName } = useLocation();

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?next=/basket');
    }
  }, [authLoading, user, router]);

  const [draft, setDraft] = useState<CheckoutDraft>(() => getDraft(cityCode, pincode));
  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const d = getDraft(cityCode, pincode);
    setDraft(d);
    setCouponInput(d.couponCode || '');
  }, [cityCode, pincode]);

  const couponsQ = useQuery({
    queryKey: ['basket-coupons'],
    queryFn: () =>
      apiFetch<{ coupons: Array<{ code: string; description: string }> }>('/api/v1/coupons'),
  });

  function patchDraft(next: Partial<CheckoutDraft>) {
    setDraft((prev) => {
      const merged = { ...prev, ...next };
      saveDraft(merged);
      return merged;
    });
  }

  const summary = useMemo(() => {
    let estPayout = 0;
    let disposalFee = 0;
    let co2 = 0;
    let weight = 0;
    for (const item of items) {
      estPayout += item.ratePerUnitInr * item.qty;
      disposalFee += item.disposalFeePerUnitInr * item.qty;
      co2 += item.co2FactorKg * item.qty;
      if (item.unit === 'KG') weight += item.qty;
    }
    const pickupFee = PICKUP_FEE_INSTANT;
    const couponDiscount = Math.min(
      draft.couponDiscountInr || 0,
      pickupFee,
    );
    const collectionCharges = Math.round(Math.max(0, disposalFee + pickupFee - couponDiscount) * 100) / 100;
    const est = Math.round(estPayout * 100) / 100;
    const netSettlement = Math.round((est - collectionCharges) * 100) / 100;
    return {
      estPayout: est,
      disposalFee: Math.round(disposalFee * 100) / 100,
      pickupFee,
      couponDiscount,
      collectionCharges,
      netSettlement,
      co2: Math.round(co2 * 10) / 10,
      weight: Math.round(weight * 10) / 10,
    };
  }, [items, draft.couponDiscountInr]);

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setCouponBusy(true);
    setCouponMsg(null);
    try {
      const res = await apiFetch<{ valid: boolean; discountInr: number; message: string }>(
        '/api/v1/coupons/validate',
        {
          method: 'POST',
          body: JSON.stringify({ code, feeInr: PICKUP_FEE_INSTANT }),
        },
      );
      if (res.valid) {
        patchDraft({ couponCode: code, couponDiscountInr: res.discountInr });
        setCouponInput(code);
        setCouponMsg(`${res.message} (applies to Instant pickup)`);
      } else {
        patchDraft({ couponCode: '', couponDiscountInr: 0 });
        setCouponMsg(res.message);
      }
    } catch (err) {
      setCouponMsg(err instanceof Error ? err.message : 'Could not validate coupon');
    } finally {
      setCouponBusy(false);
    }
  }

  function removeCoupon() {
    patchDraft({ couponCode: '', couponDiscountInr: 0 });
    setCouponInput('');
    setCouponMsg(null);
  }

  async function handlePhotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    setPhotoBusy(true);
    try {
      const remaining = Math.max(0, 4 - draft.photos.length);
      const picked = Array.from(files).slice(0, remaining);
      const urls: string[] = [];
      for (const f of picked) {
        urls.push(await compressImageToDataUrl(f));
      }
      patchDraft({ photos: [...draft.photos, ...urls] });
    } catch {
      // ignore failed image
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function proceed() {
    if (!user) {
      router.push('/login?next=/checkout');
      return;
    }
    router.push('/checkout');
  }

  if (authLoading || !user) {
    return (
      <div className="container-page py-20 text-center text-sm font-semibold text-charcoal/60">
        Checking your account…
      </div>
    );
  }

  if (count === 0) {
    return (
      <div className="container-page py-14">
        <div className="card mx-auto max-w-xl p-10 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emeraldBrand/10 text-emeraldBrand">
            <ShoppingBasket className="h-8 w-8" />
          </span>
          <h1 className="font-display mt-4 text-2xl font-extrabold text-ink">Your Pickup Basket is empty</h1>
          <p className="mt-2 text-sm text-charcoal/60">
            Add recyclable materials like newspapers, plastic bottles, metals or e-waste to schedule a
            doorstep pickup.
          </p>
          <Link href="/categories" className="btn-primary mt-6">
            Explore Materials <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">Step 1 of 2 · Review</div>
          <h1 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-ink">Your Pickup Basket</h1>
          <p className="mt-1 text-sm text-charcoal/60">
            {count} material{count === 1 ? '' : 's'} · Pickup in {cityName} {pincode}
          </p>
        </div>
        <button type="button" onClick={clear} className="text-xs font-bold text-rose-600 hover:underline">
          Clear basket
        </button>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Items */}
        <div className="space-y-4">
          {items.map((item) => {
            const art = MATERIAL_ART[item.slug] ?? {
              visual: 'from-emerald-50 to-emerald-100',
              icon: 'package' as const,
            };
            const step = item.unit === 'KG' && item.qty < 1 ? 0.5 : 1;
            const lineEstimate = item.ratePerUnitInr > 0
              ? item.ratePerUnitInr * item.qty
              : item.disposalFeePerUnitInr * item.qty;
            const isFee = item.disposalFeePerUnitInr > 0;
            return (
              <div key={item.materialId} className="card p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row">
                  <div className="h-24 w-24 shrink-0">
                    <CategoryIllustration icon={art.icon} visual={art.visual} size="md" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link
                          href={`/materials/${item.slug}`}
                          className="font-display text-base font-extrabold text-ink hover:text-emeraldBrand"
                        >
                          {item.name}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full bg-softBg px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-emeraldBrand">
                            {item.categoryGroup.replace('_', ' ')}
                          </span>
                          <span className="text-[11px] font-semibold text-charcoal/50">
                            {isFee
                              ? `${formatINR(item.disposalFeePerUnitInr)}/${item.unit.toLowerCase()} disposal fee`
                              : `+${formatINR(item.ratePerUnitInr)}/${item.unit.toLowerCase()} indicative`}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.materialId)}
                        className="rounded-xl p-1.5 text-charcoal/40 transition hover:bg-rose-50 hover:text-rose-600"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1 rounded-xl border border-emerald-950/10 bg-white p-1">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => setQty(item.materialId, Math.max(0, Math.round((item.qty - step) * 100) / 100))}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-softBg hover:bg-emerald-50"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <input
                            type="number"
                            step={step}
                            min={0}
                            value={item.qty}
                            onChange={(e) => setQty(item.materialId, Math.max(0, Number(e.target.value)))}
                            className="w-16 rounded-lg border-0 bg-transparent text-center text-sm font-extrabold text-ink outline-none"
                            aria-label="Quantity"
                          />
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            onClick={() => setQty(item.materialId, Math.round((item.qty + step) * 100) / 100)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg bg-softBg hover:bg-emerald-50"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="rounded-lg bg-softBg px-2.5 py-1.5 text-xs font-extrabold text-charcoal/70">
                          {item.unit}
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">
                          {isFee ? 'Est. disposal fee' : 'Est. scrap value'}
                        </div>
                        <div className={`text-sm font-extrabold ${isFee ? 'text-amber-700' : 'text-emeraldBrand'}`}>
                          {isFee ? '' : '+'}
                          {formatINR(lineEstimate)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[160px_1fr]">
                      <select
                        value={item.condition || 'Good'}
                        onChange={(e) => updateItem(item.materialId, { condition: e.target.value })}
                        className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold outline-none"
                        aria-label="Material condition"
                      >
                        {CONDITIONS.map((c) => (
                          <option key={c} value={c}>Condition: {c}</option>
                        ))}
                      </select>
                      <input
                        value={item.note || ''}
                        onChange={(e) => updateItem(item.materialId, { note: e.target.value })}
                        placeholder="Item note (optional) — e.g., 2 bags, mixed sizes"
                        className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs outline-none focus:border-emeraldBrand"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Photos & instructions */}
          <div className="card p-5">
            <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
              <Camera className="h-4 w-4 text-emeraldBrand" /> Material photographs & pickup instructions
            </div>
            <p className="mt-1 text-xs text-charcoal/55">
              Optional — photos help the collector verify your materials before pickup. Up to 4 images.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {draft.photos.map((p, i) => (
                <div key={i} className="relative h-20 w-20 overflow-hidden rounded-2xl border border-emerald-950/10">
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
                  className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl border border-dashed border-emeraldBrand/40 bg-emeraldBrand/5 text-[10px] font-bold text-emeraldBrand transition hover:bg-emeraldBrand/10"
                >
                  <Camera className="mb-1 h-4 w-4" />
                  {photoBusy ? '…' : 'Add photo'}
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
            <textarea
              rows={2}
              value={draft.notes}
              onChange={(e) => patchDraft({ notes: e.target.value })}
              placeholder="Pickup instructions — gate code, floor, best time to call, where materials are kept…"
              className="input mt-3 !text-xs"
            />
          </div>
        </div>

        {/* Summary */}
        <div className="h-fit space-y-4 lg:sticky lg:top-24">
          <div className="card p-5">
            <h2 className="font-display text-base font-extrabold text-ink">Estimated valuation</h2>
            <p className="mt-1 text-[11px] text-charcoal/50">
              Indicative only. Final value is calculated after digital weighing at pickup.
            </p>

            <div className="mt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-charcoal/65">Estimated scrap value</span>
                <span className="font-extrabold text-emeraldBrand">+{formatINR(summary.estPayout)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-charcoal/65">Disposal / collection charges</span>
                <span className="font-bold text-charcoal/80">{formatINR(summary.disposalFee)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-charcoal/65">Instant pickup fee</span>
                <span className="font-bold text-charcoal/80">{formatINR(summary.pickupFee)}</span>
              </div>
              {summary.couponDiscount > 0 && (
                <div className="flex items-center justify-between text-emeraldBrand">
                  <span>Coupon ({draft.couponCode})</span>
                  <span className="font-extrabold">-{formatINR(summary.couponDiscount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between border-t border-emerald-950/[0.06] pt-2">
                <span className="text-charcoal/65">Collection charges payable</span>
                <span className="font-extrabold text-ink">{formatINR(summary.collectionCharges)}</span>
              </div>
            </div>

            <div
              className={`mt-4 rounded-2xl p-4 ${
                summary.netSettlement >= 0 ? 'bg-emeraldBrand/5' : 'bg-amber-50'
              }`}
            >
              <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">
                {summary.netSettlement >= 0 ? 'Estimated settlement to you' : 'Estimated payable now'}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className={`text-2xl font-extrabold ${summary.netSettlement >= 0 ? 'text-emeraldBrand' : 'text-amber-800'}`}>
                  {formatINR(Math.abs(summary.netSettlement))}
                </span>
                {summary.netSettlement >= 0 && (
                  <span className="text-[11px] font-bold text-charcoal/50">after verification</span>
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-charcoal/60">
                {summary.netSettlement >= 0
                  ? 'Scrap value is credited to your WRAPSCRAP wallet after you approve the verified valuation. Collection charges, if any, are shown above.'
                  : 'Collection charges exceed estimated scrap value. You will pay the collection fee via Razorpay at checkout after weighing.'}
              </p>
            </div>

            {draft.couponCode && draft.couponDiscountInr > 0 ? (
              <div className="mt-3 flex items-center justify-between rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 px-3 py-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-extrabold text-emeraldBrand">
                  <Tag className="h-3.5 w-3.5" /> {draft.couponCode} applied
                </span>
                <button type="button" onClick={removeCoupon} className="font-bold text-charcoal/50 hover:text-rose-600">
                  Remove
                </button>
              </div>
            ) : (
              <form onSubmit={applyCoupon} className="mt-3">
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Coupon code"
                    className="input !py-2.5 !text-xs"
                  />
                  <button type="submit" disabled={couponBusy} className="btn-ghost shrink-0 !px-4 !py-2.5 !text-xs">
                    {couponBusy ? '…' : 'Apply'}
                  </button>
                </div>
                {couponMsg && <p className="mt-2 text-[11px] font-semibold text-charcoal/60">{couponMsg}</p>}
                {(couponsQ.data?.coupons ?? []).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(couponsQ.data?.coupons ?? []).map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setCouponInput(c.code)}
                        className="rounded-full border border-emeraldBrand/15 bg-white px-2.5 py-1 text-[10px] font-extrabold text-emeraldBrand hover:bg-emeraldBrand/5"
                        title={c.description}
                      >
                        {c.code}
                      </button>
                    ))}
                  </div>
                )}
              </form>
            )}

            <button type="button" onClick={proceed} className="btn-primary mt-4 w-full">
              {user ? 'Continue to Checkout' : 'Sign in to Checkout'}
              <ArrowRight className="h-4 w-4" />
            </button>
            <p className="mt-2 text-center text-[11px] text-charcoal/50">
              Scheduled pickups have ₹0 pickup fee. Coupons apply to Instant pickup fees.
            </p>
          </div>

          <div className="card space-y-2.5 p-5 text-xs">
            <div className="flex items-center gap-2 font-extrabold text-ink">
              <ShieldCheck className="h-4 w-4 text-emeraldBrand" /> Why you can trust WRAPSCRAP
            </div>
            <div className="flex items-start gap-2 text-charcoal/65">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldBrand" />
              Verified collectors with digital weighing at your doorstep.
            </div>
            <div className="flex items-start gap-2 text-charcoal/65">
              <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldBrand" />
              Live pickup tracking from assignment to completion.
            </div>
            <div className="flex items-start gap-2 text-charcoal/65">
              <Leaf className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldBrand" />
              Est. {summary.co2} kg CO₂ saved · {summary.weight} kg recyclables
            </div>
            <div className="flex items-start gap-2 text-charcoal/65">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldBrand" />
              Payments secured by Razorpay. Card details are never stored.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
