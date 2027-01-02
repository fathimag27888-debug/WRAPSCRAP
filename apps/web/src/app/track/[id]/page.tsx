'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  Truck,
  XCircle,
} from 'lucide-react';
import { formatDateIST, formatINR } from '@wrapscrap/config';
import { StatusBadge } from '@wrapscrap/ui';
import { apiFetch, getToken } from '../../../lib/api';
import { PICKUP_TYPE_LABELS } from '../../../lib/catalog';
import { useAuth } from '../../../components/Providers';

const TIMELINE = [
  { status: 'PENDING', label: 'Request placed', desc: 'Pickup request received' },
  { status: 'SEARCHING_COLLECTOR', label: 'Searching for collector', desc: 'Finding the nearest verified partner' },
  { status: 'ASSIGNED', label: 'Collector assigned', desc: 'A verified collector has been notified' },
  { status: 'ACCEPTED', label: 'Collector accepted', desc: 'Your collector is preparing for pickup' },
  { status: 'EN_ROUTE', label: 'Collector on the way', desc: 'Heading to your address' },
  { status: 'ARRIVED', label: 'Collector arrived', desc: 'Collector is at your doorstep' },
  { status: 'INSPECTING', label: 'Material inspection & weighing', desc: 'Verifying material quality and weight' },
  { status: 'AWAITING_APPROVAL', label: 'Final valuation ready', desc: 'Review and approve the verified valuation' },
  { status: 'COMPLETED', label: 'Settlement & completion', desc: 'Pickup completed and settlement processed' },
];

const STATUS_ORDER = TIMELINE.map((t) => t.status);

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export default function TrackPickupPage() {
  const params = useParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const searchParams = useSearchParams();
  const justPaid = searchParams.get('paid') === '1';
  const paidWithWallet = searchParams.get('wallet') === '1';
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [liveLoc, setLiveLoc] = useState<{ lat: number; lng: number; timestamp?: string } | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [rated, setRated] = useState(false);

  const detailQ = useQuery({
    queryKey: ['booking-detail', id],
    queryFn: () =>
      apiFetch<{ booking: any; events: any[]; collector: any | null }>(`/api/v1/bookings/${id}`),
    enabled: Boolean(user && id),
    refetchInterval: 15_000,
  });

  useEffect(() => {
    if (!user || !id) return;
    const socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:4000', {
      auth: { token: getToken() },
    });
    socket.emit('booking:subscribe', id);
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['booking-detail', id] });
    socket.on('booking:status', refresh);
    socket.on('valuation:submitted', refresh);
    socket.on('collector:location', (payload: { lat: number; lng: number; timestamp?: string }) => {
      if (typeof payload?.lat === 'number' && typeof payload?.lng === 'number') {
        setLiveLoc(payload);
      }
    });
    return () => {
      socket.disconnect();
    };
  }, [user, id, queryClient]);

  const booking = detailQ.data?.booking;
  const events = detailQ.data?.events ?? [];
  const collector = detailQ.data?.collector;

  const currentIdx = booking ? STATUS_ORDER.indexOf(booking.status) : -1;
  const isTerminalNegative = booking && ['CANCELLED', 'DISPUTED', 'FAILED'].includes(booking.status);

  const collectorCoords = useMemo(() => {
    if (liveLoc) return liveLoc;
    if (collector?.currentLat != null && collector?.currentLng != null) {
      return { lat: collector.currentLat, lng: collector.currentLng, timestamp: collector.lastLocationAt };
    }
    return null;
  }, [liveLoc, collector]);

  async function act(path: string, body?: unknown, successMsg?: string) {
    setBusy(true);
    setActionMsg(null);
    try {
      await apiFetch(path, {
        method: 'POST',
        body: body ? JSON.stringify(body) : undefined,
      });
      if (successMsg) setActionMsg(successMsg);
      queryClient.invalidateQueries({ queryKey: ['booking-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['my-wallet'] });
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  }

  if (!user && !loading) {
    return (
      <div className="container-page py-16 text-center">
        <Truck className="mx-auto h-10 w-10 text-emeraldBrand" />
        <h1 className="font-display mt-3 text-2xl font-extrabold text-ink">Sign in to track your pickup</h1>
        <p className="mt-2 text-sm text-charcoal/60">Track your collector live and approve final valuations.</p>
        <Link href="/login" className="btn-primary mt-5">Sign In</Link>
      </div>
    );
  }

  if (detailQ.isLoading) {
    return (
      <div className="container-page space-y-4 py-8">
        <div className="h-36 animate-pulse rounded-3xl bg-emerald-950/[0.05]" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="h-80 animate-pulse rounded-3xl bg-emerald-950/[0.05] lg:col-span-2" />
          <div className="h-80 animate-pulse rounded-3xl bg-emerald-950/[0.05]" />
        </div>
      </div>
    );
  }

  if (detailQ.isError || !booking) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Pickup not found</h1>
        <p className="mt-2 text-sm text-charcoal/60">
          {detailQ.error instanceof Error ? detailQ.error.message : 'This pickup may belong to another account.'}
        </p>
        <Link href="/customer?tab=orders" className="btn-primary mt-5">
          <ArrowLeft className="h-4 w-4" /> My Orders
        </Link>
      </div>
    );
  }

  const status = booking.status as string;
  const activeIdx = STATUS_ORDER.indexOf(status);

  return (
    <div className="container-page space-y-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/customer?tab=orders" className="inline-flex items-center gap-1.5 text-xs font-bold text-charcoal/60 hover:text-emeraldBrand">
            <ArrowLeft className="h-3.5 w-3.5" /> My orders
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink">Pickup {booking.bookingRef}</h1>
            <StatusBadge status={status} />
          </div>
          <p className="mt-1 text-xs text-charcoal/55">
            Placed {formatDateIST(booking.createdAt)} · {PICKUP_TYPE_LABELS[booking.pickupType] || booking.pickupType}
            {booking.scheduledAt ? ` · Scheduled ${new Date(booking.scheduledAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => detailQ.refetch()}
          className="btn-ghost !py-2.5 !text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${detailQ.isFetching ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {justPaid && (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emeraldBrand" />
              <div>
                <div className="font-display text-base font-extrabold text-ink">Order confirmed</div>
                <p className="mt-1 text-xs text-charcoal/65">
                  Payment received {paidWithWallet ? 'from your WRAPSCRAP wallet' : 'through Razorpay'} for pickup{' '}
                  <strong className="text-ink">{booking.bookingRef}</strong>. Your GST invoice is ready in your account.
                </p>
              </div>
            </div>
            <Link href="/customer?tab=invoices" className="btn-primary !py-2.5 !text-xs">
              View invoice
            </Link>
          </div>
        </div>
      )}

      {actionMsg && (
        <div className="rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 px-4 py-3 text-xs font-bold text-emeraldBrand">
          {actionMsg}
        </div>
      )}

      {status === 'AWAITING_APPROVAL' && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wide text-amber-800">Final valuation ready</div>
              <div className="mt-1 text-2xl font-extrabold text-amber-950">
                {formatINR(booking.actualValueInr ?? 0)}
              </div>
              <p className="mt-1 text-xs text-amber-900/80">
                Verified settlement direction:{' '}
                {booking.settlementDirection === 'PAY_CUSTOMER'
                  ? `Pay ${formatINR(booking.netSettlementInr ?? 0)} to your wallet`
                  : booking.settlementDirection === 'COLLECT_FEE'
                    ? `Collection fee of ${formatINR(booking.netSettlementInr ?? 0)} payable`
                    : 'No net settlement'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => act(`/api/v1/bookings/${booking._id}/approve`, { decision: 'APPROVE' }, 'Valuation approved — pickup completed.')}
                className="btn-primary !py-2.5 !text-xs"
              >
                <CheckCircle2 className="h-4 w-4" /> Approve & Settle
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => act(`/api/v1/bookings/${booking._id}/approve`, { decision: 'DISPUTE', reason: 'Customer disputed valuation' }, 'Dispute raised. Our team will review.')}
                className="btn-ghost !border-rose-200 !py-2.5 !text-xs !text-rose-700"
              >
                <XCircle className="h-4 w-4" /> Dispute
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          {/* Collector / live tracking */}
          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-950/[0.06] px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                <Truck className="h-4 w-4 text-emeraldBrand" /> Live pickup tracking
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emeraldBrand/10 px-2.5 py-1 text-[10px] font-extrabold text-emeraldBrand">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emeraldBrand" />
                Real-time updates
              </span>
            </div>

            <div className="p-5">
              {collector ? (
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emeraldBrand text-lg font-extrabold text-white">
                      {(collector.name || 'W').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-ink">
                        {collector.name}
                        <ShieldCheck className="h-4 w-4 text-emeraldBrand" />
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-charcoal/60">
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                          {(collector.ratingAvg ?? 5).toFixed(1)} ({collector.ratingCount ?? 0})
                        </span>
                        <span>· Verified collector</span>
                        {collector.totalJobsCompleted != null && <span>· {collector.totalJobsCompleted} pickups</span>}
                      </div>
                      {collector.vehicleNumber && (
                        <div className="mt-0.5 text-[11px] text-charcoal/55">
                          {collector.vehicleType?.replace('_', ' ')} · {collector.vehicleNumber}
                        </div>
                      )}
                    </div>
                  </div>
                  {collector.phone && (
                    <a href={`tel:${collector.phone}`} className="btn-primary !py-2.5 !text-xs">
                      <Phone className="h-4 w-4" /> Contact collector
                    </a>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-softBg p-4 text-xs text-charcoal/65">
                  {isTerminalNegative
                    ? 'This pickup is no longer active.'
                    : 'Searching for a verified collector near you. You will see collector details here as soon as one accepts.'}
                </div>
              )}

              {/* Map */}
              <div className="mt-4 overflow-hidden rounded-2xl border border-emerald-950/[0.08] bg-softBg">
                <iframe
                  title="Pickup location map"
                  className="h-64 w-full"
                  loading="lazy"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${booking.lng - 0.012}%2C${booking.lat - 0.012}%2C${booking.lng + 0.012}%2C${booking.lat + 0.012}&layer=mapnik&marker=${booking.lat}%2C${booking.lng}`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-950/[0.06] bg-white px-4 py-3 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                    <MapPin className="h-3.5 w-3.5 text-emeraldBrand" />
                    Pickup point: {booking.addressLine} ({booking.pincode})
                  </span>
                  {collectorCoords ? (
                    <span className="font-semibold text-charcoal/60">
                      Collector location: {Number(collectorCoords.lat).toFixed(4)}, {Number(collectorCoords.lng).toFixed(4)}
                      {liveLoc?.timestamp
                        ? ` · updated ${new Date(liveLoc.timestamp).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })}`
                        : ' · last known'}
                      {' · '}
                      ≈ {haversineKm(booking.lat, booking.lng, collectorCoords.lat, collectorCoords.lng)} km away
                    </span>
                  ) : (
                    <span className="font-semibold text-charcoal/50">
                      Collector live GPS not available yet — map shows your pickup point. ETA is shared once the collector is en route.
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Status timeline */}
          <div className="card p-5 sm:p-6">
            <h2 className="font-display text-base font-extrabold text-ink">Pickup status</h2>
            {isTerminalNegative && (
              <div className="mt-3 rounded-2xl bg-rose-50 p-3 text-xs font-bold text-rose-700">
                This pickup is {status.replace(/_/g, ' ').toLowerCase()}.
              </div>
            )}
            <ol className="mt-4 space-y-0">
              {TIMELINE.map((step, i) => {
                const done = activeIdx >= i && !isTerminalNegative;
                const current = activeIdx === i && !isTerminalNegative;
                const event = events.find((e) => e.status === step.status);
                return (
                  <li key={step.status} className="relative flex gap-3 pb-5 last:pb-0">
                    {i < TIMELINE.length - 1 && (
                      <span
                        className={`absolute left-[11px] top-6 h-full w-0.5 ${
                          done && activeIdx > i ? 'bg-emeraldBrand' : 'bg-emerald-950/[0.08]'
                        }`}
                      />
                    )}
                    <span
                      className={`relative z-10 mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                        current
                          ? 'border-emeraldBrand bg-emeraldBrand text-white'
                          : done
                            ? 'border-emeraldBrand bg-emeraldBrand/10 text-emeraldBrand'
                            : 'border-emerald-950/10 bg-white text-charcoal/30'
                      }`}
                    >
                      {done && !current ? <CheckCircle2 className="h-4 w-4" /> : <span className="h-2 w-2 rounded-full bg-current" />}
                    </span>
                    <div className="min-w-0">
                      <div className={`text-xs font-extrabold ${done ? 'text-ink' : 'text-charcoal/40'}`}>
                        {step.label}
                        {current && (
                          <span className="ml-2 rounded-full bg-emeraldBrand/10 px-2 py-0.5 text-[10px] font-extrabold text-emeraldBrand">
                            Current
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-charcoal/55">{event?.note || step.desc}</div>
                      {event && (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-charcoal/40">
                          <Clock className="h-3 w-3" />
                          {new Date(event.createdAt).toLocaleString('en-IN', {
                            timeZone: 'Asia/Kolkata',
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* Rating for completed */}
          {status === 'COMPLETED' && collector && (
            <div className="card p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Rate your pickup experience</h2>
              {rated ? (
                <p className="mt-2 text-xs font-bold text-emeraldBrand">Thanks for your feedback!</p>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold outline-none"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>{r} ★</option>
                    ))}
                  </select>
                  <input
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Comment (optional)"
                    className="input flex-1 !py-2 !text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await act(`/api/v1/bookings/${booking._id}/rate`, { rating, comment }, 'Rating submitted.');
                      setRated(true);
                    }}
                    className="btn-primary !py-2 !text-xs"
                  >
                    Submit rating
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="h-fit space-y-4">
          <div className="card p-5">
            <div className="text-[11px] font-extrabold uppercase tracking-wide text-charcoal/45">Estimated value</div>
            <div className="mt-1 text-2xl font-extrabold text-emeraldBrand">
              +{formatINR(booking.actualValueInr ?? booking.estimatedValueInr ?? 0)}
            </div>
            <div className="mt-1 text-[11px] text-charcoal/50">
              {booking.actualValueInr != null ? 'Verified after weighing' : 'Indicative — verified at pickup'}
            </div>

            <div className="mt-4 space-y-1.5 border-t border-emerald-950/[0.06] pt-3 text-xs">
              <div className="flex justify-between">
                <span className="text-charcoal/60">Collection charges</span>
                <span className="font-bold text-ink">{formatINR(booking.collectionFeeInr ?? 0)}</span>
              </div>
              {booking.couponDiscountInr > 0 && (
                <div className="flex justify-between text-emeraldBrand">
                  <span>Coupon {booking.couponCode}</span>
                  <span className="font-extrabold">-{formatINR(booking.couponDiscountInr)}</span>
                </div>
              )}
              {booking.netSettlementInr != null && (
                <div className="flex justify-between border-t border-emerald-950/[0.06] pt-1.5 font-extrabold">
                  <span>Net settlement</span>
                  <span className={booking.settlementDirection === 'PAY_CUSTOMER' ? 'text-emeraldBrand' : 'text-amber-800'}>
                    {formatINR(booking.netSettlementInr)}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-charcoal/60">CO₂ saved</span>
                <span className="font-bold text-emeraldBrand">{booking.co2SavedKg ?? 0} kg</span>
              </div>
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-display text-sm font-extrabold text-ink">Pickup details</h3>
            <div className="mt-3 space-y-2 text-xs text-charcoal/65">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldBrand" />
                <span>{booking.addressLine}, {booking.pincode}</span>
              </div>
              <div className="flex items-start gap-2">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldBrand" />
                <span>{PICKUP_TYPE_LABELS[booking.pickupType] || booking.pickupType}</span>
              </div>
              {booking.notes && (
                <div className="rounded-xl bg-softBg p-2.5 text-[11px] text-charcoal/60">{booking.notes}</div>
              )}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-display text-sm font-extrabold text-ink">Materials ({booking.items?.length ?? 0})</h3>
            <div className="mt-3 space-y-2">
              {(booking.items ?? []).map((item: any, idx: number) => (
                <div key={idx} className="flex items-start justify-between gap-2 rounded-2xl bg-softBg px-3 py-2.5 text-xs">
                  <div>
                    <div className="font-extrabold text-ink">{item.materialName}</div>
                    <div className="mt-0.5 text-[11px] text-charcoal/55">
                      {item.actualQty != null ? `Actual ${item.actualQty}` : `Est. ${item.estimatedQty}`} {String(item.unit).toLowerCase()}
                      {item.condition ? ` · ${item.condition}` : ''}
                    </div>
                  </div>
                  <div className="text-right font-extrabold text-emeraldBrand">
                    {formatINR(item.actualValueInr ?? item.estimatedValueInr ?? 0)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {['PENDING', 'SEARCHING_COLLECTOR', 'ASSIGNED', 'ACCEPTED', 'EN_ROUTE', 'ARRIVED'].includes(status) && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(`/api/v1/bookings/${booking._id}/status`, { status: 'CANCELLED', note: 'Cancelled by customer' }, 'Pickup cancelled.')}
              className="btn-ghost w-full !border-rose-200 !py-2.5 !text-xs !text-rose-700"
            >
              Cancel pickup
            </button>
          )}

          <div className="rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 p-4 text-[11px] text-charcoal/65">
            <div className="inline-flex items-center gap-1.5 font-extrabold text-emeraldBrand">
              <Package className="h-3.5 w-3.5" /> Payments secured
            </div>
            <p className="mt-1.5 leading-relaxed">
              Payments are verified server-side with Razorpay signatures. After pickup, the
              valuation is auto-approved and the scrap payout plus pickup cashback are credited to
              your wallet.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
