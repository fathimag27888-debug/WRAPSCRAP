'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Bot,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  Gift,
  Headphones,
  Leaf,
  MapPin,
  PackageCheck,
  Repeat,
  Settings,
  ShoppingBasket,
  Star,
  Tag,
  Trash2,
  Truck,
  User,
  Wallet,
} from 'lucide-react';
import { formatDateIST, formatINR } from '@wrapscrap/config';
import { MetricCard, StatusBadge } from '@wrapscrap/ui';
import type { AuthUserDTO } from '@wrapscrap/shared-types';
import { apiFetch } from '../../lib/api';
import { CITY_OPTIONS, PICKUP_TYPE_LABELS } from '../../lib/catalog';
import { useAuth, useBasket } from '../../components/Providers';
import { CheckoutDraft, SavedAddress, getDraft, saveDraft } from '../../lib/checkoutDraft';

type Tab =
  | 'overview'
  | 'orders'
  | 'invoices'
  | 'wallet'
  | 'rewards'
  | 'addresses'
  | 'subscriptions'
  | 'notifications'
  | 'support'
  | 'settings';

const TABS: Array<{ id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'orders', label: 'My Pickups', icon: PackageCheck },
  { id: 'invoices', label: 'Invoices', icon: FileText },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'rewards', label: 'Rewards & Coupons', icon: Gift },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'subscriptions', label: 'Recurring', icon: Repeat },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'support', label: 'Support & AI', icon: Headphones },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const ACTIVE_STATUSES = [
  'PENDING',
  'SEARCHING_COLLECTOR',
  'ASSIGNED',
  'ACCEPTED',
  'EN_ROUTE',
  'ARRIVED',
  'INSPECTING',
  'AWAITING_APPROVAL',
];

export default function CustomerAccountPage() {
  const { user, loading, refreshUser, logout } = useAuth();
  const { count } = useBasket();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('overview');
  const [orderFilter, setOrderFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'RECURRING'>('ALL');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Wallet
  const [withdrawAmt, setWithdrawAmt] = useState('100');

  // Rating drafts
  const [ratingDraft, setRatingDraft] = useState<Record<string, { rating: number; comment: string }>>({});

  // Assistant + complaint
  const [aiQuery, setAiQuery] = useState('');
  const [aiReply, setAiReply] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [complaint, setComplaint] = useState({ bookingRef: '', subject: '', description: '' });
  const [complaintMsg, setComplaintMsg] = useState<string | null>(null);

  // Addresses
  const [draft, setDraft] = useState<CheckoutDraft | null>(null);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    addressLine: '',
    pincode: '570017',
    cityCode: 'MYSURU',
  });

  // Settings
  const [profileForm, setProfileForm] = useState({ name: '', email: '', cityCode: 'MYSURU' });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab') as Tab | null;
    if (t && TABS.some((x) => x.id === t)) setTab(t);
  }, []);

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        email: user.email || '',
        cityCode: user.cityCode || 'MYSURU',
      });
    }
  }, [user]);

  useEffect(() => {
    if (tab === 'addresses') setDraft(getDraft());
  }, [tab]);

  const bookingsQ = useQuery({
    queryKey: ['my-bookings'],
    queryFn: () => apiFetch<{ bookings: any[] }>('/api/v1/bookings'),
    enabled: Boolean(user),
  });

  const walletQ = useQuery({
    queryKey: ['my-wallet'],
    queryFn: () =>
      apiFetch<{
        wallet: { withdrawableBalanceInr: number; promoCreditsInr: number; rewardPoints: number };
        transactions: Array<{ _id: string; type: string; amountInr: number; referenceId: string; description: string; createdAt: string }>;
      }>('/api/v1/wallet'),
    enabled: Boolean(user && (tab === 'wallet' || tab === 'overview' || tab === 'rewards')),
  });

  const invoicesQ = useQuery({
    queryKey: ['my-invoices'],
    queryFn: () => apiFetch<{ invoices: any[] }>('/api/v1/invoices'),
    enabled: Boolean(user && tab === 'invoices'),
  });

  const notificationsQ = useQuery({
    queryKey: ['my-notifications'],
    queryFn: () => apiFetch<{ notifications: any[] }>('/api/v1/notifications'),
    enabled: Boolean(user && tab === 'notifications'),
  });

  const couponsQ = useQuery({
    queryKey: ['account-coupons'],
    queryFn: () =>
      apiFetch<{ coupons: Array<{ code: string; description: string; discountType: string; discountValue: number; minFeeInr: number }> }>(
        '/api/v1/coupons',
      ),
    enabled: Boolean(user && (tab === 'rewards' || tab === 'overview')),
  });

  const bookings: any[] = bookingsQ.data?.bookings ?? [];
  const activeBookings = bookings.filter((b) => ACTIVE_STATUSES.includes(b.status));
  const completedBookings = bookings.filter((b) => b.status === 'COMPLETED');
  const recurringBookings = bookings.filter((b) => b.pickupType === 'RECURRING');

  const filteredBookings = useMemo(() => {
    if (orderFilter === 'ACTIVE') return activeBookings;
    if (orderFilter === 'COMPLETED') return completedBookings;
    if (orderFilter === 'RECURRING') return recurringBookings;
    return bookings;
  }, [orderFilter, bookings, activeBookings, completedBookings, recurringBookings]);

  const wallet = walletQ.data?.wallet;

  const totalCo2 = bookings.reduce((s, b) => s + Number(b.co2SavedKg ?? 0), 0);
  const totalValue = completedBookings.reduce((s, b) => s + Number(b.actualValueInr ?? b.estimatedValueInr ?? 0), 0);

  async function respondValuation(bookingId: string, decision: 'APPROVE' | 'DISPUTE') {
    setBusy(true);
    setMsg(null);
    try {
      await apiFetch(`/api/v1/bookings/${bookingId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ decision, reason: decision === 'DISPUTE' ? 'Disputed by customer' : undefined }),
      });
      setMsg(decision === 'APPROVE' ? 'Valuation approved — pickup completed and settlement processed.' : 'Dispute submitted.');
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
      queryClient.invalidateQueries({ queryKey: ['my-wallet'] });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  }

  async function cancelBooking(bookingId: string) {
    await apiFetch(`/api/v1/bookings/${bookingId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: 'CANCELLED', note: 'Cancelled by customer' }),
    });
    queryClient.invalidateQueries({ queryKey: ['my-bookings'] });
  }

  async function submitRating(bookingId: string) {
    const d = ratingDraft[bookingId];
    if (!d) return;
    await apiFetch(`/api/v1/bookings/${bookingId}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating: d.rating, comment: d.comment }),
    });
    setMsg('Thanks for rating your pickup!');
  }

  async function withdraw() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiFetch<{ payoutReference?: string; testMode?: boolean }>('/api/v1/wallet/withdraw', {
        method: 'POST',
        body: JSON.stringify({ amountInr: Number(withdrawAmt) }),
      });
      setMsg(
        `Money credited to your account using Razorpay${res?.testMode ? ' (Test Mode)' : ''}. Payout reference: ${res?.payoutReference ?? '—'}. See Notifications for the confirmation.`,
      );
      queryClient.invalidateQueries({ queryKey: ['my-wallet'] });
      queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Withdrawal failed');
    } finally {
      setBusy(false);
    }
  }

  async function generateInvoice(bookingId: string) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiFetch<{ invoice: any; created: boolean }>(`/api/v1/invoices/booking/${bookingId}`, {
        method: 'POST',
      });
      setMsg(res.created ? `Invoice ${res.invoice.invoiceNumber} generated.` : `Invoice ${res.invoice.invoiceNumber} already exists.`);
      queryClient.invalidateQueries({ queryKey: ['my-invoices'] });
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not generate invoice');
    } finally {
      setBusy(false);
    }
  }

  async function openInvoice(id: string) {
    try {
      const invoice = await apiFetch<{ html: string }>(`/api/v1/invoices/${id}`);
      const url = URL.createObjectURL(new Blob([invoice.html], { type: 'text/html' }));
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not open invoice');
    }
  }

  async function downloadInvoice(id: string, invoiceNumber: string) {
    try {
      const invoice = await apiFetch<{ html: string }>(`/api/v1/invoices/${id}`);
      const url = URL.createObjectURL(new Blob([invoice.html], { type: 'text/html' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceNumber || 'invoice'}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not download invoice');
    }
  }

  async function askAssistant(e: React.FormEvent) {
    e.preventDefault();
    if (!aiQuery.trim()) return;
    setAiBusy(true);
    try {
      const res = await apiFetch<{ reply: string }>('/api/v1/support/assistant', {
        method: 'POST',
        body: JSON.stringify({ message: aiQuery }),
      });
      setAiReply(res.reply);
    } catch (e) {
      setAiReply(e instanceof Error ? e.message : 'Assistant unavailable');
    } finally {
      setAiBusy(false);
    }
  }

  async function submitComplaint(e: React.FormEvent) {
    e.preventDefault();
    setComplaintMsg(null);
    try {
      await apiFetch('/api/v1/support/complaints', {
        method: 'POST',
        body: JSON.stringify(complaint),
      });
      setComplaintMsg('Complaint registered. Our support team will reach out.');
      setComplaint({ bookingRef: '', subject: '', description: '' });
    } catch (e) {
      setComplaintMsg(e instanceof Error ? e.message : 'Could not submit complaint');
    }
  }

  function addAddress(e: React.FormEvent) {
    e.preventDefault();
    const cur = draft ?? getDraft();
    const city = CITY_OPTIONS.find((c) => c.code === addrForm.cityCode);
    const addr: SavedAddress = {
      id: `addr_${Date.now()}`,
      label: addrForm.label || 'Home',
      addressLine: addrForm.addressLine.trim(),
      pincode: addrForm.pincode,
      lat: city?.code ? getDraft(addrForm.cityCode, addrForm.pincode).lat : cur.lat,
      lng: city?.code ? getDraft(addrForm.cityCode, addrForm.pincode).lng : cur.lng,
    };
    if (!addr.addressLine || !/^\d{6}$/.test(addr.pincode)) {
      setMsg('Enter a valid address and 6-digit pincode.');
      return;
    }
    const next = { ...cur, savedAddresses: [addr, ...cur.savedAddresses].slice(0, 8) };
    saveDraft(next);
    setDraft(next);
    setAddrForm({ ...addrForm, addressLine: '' });
    setMsg('Address saved.');
  }

  function removeAddress(id: string) {
    const cur = draft ?? getDraft();
    const next = { ...cur, savedAddresses: cur.savedAddresses.filter((a) => a.id !== id) };
    saveDraft(next);
    setDraft(next);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await apiFetch<AuthUserDTO>('/api/v1/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      });
      await refreshUser();
      setMsg('Profile updated successfully.');
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not update profile');
    } finally {
      setBusy(false);
    }
  }

  if (!user && !loading) {
    return (
      <div className="container-page py-16 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emeraldBrand/10 text-emeraldBrand">
          <User className="h-8 w-8" />
        </span>
        <h1 className="font-display mt-4 text-2xl font-extrabold text-ink">My WRAPSCRAP Account</h1>
        <p className="mt-2 text-sm text-charcoal/60">
          Sign in to manage pickup orders, wallet earnings, rewards and saved addresses.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/login?next=/customer" className="btn-primary">Sign In</Link>
          <Link href="/register" className="btn-ghost">Register</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">My account</div>
          <h1 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-ink">
            Hello, {user?.name || user?.phone}
          </h1>
          <p className="mt-1 text-sm text-charcoal/60">
            {user?.role} · {user?.cityCode}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/basket" className="btn-ghost !py-2.5 !text-xs">
            <ShoppingBasket className="h-4 w-4" /> Pickup Basket {count > 0 ? `(${count})` : ''}
          </Link>
          <Link href="/categories" className="btn-primary !py-2.5 !text-xs">
            Book New Pickup <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setMsg(null);
            }}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs font-extrabold transition ${
              tab === t.id
                ? 'bg-emeraldBrand text-white shadow-soft'
                : 'border border-emerald-950/[0.08] bg-white text-charcoal/70 hover:border-emeraldBrand/30 hover:text-emeraldBrand'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="mt-4 rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 px-4 py-3 text-xs font-bold text-emeraldBrand">
          {msg}
        </div>
      )}

      <div className="mt-6">
        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <MetricCard label="Active pickups" value={activeBookings.length} icon={<Truck className="h-5 w-5 text-emeraldBrand" />} />
              <MetricCard label="Completed pickups" value={completedBookings.length} icon={<CheckCircle2 className="h-5 w-5 text-emeraldBrand" />} />
              <MetricCard label="Wallet balance" value={formatINR(wallet?.withdrawableBalanceInr ?? 0)} icon={<Wallet className="h-5 w-5 text-emeraldBrand" />} />
              <MetricCard label="Reward points" value={wallet?.rewardPoints ?? 0} icon={<Gift className="h-5 w-5 text-emeraldBrand" />} />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.5fr_1fr]">
              <div className="card p-5 sm:p-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-extrabold text-ink">Active pickups</h2>
                  <button type="button" onClick={() => setTab('orders')} className="text-xs font-extrabold text-emeraldBrand hover:underline">
                    All pickups →
                  </button>
                </div>
                {activeBookings.length === 0 ? (
                  <div className="mt-4 rounded-2xl bg-softBg p-6 text-center text-xs text-charcoal/60">
                    No active pickups right now.{' '}
                    <Link href="/categories" className="font-bold text-emeraldBrand hover:underline">Schedule one →</Link>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3">
                    {activeBookings.slice(0, 3).map((b) => (
                      <Link
                        key={b._id}
                        href={`/track/${b._id}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-950/[0.06] bg-white p-4 transition hover:border-emeraldBrand/30 hover:shadow-soft"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-extrabold text-ink">{b.bookingRef}</span>
                            <StatusBadge status={b.status} />
                          </div>
                          <div className="mt-1 text-[11px] text-charcoal/55">
                            {b.addressLine} ({b.pincode}) · {PICKUP_TYPE_LABELS[b.pickupType] || b.pickupType}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-extrabold text-emeraldBrand">
                            {formatINR(b.actualValueInr ?? b.estimatedValueInr ?? 0)}
                          </div>
                          <div className="text-[10px] font-bold text-charcoal/45">Track live →</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="card p-5">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                    <Leaf className="h-4 w-4 text-emeraldBrand" /> Your impact
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div className="rounded-2xl bg-softBg p-3">
                      <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">CO₂ saved</div>
                      <div className="mt-1 text-lg font-extrabold text-emeraldBrand">{totalCo2.toFixed(1)} kg</div>
                    </div>
                    <div className="rounded-2xl bg-softBg p-3">
                      <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Verified value</div>
                      <div className="mt-1 text-lg font-extrabold text-emeraldBrand">{formatINR(totalValue)}</div>
                    </div>
                  </div>
                </div>
                <div className="card p-5">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
                    <Tag className="h-4 w-4 text-emeraldBrand" /> Active offers
                  </div>
                  <div className="mt-3 space-y-2">
                    {(couponsQ.data?.coupons ?? []).slice(0, 2).map((c) => (
                      <div key={c.code} className="rounded-2xl bg-softBg p-3 text-xs">
                        <div className="font-extrabold text-emeraldBrand">{c.code}</div>
                        <div className="mt-0.5 text-charcoal/60">{c.description}</div>
                      </div>
                    ))}
                    {(couponsQ.data?.coupons ?? []).length === 0 && (
                      <div className="text-xs text-charcoal/50">No offers available right now.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'ALL' as const, label: `All (${bookings.length})` },
                { id: 'ACTIVE' as const, label: `Active (${activeBookings.length})` },
                { id: 'COMPLETED' as const, label: `Completed (${completedBookings.length})` },
                { id: 'RECURRING' as const, label: `Recurring (${recurringBookings.length})` },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrderFilter(f.id)}
                  className={`chip ${orderFilter === f.id ? 'chip-active' : ''}`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {bookingsQ.isLoading && <div className="h-40 animate-pulse rounded-3xl bg-emerald-950/[0.05]" />}
            {!bookingsQ.isLoading && filteredBookings.length === 0 && (
              <div className="card p-10 text-center">
                <PackageCheck className="mx-auto h-8 w-8 text-emeraldBrand" />
                <p className="mt-3 text-sm font-bold text-ink">No pickups here yet</p>
                <Link href="/categories" className="btn-primary mt-4 !py-2.5 !text-xs">Schedule a pickup</Link>
              </div>
            )}

            {filteredBookings.map((b) => (
              <div key={b._id} className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="font-mono text-xs font-extrabold text-charcoal/60">{b.bookingRef}</span>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <StatusBadge status={b.status} />
                      <span className="text-xs text-charcoal/50">{formatDateIST(b.createdAt)}</span>
                      <span className="text-xs text-charcoal/50">· {PICKUP_TYPE_LABELS[b.pickupType] || b.pickupType}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-charcoal/50">
                      {b.actualValueInr != null ? 'Verified valuation' : 'Estimated value'}
                    </div>
                    <div className="text-lg font-extrabold text-emeraldBrand">
                      {formatINR(b.actualValueInr ?? b.estimatedValueInr ?? 0)}
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-xs text-charcoal/60">{b.addressLine} ({b.pincode})</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(b.items ?? []).map((it: any, idx: number) => (
                    <span key={idx} className="rounded-full bg-softBg px-2.5 py-1 text-[10px] font-bold text-charcoal/65">
                      {it.materialName} × {it.actualQty ?? it.estimatedQty} {String(it.unit).toLowerCase()}
                    </span>
                  ))}
                </div>

                {b.status === 'AWAITING_APPROVAL' && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <div className="text-xs font-bold text-amber-900">
                      Final valuation ready: {formatINR(b.actualValueInr ?? 0)} ({String(b.settlementDirection).replace('_', ' ')})
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => respondValuation(b._id, 'APPROVE')}
                        className="btn-primary !py-2 !text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Settle
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => respondValuation(b._id, 'DISPUTE')}
                        className="btn-ghost !border-rose-200 !py-2 !text-xs !text-rose-700"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" /> Dispute
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link href={`/track/${b._id}`} className="btn-ghost !py-2 !text-xs">
                    <Truck className="h-3.5 w-3.5" /> Track pickup
                  </Link>
                  {['PENDING', 'SEARCHING_COLLECTOR', 'ASSIGNED', 'ACCEPTED', 'EN_ROUTE', 'ARRIVED'].includes(b.status) && (
                    <button
                      type="button"
                      onClick={() => cancelBooking(b._id)}
                      className="rounded-2xl border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                    >
                      Cancel pickup
                    </button>
                  )}
                  {b.status === 'COMPLETED' && (
                    <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-softBg p-2 pl-3">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-charcoal/70">
                        <Star className="h-3.5 w-3.5 text-amber-500" /> Rate:
                      </span>
                      <select
                        value={ratingDraft[b._id]?.rating ?? 5}
                        onChange={(e) =>
                          setRatingDraft((prev) => ({
                            ...prev,
                            [b._id]: { rating: Number(e.target.value), comment: prev[b._id]?.comment ?? '' },
                          }))
                        }
                        className="rounded-lg border border-emerald-950/10 bg-white px-2 py-1 text-xs font-bold"
                      >
                        {[5, 4, 3, 2, 1].map((r) => (
                          <option key={r} value={r}>{r} ★</option>
                        ))}
                      </select>
                      <input
                        placeholder="Comment (optional)"
                        value={ratingDraft[b._id]?.comment ?? ''}
                        onChange={(e) =>
                          setRatingDraft((prev) => ({
                            ...prev,
                            [b._id]: { rating: prev[b._id]?.rating ?? 5, comment: e.target.value },
                          }))
                        }
                        className="w-40 rounded-lg border border-emerald-950/10 bg-white px-2 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => submitRating(b._id)}
                        className="rounded-lg bg-emeraldBrand px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Submit
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* INVOICES */}
        {tab === 'invoices' && (() => {
          const invoiceList: any[] = invoicesQ.data?.invoices ?? [];
          const invoicedBookings = new Set<string>(
            invoiceList.map((inv: any) => String(typeof inv.bookingId === 'object' ? inv.bookingId?._id : inv.bookingId)),
          );
          const completedWithoutInvoice = completedBookings.filter((b) => !invoicedBookings.has(String(b._id)));
          return (
            <div className="space-y-6">
              <div className="card overflow-hidden">
                <div className="border-b border-emerald-950/[0.06] px-5 py-4">
                  <h2 className="font-display text-base font-extrabold text-ink">My invoices</h2>
                  <p className="mt-1 text-xs text-charcoal/55">
                    GST invoices for your paid pickups. View or download each invoice for your records.
                  </p>
                </div>
                {invoicesQ.isLoading && <div className="h-32 animate-pulse bg-emerald-950/[0.03]" />}
                {!invoicesQ.isLoading && invoiceList.length === 0 && (
                  <div className="p-6 text-center text-xs text-charcoal/55">
                    No invoices yet. Generate one from a completed pickup below.
                  </div>
                )}
                {invoiceList.length > 0 && (
                  <div className="divide-y divide-emerald-950/[0.05]">
                    {invoiceList.map((inv: any) => (
                      <div key={inv._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
                        <div>
                          <div className="font-mono text-xs font-extrabold text-charcoal/75">{inv.invoiceNumber}</div>
                          <div className="mt-0.5 text-[11px] text-charcoal/50">
                            {formatDateIST(inv.createdAt)}
                            {typeof inv.bookingId === 'object' && inv.bookingId?.bookingRef ? ` · Pickup ${inv.bookingId.bookingRef}` : ''}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-ink">{formatINR(inv.totalInr ?? inv.amountInr ?? 0)}</span>
                          <button type="button" onClick={() => openInvoice(inv._id)} className="btn-ghost !py-2 !text-xs">
                            View
                          </button>
                          <button type="button" onClick={() => downloadInvoice(inv._id, inv.invoiceNumber)} className="btn-primary !py-2 !text-xs">
                            <Download className="h-3.5 w-3.5" /> Download
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {completedWithoutInvoice.length > 0 && (
                <div className="card overflow-hidden">
                  <div className="border-b border-emerald-950/[0.06] px-5 py-4">
                    <h2 className="font-display text-base font-extrabold text-ink">Generate invoice</h2>
                    <p className="mt-1 text-xs text-charcoal/55">
                      Completed pickups that do not have an invoice yet. You can generate the invoice after the pickup payment is paid.
                    </p>
                  </div>
                  <div className="divide-y divide-emerald-950/[0.05]">
                    {completedWithoutInvoice.map((b) => (
                      <div key={b._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
                        <div>
                          <div className="font-mono text-xs font-extrabold text-charcoal/75">{b.bookingRef}</div>
                          <div className="mt-0.5 text-[11px] text-charcoal/50">{formatDateIST(b.createdAt)}</div>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => generateInvoice(b._id)}
                          className="btn-primary !py-2 !text-xs"
                        >
                          <FileText className="h-3.5 w-3.5" /> Generate invoice
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* WALLET */}
        {tab === 'wallet' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <MetricCard label="Withdrawable balance" value={formatINR(wallet?.withdrawableBalanceInr ?? 0)} hint="Earned from verified scrap payouts" />
              <MetricCard label="Promotional credits" value={formatINR(wallet?.promoCreditsInr ?? 0)} hint="Non-withdrawable platform credits" />
              <MetricCard label="Reward points" value={wallet?.rewardPoints ?? 0} hint="Eco points earned on pickups" />
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Withdraw earnings</h2>
              <p className="mt-1 text-xs text-charcoal/55">Minimum withdrawal ₹50. Money is credited to your account instantly using Razorpay Test Mode. No approval needed. A message appears in your Notifications after each withdrawal.</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={50}
                  value={withdrawAmt}
                  onChange={(e) => setWithdrawAmt(e.target.value)}
                  className="input !w-40 !py-2.5 text-sm font-bold"
                />
                <button type="button" disabled={busy} onClick={withdraw} className="btn-primary !py-2.5 !text-xs">
                  <CreditCard className="h-4 w-4" /> Withdraw now
                </button>
              </div>
            </div>

            <div className="card overflow-hidden">
              <div className="border-b border-emerald-950/[0.06] px-5 py-4">
                <h2 className="font-display text-base font-extrabold text-ink">Transaction history</h2>
              </div>
              {(walletQ.data?.transactions ?? []).length === 0 ? (
                <div className="p-6 text-center text-xs text-charcoal/55">No wallet transactions yet.</div>
              ) : (
                <div className="divide-y divide-emerald-950/[0.05]">
                  {(walletQ.data?.transactions ?? []).map((t) => (
                    <div key={t._id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                      <div>
                        <div className="font-bold text-ink">{t.description || t.type.replace(/_/g, ' ')}</div>
                        <div className="mt-0.5 text-[11px] text-charcoal/50">
                          {t.referenceId} · {formatDateIST(t.createdAt)}
                        </div>
                      </div>
                      <div className={`font-extrabold ${t.amountInr >= 0 ? 'text-emeraldBrand' : 'text-rose-600'}`}>
                        {t.amountInr >= 0 ? '+' : ''}
                        {formatINR(t.amountInr)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* REWARDS */}
        {tab === 'rewards' && (
          <div className="space-y-6">
            <div className="card bg-gradient-to-br from-forest via-emeraldBrand to-emerald-800 p-6 text-white">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-limeBrand">WRAPSCRAP eco rewards</div>
                  <div className="mt-1 text-3xl font-extrabold">{wallet?.rewardPoints ?? 0} points</div>
                  <p className="mt-1 text-xs text-emerald-50/80">
                    Earn 25 points on every completed pickup plus points on scrap payouts. 100 points = higher eco tier.
                  </p>
                </div>
                <Gift className="h-12 w-12 text-limeBrand" />
              </div>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-limeBrand"
                  style={{ width: `${Math.min(100, ((wallet?.rewardPoints ?? 0) % 100))}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[10px] font-bold text-emerald-50/70">
                <span>Current tier</span>
                <span>{Math.min(100, (wallet?.rewardPoints ?? 0) % 100)}/100 to next reward</span>
              </div>
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Eligible coupons</h2>
              <p className="mt-1 text-xs text-charcoal/55">Apply these at basket checkout. Coupons apply to pickup fees.</p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(couponsQ.data?.coupons ?? []).map((c) => (
                  <div key={c.code} className="flex items-start justify-between gap-3 rounded-2xl border border-dashed border-emeraldBrand/30 bg-emeraldBrand/5 p-4">
                    <div>
                      <div className="font-display text-base font-extrabold text-emeraldBrand">{c.code}</div>
                      <div className="mt-1 text-xs text-charcoal/65">{c.description}</div>
                      <div className="mt-1 text-[10px] font-bold uppercase tracking-wide text-charcoal/40">
                        Min pickup fee {formatINR(c.minFeeInr)}
                      </div>
                    </div>
                    <Link href="/basket" className="btn-ghost !px-3 !py-1.5 !text-[11px]">Use</Link>
                  </div>
                ))}
                {(couponsQ.data?.coupons ?? []).length === 0 && (
                  <div className="text-xs text-charcoal/55">No coupons available right now.</div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ADDRESSES */}
        {tab === 'addresses' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="card p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Saved addresses</h2>
              <p className="mt-1 text-xs text-charcoal/55">Reuse these during checkout for faster scheduling.</p>
              {(draft?.savedAddresses ?? []).length === 0 ? (
                <div className="mt-4 rounded-2xl bg-softBg p-5 text-center text-xs text-charcoal/55">
                  No saved addresses yet. Add one using the form.
                </div>
              ) : (
                <div className="mt-4 space-y-2">
                  {(draft?.savedAddresses ?? []).map((a) => (
                    <div key={a.id} className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-950/[0.06] p-4 text-xs">
                      <div>
                        <div className="font-extrabold text-ink">{a.label}</div>
                        <div className="mt-0.5 text-charcoal/65">{a.addressLine}</div>
                        <div className="mt-0.5 text-[11px] text-charcoal/45">Pincode {a.pincode}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAddress(a.id)}
                        className="rounded-xl p-2 text-charcoal/40 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Remove address"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <form onSubmit={addAddress} className="card h-fit space-y-3 p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Add new address</h2>
              <select
                value={addrForm.label}
                onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })}
                className="input !py-2.5 text-sm font-bold"
              >
                {['Home', 'Work', 'Other'].map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
              <textarea
                required
                rows={2}
                placeholder="House / flat, street, area, landmark"
                value={addrForm.addressLine}
                onChange={(e) => setAddrForm({ ...addrForm, addressLine: e.target.value })}
                className="input !text-sm"
              />
              <input
                required
                maxLength={6}
                placeholder="6-digit pincode"
                value={addrForm.pincode}
                onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value.replace(/\D/g, '') })}
                className="input !py-2.5 text-sm"
              />
              <select
                value={addrForm.cityCode}
                onChange={(e) => setAddrForm({ ...addrForm, cityCode: e.target.value })}
                className="input !py-2.5 text-sm font-bold"
              >
                {CITY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
              <button type="submit" className="btn-primary w-full !py-2.5 !text-xs">
                <MapPin className="h-4 w-4" /> Save address
              </button>
            </form>
          </div>
        )}

        {/* SUBSCRIPTIONS / RECURRING */}
        {tab === 'subscriptions' && (
          <div className="space-y-4">
            <div className="card p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Recurring pickup requests</h2>
              <p className="mt-1 text-xs text-charcoal/55">
                Recurring pickups you have scheduled. Choose &quot;Recurring Pickup&quot; at checkout to set up a new
                recurring collection.
              </p>
              {recurringBookings.length === 0 ? (
                <div className="mt-4 rounded-2xl bg-softBg p-6 text-center text-xs text-charcoal/60">
                  No recurring pickups yet.{' '}
                  <Link href="/categories" className="font-bold text-emeraldBrand hover:underline">Set one up →</Link>
                </div>
              ) : (
                <div className="mt-4 space-y-2">
                  {recurringBookings.map((b) => (
                    <Link
                      key={b._id}
                      href={`/track/${b._id}`}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-950/[0.06] p-4 text-xs transition hover:border-emeraldBrand/30"
                    >
                      <div>
                        <div className="font-extrabold text-ink">{b.bookingRef}</div>
                        <div className="mt-0.5 text-charcoal/55">{b.addressLine} ({b.pincode})</div>
                      </div>
                      <StatusBadge status={b.status} />
                    </Link>
                  ))}
                </div>
              )}
              <Link href="/categories" className="btn-primary mt-4 !py-2.5 !text-xs">
                <Repeat className="h-4 w-4" /> Schedule recurring pickup
              </Link>
            </div>
          </div>
        )}

        {/* NOTIFICATIONS */}
        {tab === 'notifications' && (
          <div className="card overflow-hidden">
            <div className="border-b border-emerald-950/[0.06] px-5 py-4">
              <h2 className="font-display text-base font-extrabold text-ink">Notifications</h2>
            </div>
            {notificationsQ.isLoading && <div className="p-6 text-xs text-charcoal/50">Loading…</div>}
            {!notificationsQ.isLoading && (notificationsQ.data?.notifications ?? []).length === 0 && (
              <div className="p-8 text-center text-xs text-charcoal/55">No notifications yet.</div>
            )}
            <div className="divide-y divide-emerald-950/[0.05]">
              {(notificationsQ.data?.notifications ?? []).map((n) => (
                <div key={n._id} className="flex items-start gap-3 px-5 py-4 text-xs">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emeraldBrand/10 text-emeraldBrand">
                    <Bell className="h-4 w-4" />
                  </span>
                  <div>
                    <div className="font-extrabold text-ink">{n.title}</div>
                    <div className="mt-0.5 text-charcoal/60">{n.body}</div>
                    <div className="mt-1 text-[10px] font-semibold text-charcoal/40">
                      {new Date(n.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SUPPORT */}
        {tab === 'support' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="card p-5 sm:p-6">
              <div className="flex items-center gap-2 text-base font-extrabold text-ink">
                <Bot className="h-5 w-5 text-emeraldBrand" /> WRAPSCRAP AI Assistant · Gemini
              </div>
              <p className="mt-1 text-xs text-charcoal/55">
                Ask about your pickup status, material rates or recycling guidelines. The assistant uses
                live platform data for your bookings and never invents a booking or price.
              </p>
              <form onSubmit={askAssistant} className="mt-4 flex gap-2">
                <input
                  required
                  value={aiQuery}
                  onChange={(e) => setAiQuery(e.target.value)}
                  placeholder="e.g., What is my latest pickup status?"
                  className="input !py-2.5 text-sm"
                />
                <button type="submit" disabled={aiBusy} className="btn-primary shrink-0 !px-4 !py-2.5 !text-xs">
                  {aiBusy ? '…' : 'Ask'}
                </button>
              </form>
              {aiReply && (
                <div className="mt-3 rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 p-4 text-xs leading-relaxed text-ink">
                  {aiReply}
                </div>
              )}
            </div>

            <form onSubmit={submitComplaint} className="card space-y-3 p-5 sm:p-6">
              <div className="flex items-center gap-2 text-base font-extrabold text-ink">
                <Headphones className="h-5 w-5 text-emeraldBrand" /> Raise a support complaint
              </div>
              <p className="text-xs text-charcoal/55">Our team responds during 7 AM – 9 PM IST.</p>
              <input
                value={complaint.bookingRef}
                onChange={(e) => setComplaint({ ...complaint, bookingRef: e.target.value })}
                placeholder="Booking reference (optional)"
                className="input !py-2.5 text-sm"
              />
              <input
                required
                value={complaint.subject}
                onChange={(e) => setComplaint({ ...complaint, subject: e.target.value })}
                placeholder="Subject"
                className="input !py-2.5 text-sm"
              />
              <textarea
                required
                rows={3}
                value={complaint.description}
                onChange={(e) => setComplaint({ ...complaint, description: e.target.value })}
                placeholder="Describe the issue"
                className="input !text-sm"
              />
              <button type="submit" className="btn-primary w-full !py-2.5 !text-xs">Submit complaint</button>
              {complaintMsg && <p className="text-xs font-bold text-emeraldBrand">{complaintMsg}</p>}
            </form>
          </div>
        )}

        {/* SETTINGS */}
        {tab === 'settings' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.4fr_1fr]">
            <form onSubmit={saveProfile} className="card space-y-3 p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Account settings</h2>
              <div>
                <label className="text-xs font-bold text-ink">Full name</label>
                <input
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  className="input mt-1 !py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink">Email</label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className="input mt-1 !py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-ink">Primary city</label>
                <select
                  value={profileForm.cityCode}
                  onChange={(e) => setProfileForm({ ...profileForm, cityCode: e.target.value })}
                  className="input mt-1 !py-2.5 text-sm font-bold"
                >
                  {CITY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>{c.name}, {c.state}</option>
                  ))}
                </select>
              </div>
              <button type="submit" disabled={busy} className="btn-primary !py-2.5 !text-xs">
                {busy ? 'Saving…' : 'Save changes'}
              </button>
            </form>

            <div className="card h-fit space-y-3 p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Account details</h2>
              <div className="space-y-1.5 text-xs text-charcoal/65">
                <div><strong className="text-ink">Phone:</strong> {user?.phone}</div>
                <div><strong className="text-ink">Role:</strong> {user?.role}</div>
                <div><strong className="text-ink">Status:</strong> {user?.status}</div>
                <div><strong className="text-ink">City:</strong> {user?.cityCode}</div>
              </div>
              <button type="button" onClick={logout} className="btn-ghost w-full !border-rose-200 !py-2.5 !text-xs !text-rose-700">
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
