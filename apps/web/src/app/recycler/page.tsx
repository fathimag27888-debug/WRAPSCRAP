'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Briefcase,
  CheckCircle2,
  Factory,
  Filter,
  Gavel,
  IndianRupee,
  Package,
  Search,
  Send,
  ShieldCheck,
  User,
  Warehouse,
} from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import { MetricCard, StatusBadge } from '@wrapscrap/ui';
import { apiFetch } from '../../lib/api';
import { CITY_OPTIONS } from '../../lib/catalog';
import { useAuth } from '../../components/Providers';

type RecyclerTab = 'marketplace' | 'offers' | 'orders' | 'profile';

export default function RecyclerPortalPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<RecyclerTab>('marketplace');
  const [onboard, setOnboard] = useState({
    businessName: '',
    contactPerson: '',
    address: '',
    cityCode: 'MYSURU',
    registrationNumber: '',
    preferredCategories: ['PAPER', 'PLASTIC', 'METALS'],
    monthlyCapacityKg: 1000,
  });
  const [purchaseWeight, setPurchaseWeight] = useState<Record<string, number>>({});
  const [offers, setOffers] = useState<Record<string, { weight: number; price: number }>>({});
  const [filterGroup, setFilterGroup] = useState('ALL');
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const profileQ = useQuery({
    queryKey: ['recycler-me'],
    queryFn: () => apiFetch<{ profile: any }>('/api/v1/recyclers/me'),
    enabled: Boolean(user),
  });

  const profile = profileQ.data?.profile;
  const approved = profile?.status === 'APPROVED';

  const inventoryQ = useQuery({
    queryKey: ['recycler-inventory'],
    queryFn: () => apiFetch<{ batches: any[] }>('/api/v1/inventory'),
    enabled: Boolean(user && approved),
  });

  const ordersQ = useQuery({
    queryKey: ['recycler-orders'],
    queryFn: () => apiFetch<{ orders: any[] }>('/api/v1/marketplace/purchase-orders'),
    enabled: Boolean(user && approved),
  });

  const offersQ = useQuery({
    queryKey: ['recycler-offers'],
    queryFn: () => apiFetch<{ offers: any[] }>('/api/v1/marketplace/offers'),
    enabled: Boolean(user && approved),
  });

  const batches: any[] = inventoryQ.data?.batches ?? [];
  const orders: any[] = ordersQ.data?.orders ?? [];

  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return batches.filter((b) => {
      if (filterGroup !== 'ALL' && b.categoryGroup !== filterGroup) return false;
      if (q) {
        const hay = `${b.materialName} ${b.batchNumber} ${b.grade} ${b.storageLocation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [batches, filterGroup, search]);

  const analytics = useMemo(() => {
    const totalWeight = orders.reduce((s, o) => s + Number(o.weightKg ?? 0), 0);
    const totalValue = orders.reduce((s, o) => s + Number(o.totalAmountInr ?? 0), 0);
    const byCategory: Record<string, number> = {};
    for (const o of orders) {
      const batch = batches.find((b) => b._id === o.batchId);
      const key = batch?.categoryGroup || 'OTHER';
      byCategory[key] = (byCategory[key] || 0) + Number(o.totalAmountInr ?? 0);
    }
    return { totalWeight, totalValue, byCategory };
  }, [orders, batches]);

  async function submitOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/v1/recyclers/onboard', { method: 'POST', body: JSON.stringify(onboard) });
      setMsg('Business onboarding submitted for admin approval.');
      queryClient.invalidateQueries({ queryKey: ['recycler-me'] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Onboarding failed');
    }
  }

  async function placeOrder(batchId: string, askingPrice: number, availableWeight: number) {
    const weight = purchaseWeight[batchId] ?? 0;
    if (weight <= 0) {
      setMsg('Enter weight to purchase.');
      return;
    }
    if (weight > availableWeight) {
      setMsg('Weight exceeds available batch weight.');
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const res = await apiFetch<{ purchaseOrder: any }>('/api/v1/marketplace/purchase-orders', {
        method: 'POST',
        body: JSON.stringify({ batchId, weightKg: weight }),
      });
      setMsg(
        `Purchase order ${res.purchaseOrder.poNumber} confirmed: ${weight} kg for ${formatINR(res.purchaseOrder.totalAmountInr)}.`,
      );
      setPurchaseWeight((prev) => ({ ...prev, [batchId]: 0 }));
      queryClient.invalidateQueries({ queryKey: ['recycler-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['recycler-orders'] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Purchase order failed');
    } finally {
      setBusy(false);
    }
  }

  async function submitOffer(batchId: string) {
    const draft = offers[batchId];
    if (!draft || !draft.weight || !draft.price) {
      setMsg('Enter both requested weight and offer price per kg.');
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await apiFetch('/api/v1/marketplace/offers', {
        method: 'POST',
        body: JSON.stringify({
          batchId,
          requestedWeightKg: Number(draft.weight),
          offeredPricePerKgInr: Number(draft.price),
          notes: 'Submitted via recycler marketplace',
        }),
      });
      setMsg('Offer submitted to the operations team.');
      setOffers((prev) => ({ ...prev, [batchId]: { weight: 0, price: 0 } }));
      queryClient.invalidateQueries({ queryKey: ['recycler-offers'] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not submit offer');
    } finally {
      setBusy(false);
    }
  }

  if (!user && !loading) {
    return (
      <div className="container-page py-16 text-center">
        <Factory className="mx-auto h-10 w-10 text-emeraldBrand" />
        <h1 className="font-display mt-3 text-2xl font-extrabold text-ink">Recycler B2B Marketplace</h1>
        <p className="mt-2 text-sm text-charcoal/60">
          Sign in with a Recycler account to browse traceable inventory batches and place purchase orders.
        </p>
        <Link href="/login" className="btn-primary mt-5">Sign In</Link>
      </div>
    );
  }

  if (!user || !['RECYCLER', 'ADMIN'].includes(user.role)) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Recycler B2B Marketplace</h1>
        <p className="mt-2 text-sm text-charcoal/60">This portal is for recycler businesses. Sign in with a Recycler account.</p>
        <Link href="/login" className="btn-primary mt-5">Sign In</Link>
      </div>
    );
  }

  if (!profileQ.isLoading && !profile) {
    return (
      <div className="container-page py-8">
        <div className="mx-auto max-w-lg">
          <div className="eyebrow">Recycler onboarding</div>
          <h1 className="font-display mt-1.5 text-3xl font-extrabold text-ink">Register your recycling business</h1>
          <p className="mt-1 text-sm text-charcoal/60">Business verification is required before purchasing inventory.</p>
          {msg && <div className="mt-3 rounded-2xl bg-emeraldBrand/5 px-4 py-3 text-xs font-bold text-emeraldBrand">{msg}</div>}
          <form onSubmit={submitOnboarding} className="card mt-5 space-y-3 p-5 sm:p-6">
            <input required placeholder="Business name" value={onboard.businessName} onChange={(e) => setOnboard({ ...onboard, businessName: e.target.value })} className="input !py-2.5 text-sm" />
            <input required placeholder="Contact person" value={onboard.contactPerson} onChange={(e) => setOnboard({ ...onboard, contactPerson: e.target.value })} className="input !py-2.5 text-sm" />
            <textarea required rows={2} placeholder="Business address" value={onboard.address} onChange={(e) => setOnboard({ ...onboard, address: e.target.value })} className="input !text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="GST / Trade registration no." value={onboard.registrationNumber} onChange={(e) => setOnboard({ ...onboard, registrationNumber: e.target.value })} className="input !py-2.5 text-sm" />
              <select value={onboard.cityCode} onChange={(e) => setOnboard({ ...onboard, cityCode: e.target.value })} className="input !py-2.5 text-sm font-bold">
                {CITY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-ink">Monthly processing capacity (kg)</label>
              <input
                type="number"
                min={100}
                value={onboard.monthlyCapacityKg}
                onChange={(e) => setOnboard({ ...onboard, monthlyCapacityKg: Number(e.target.value) })}
                className="input mt-1 !py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-ink">Preferred categories</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {['PAPER', 'PLASTIC', 'METALS', 'ELECTRONIC_WASTE', 'GLASS', 'OTHER'].map((cat) => {
                  const active = onboard.preferredCategories.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() =>
                        setOnboard({
                          ...onboard,
                          preferredCategories: active
                            ? onboard.preferredCategories.filter((c) => c !== cat)
                            : [...onboard.preferredCategories, cat],
                        })
                      }
                      className={`chip ${active ? 'chip-active' : ''}`}
                    >
                      {cat.replace('_', ' ')}
                    </button>
                  );
                })}
              </div>
            </div>
            <button className="btn-primary w-full !py-3 !text-sm">Submit for admin approval</button>
          </form>
        </div>
      </div>
    );
  }

  if (!profileQ.isLoading && profile && profile.status !== 'APPROVED') {
    return (
      <div className="container-page py-12">
        <div className="card mx-auto max-w-lg p-8 text-center">
          <Factory className="mx-auto h-10 w-10 text-emeraldBrand" />
          <h1 className="font-display mt-4 text-2xl font-extrabold text-ink">Verification {String(profile.status).toLowerCase()}</h1>
          <p className="mt-2 text-sm text-charcoal/60">
            Your recycler verification status is currently {profile.status}. An administrator must approve
            your account before purchasing is enabled.
          </p>
          <button type="button" onClick={() => profileQ.refetch()} className="btn-ghost mt-5 !py-2.5 !text-xs">Refresh status</button>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">Recycler B2B marketplace</div>
          <h1 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {profile?.businessName || 'Recycler Marketplace'}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-charcoal/60">
            <ShieldCheck className="h-3.5 w-3.5 text-emeraldBrand" /> Verified recycler
            <span>· {profile?.cityCode}</span>
            <span>· Reg {profile?.registrationNumber}</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/become-recycler" className="btn-ghost !py-2.5 !text-xs">Partner info</Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <MetricCard label="Available batches" value={batches.length} icon={<Warehouse className="h-5 w-5 text-emeraldBrand" />} />
        <MetricCard label="Purchase orders" value={orders.length} icon={<Package className="h-5 w-5 text-emeraldBrand" />} />
        <MetricCard label="Total purchased" value={`${analytics.totalWeight.toFixed(1)} kg`} icon={<Briefcase className="h-5 w-5 text-emeraldBrand" />} />
        <MetricCard label="Total spend" value={formatINR(analytics.totalValue)} icon={<IndianRupee className="h-5 w-5 text-emeraldBrand" />} />
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {[
          { id: 'marketplace' as const, label: 'Material marketplace', icon: Warehouse },
          { id: 'offers' as const, label: `My offers${(offersQ.data?.offers ?? []).length ? ` (${offersQ.data?.offers?.length})` : ''}`, icon: Gavel },
          { id: 'orders' as const, label: 'Purchase orders', icon: Package },
          { id: 'profile' as const, label: 'Business profile', icon: User },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-extrabold transition ${
              tab === t.id
                ? 'bg-emeraldBrand text-white shadow-soft'
                : 'border border-emerald-950/[0.08] bg-white text-charcoal/70'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="mt-4 rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 px-4 py-3 text-xs font-bold text-emeraldBrand">
          {msg}
        </div>
      )}

      {tab === 'marketplace' && (
        <div className="mt-5 space-y-4">
          <div className="card flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search material, batch number, grade…"
                className="input !py-2.5 !pl-10 text-sm"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Filter className="h-4 w-4 text-charcoal/40" />
              {['ALL', 'PAPER', 'PLASTIC', 'METALS', 'ELECTRONIC_WASTE', 'GLASS', 'OTHER'].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setFilterGroup(g)}
                  className={`chip ${filterGroup === g ? 'chip-active' : ''}`}
                >
                  {g === 'ALL' ? 'All' : g.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {inventoryQ.isLoading && <div className="h-40 animate-pulse rounded-3xl bg-emerald-950/[0.05]" />}
          {!inventoryQ.isLoading && filteredBatches.length === 0 && (
            <div className="card p-10 text-center text-sm text-charcoal/60">
              No available inventory batches match your filters. Verified pickups create batches automatically.
            </div>
          )}

          {filteredBatches.map((b) => (
            <div key={b._id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-ink">{b.batchNumber}</span>
                    <StatusBadge status={b.status} />
                    <span className="rounded-full bg-softBg px-2.5 py-0.5 text-[10px] font-extrabold text-charcoal/60">
                      Grade {String(b.grade).replace('_', ' ')}
                    </span>
                  </div>
                  <div className="mt-2 text-sm font-extrabold text-ink">{b.materialName}</div>
                  <div className="mt-0.5 text-xs text-charcoal/60">
                    {b.categoryGroup.replace('_', ' ')} · {b.availableWeightKg} kg available of {b.totalWeightKg} kg
                  </div>
                  <div className="mt-1 text-[11px] text-charcoal/45">
                    Source: {b.sourceBookingRef || '—'} · Hub: {b.storageLocation}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/40">Asking price</div>
                  <div className="text-lg font-extrabold text-emeraldBrand">{formatINR(b.askingPricePerKgInr)}/kg</div>
                  <div className="text-[10px] text-charcoal/45">Acquired at {formatINR(b.acquisitionPricePerKgInr)}/kg</div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-emerald-950/[0.06] pt-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-softBg p-3">
                  <div className="text-[11px] font-extrabold text-ink">Buy now</div>
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={b.availableWeightKg}
                      placeholder="Weight (kg)"
                      value={purchaseWeight[b._id] ?? ''}
                      onChange={(e) => setPurchaseWeight((prev) => ({ ...prev, [b._id]: Number(e.target.value) }))}
                      className="w-28 rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => placeOrder(b._id, b.askingPricePerKgInr, b.availableWeightKg)}
                      className="btn-primary !py-2 !text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Place purchase order
                    </button>
                  </div>
                  {purchaseWeight[b._id] > 0 && (
                    <div className="mt-1.5 text-[11px] font-bold text-charcoal/60">
                      Total: {formatINR((purchaseWeight[b._id] || 0) * b.askingPricePerKgInr)}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-dashed border-emeraldBrand/25 p-3">
                  <div className="text-[11px] font-extrabold text-ink">Submit a bid / quotation</div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      placeholder="Weight (kg)"
                      value={offers[b._id]?.weight ?? ''}
                      onChange={(e) =>
                        setOffers((prev) => ({
                          ...prev,
                          [b._id]: { weight: Number(e.target.value), price: prev[b._id]?.price ?? 0 },
                        }))
                      }
                      className="w-24 rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold"
                    />
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      placeholder="₹/kg offer"
                      value={offers[b._id]?.price ?? ''}
                      onChange={(e) =>
                        setOffers((prev) => ({
                          ...prev,
                          [b._id]: { weight: prev[b._id]?.weight ?? 0, price: Number(e.target.value) },
                        }))
                      }
                      className="w-24 rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => submitOffer(b._id)}
                      className="btn-ghost !py-2 !text-xs"
                    >
                      <Send className="h-3.5 w-3.5" /> Send offer
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'offers' && (
        <div className="mt-5 space-y-3">
          {(offersQ.data?.offers ?? []).length === 0 ? (
            <div className="card p-10 text-center text-sm text-charcoal/60">
              No offers submitted yet. Submit a bid from the material marketplace.
            </div>
          ) : (
            (offersQ.data?.offers ?? []).map((o) => (
              <div key={o._id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-ink">Offer for batch {String(o.batchId).slice(-8)}</span>
                    <StatusBadge status={o.status} />
                  </div>
                  <div className="mt-1 text-xs text-charcoal/60">
                    {o.requestedWeightKg} kg @ {formatINR(o.offeredPricePerKgInr)}/kg ={' '}
                    {formatINR(o.requestedWeightKg * o.offeredPricePerKgInr)}
                  </div>
                  {o.notes && <div className="mt-1 text-[11px] text-charcoal/45">{o.notes}</div>}
                </div>
                <span className="text-[11px] text-charcoal/40">
                  {new Date(o.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div className="mt-5 space-y-4">
          <div className="card p-5">
            <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
              <BarChart3 className="h-4 w-4 text-emeraldBrand" /> Business analytics
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-softBg p-3 text-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Total weight</div>
                <div className="mt-1 text-lg font-extrabold text-emeraldBrand">{analytics.totalWeight.toFixed(1)} kg</div>
              </div>
              <div className="rounded-2xl bg-softBg p-3 text-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Total spend</div>
                <div className="mt-1 text-lg font-extrabold text-emeraldBrand">{formatINR(analytics.totalValue)}</div>
              </div>
              <div className="rounded-2xl bg-softBg p-3 text-xs">
                <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Monthly capacity</div>
                <div className="mt-1 text-lg font-extrabold text-ink">{profile?.monthlyCapacityKg} kg</div>
              </div>
            </div>
            {Object.keys(analytics.byCategory).length > 0 && (
              <div className="mt-4 space-y-2">
                {Object.entries(analytics.byCategory).map(([cat, val]) => (
                  <div key={cat}>
                    <div className="flex justify-between text-[11px] font-bold text-charcoal/60">
                      <span>{cat.replace('_', ' ')}</span>
                      <span>{formatINR(val)}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-softBg">
                      <div
                        className="h-full rounded-full bg-emeraldBrand"
                        style={{ width: `${analytics.totalValue > 0 ? Math.min(100, (val / analytics.totalValue) * 100) : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {orders.length === 0 ? (
            <div className="card p-10 text-center text-sm text-charcoal/60">No purchase orders yet.</div>
          ) : (
            orders.map((o) => (
              <div key={o._id} className="card flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-ink">{o.poNumber}</span>
                    <StatusBadge status={o.status} />
                  </div>
                  <div className="mt-1 text-xs text-charcoal/60">
                    {o.weightKg} kg @ {formatINR(o.unitPriceInr)}/kg
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/40">Total</div>
                  <div className="text-base font-extrabold text-emeraldBrand">{formatINR(o.totalAmountInr)}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'profile' && (
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="card p-5 sm:p-6">
            <h2 className="font-display text-base font-extrabold text-ink">Business profile</h2>
            <div className="mt-4 space-y-2.5 text-xs text-charcoal/70">
              <div className="flex justify-between"><span className="text-charcoal/50">Business</span><span className="font-bold text-ink">{profile?.businessName}</span></div>
              <div className="flex justify-between"><span className="text-charcoal/50">Contact</span><span className="font-bold text-ink">{profile?.contactPerson}</span></div>
              <div className="flex justify-between"><span className="text-charcoal/50">Registration</span><span className="font-bold text-ink">{profile?.registrationNumber}</span></div>
              <div className="flex justify-between"><span className="text-charcoal/50">City</span><span className="font-bold text-ink">{profile?.cityCode}</span></div>
              <div className="flex justify-between"><span className="text-charcoal/50">Status</span><StatusBadge status={profile?.status || 'PENDING'} /></div>
              <div className="pt-1 text-charcoal/70"><span className="text-charcoal/50">Address: </span>{profile?.address}</div>
            </div>
          </div>
          <div className="card p-5 sm:p-6">
            <h2 className="font-display text-base font-extrabold text-ink">Preferred material categories</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {(profile?.preferredCategories ?? []).map((c: string) => (
                <span key={c} className="rounded-full bg-emeraldBrand/10 px-3 py-1.5 text-xs font-bold text-emeraldBrand">
                  {c.replace('_', ' ')}
                </span>
              ))}
            </div>
            <div className="mt-4 rounded-2xl bg-softBg p-4 text-xs text-charcoal/60">
              Monthly processing capacity: <strong className="text-ink">{profile?.monthlyCapacityKg} kg</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
