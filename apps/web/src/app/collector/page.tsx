'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Briefcase,
  Camera,
  CheckCircle2,
  Clock,
  IndianRupee,
  MapPin,
  Navigation,
  Power,
  Scale,
  ShieldCheck,
  Star,
  TrendingUp,
  Truck,
  User,
  X,
} from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import { MetricCard, StatusBadge } from '@wrapscrap/ui';
import { apiFetch } from '../../lib/api';
import { PICKUP_TYPE_LABELS } from '../../lib/catalog';
import { compressImageToDataUrl } from '../../lib/checkoutDraft';
import { useAuth } from '../../components/Providers';

type CollectorTab = 'dashboard' | 'jobs' | 'earnings' | 'profile';

const ACTIVE_JOB_STATUSES = [
  'SEARCHING_COLLECTOR',
  'ASSIGNED',
  'ACCEPTED',
  'EN_ROUTE',
  'ARRIVED',
  'INSPECTING',
  'AWAITING_APPROVAL',
];

export default function CollectorPortalPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<CollectorTab>('dashboard');
  const [onboard, setOnboard] = useState({
    name: '',
    serviceZone: 'VIJAYANAGAR',
    vehicleType: 'E_RICKSHAW',
    vehicleNumber: '',
    idDocType: 'AADHAAR',
    idDocLast4: '',
  });
  const [weights, setWeights] = useState<Record<string, Record<string, number>>>({});
  const [photos, setPhotos] = useState<Record<string, string[]>>({});
  const [photoBusy, setPhotoBusy] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const profileQ = useQuery({
    queryKey: ['collector-me'],
    queryFn: () => apiFetch<{ profile: any }>('/api/v1/collectors/me'),
    enabled: Boolean(user),
  });

  const profile = profileQ.data?.profile;
  const approved = profile?.status === 'APPROVED';

  const jobsQ = useQuery({
    queryKey: ['collector-bookings'],
    queryFn: () => apiFetch<{ bookings: any[] }>('/api/v1/bookings'),
    enabled: Boolean(user && approved),
    refetchInterval: 20_000,
  });

  const jobs: any[] = jobsQ.data?.bookings ?? [];
  const activeJobs = useMemo(() => jobs.filter((j) => ACTIVE_JOB_STATUSES.includes(j.status)), [jobs]);
  const completedJobs = useMemo(() => jobs.filter((j) => j.status === 'COMPLETED'), [jobs]);

  async function refreshProfile() {
    await queryClient.invalidateQueries({ queryKey: ['collector-me'] });
  }

  async function refreshJobs() {
    await queryClient.invalidateQueries({ queryKey: ['collector-bookings'] });
  }

  async function run(id: string, fn: () => Promise<unknown>, successMsg?: string) {
    setBusyId(id);
    setMsg(null);
    try {
      await fn();
      if (successMsg) setMsg(successMsg);
      await refreshJobs();
      await refreshProfile();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  async function submitOnboarding(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await apiFetch('/api/v1/collectors/onboard', {
        method: 'POST',
        body: JSON.stringify({ ...onboard, cityCode: 'MYSURU' }),
      });
      setMsg('Onboarding submitted for admin approval.');
      await refreshProfile();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Onboarding failed');
    }
  }

  async function toggleOnline() {
    await run('online', async () => {
      await apiFetch('/api/v1/collectors/location', {
        method: 'POST',
        body: JSON.stringify({ lat: 12.3173, lng: 76.6258, isOnline: !profile?.isOnline }),
      });
    });
  }

  async function handleVerificationPhoto(bookingId: string, files: FileList | null) {
    if (!files || files.length === 0) return;
    setPhotoBusy(bookingId);
    try {
      const existing = photos[bookingId] ?? [];
      const remaining = Math.max(0, 3 - existing.length);
      const urls: string[] = [];
      for (const f of Array.from(files).slice(0, remaining)) {
        urls.push(await compressImageToDataUrl(f, 720, 0.6));
      }
      setPhotos((prev) => ({ ...prev, [bookingId]: [...existing, ...urls] }));
    } finally {
      setPhotoBusy(null);
    }
  }

  if (!user && !loading) {
    return (
      <div className="container-page py-16 text-center">
        <Truck className="mx-auto h-10 w-10 text-emeraldBrand" />
        <h1 className="font-display mt-3 text-2xl font-extrabold text-ink">Collector Partner Portal</h1>
        <p className="mt-2 text-sm text-charcoal/60">
          Sign in with a Collector account to accept jobs, record verified weights and track earnings.
        </p>
        <Link href="/login" className="btn-primary mt-5">Sign In</Link>
      </div>
    );
  }

  if (!user || !['COLLECTOR', 'ADMIN'].includes(user.role)) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Collector Partner Portal</h1>
        <p className="mt-2 text-sm text-charcoal/60">
          This portal is for approved collection partners. Sign in with a Collector account.
        </p>
        <Link href="/login" className="btn-primary mt-5">Sign In</Link>
      </div>
    );
  }

  // Onboarding
  if (!profileQ.isLoading && !profile) {
    return (
      <div className="container-page py-8">
        <div className="mx-auto max-w-lg">
          <div className="eyebrow">Collector onboarding</div>
          <h1 className="font-display mt-1.5 text-3xl font-extrabold text-ink">Become a verified partner</h1>
          <p className="mt-1 text-sm text-charcoal/60">Complete KYC and vehicle details for admin approval.</p>
          {msg && <div className="mt-3 rounded-2xl bg-emeraldBrand/5 px-4 py-3 text-xs font-bold text-emeraldBrand">{msg}</div>}
          <form onSubmit={submitOnboarding} className="card mt-5 space-y-3 p-5 sm:p-6">
            <div>
              <label className="text-xs font-bold text-ink">Full name</label>
              <input required placeholder="Your name" value={onboard.name} onChange={(e) => setOnboard({ ...onboard, name: e.target.value })} className="input mt-1 !py-2.5 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-ink">Service zone</label>
                <input required value={onboard.serviceZone} onChange={(e) => setOnboard({ ...onboard, serviceZone: e.target.value })} className="input mt-1 !py-2.5 text-sm" />
              </div>
              <div>
                <label className="text-xs font-bold text-ink">Vehicle type</label>
                <select value={onboard.vehicleType} onChange={(e) => setOnboard({ ...onboard, vehicleType: e.target.value })} className="input mt-1 !py-2.5 text-sm font-bold">
                  {['E_RICKSHAW', 'CYCLE', 'AUTO', 'MINI_TRUCK', 'TRUCK'].map((v) => (
                    <option key={v} value={v}>{v.replace('_', ' ')}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-ink">Vehicle number</label>
              <input required placeholder="KA-09-EV-4021" value={onboard.vehicleNumber} onChange={(e) => setOnboard({ ...onboard, vehicleNumber: e.target.value })} className="input mt-1 !py-2.5 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-ink">ID document</label>
                <select value={onboard.idDocType} onChange={(e) => setOnboard({ ...onboard, idDocType: e.target.value })} className="input mt-1 !py-2.5 text-sm font-bold">
                  {['AADHAAR', 'DL', 'PAN'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-ink">ID last 4 digits</label>
                <input required maxLength={4} value={onboard.idDocLast4} onChange={(e) => setOnboard({ ...onboard, idDocLast4: e.target.value.replace(/\D/g, '') })} className="input mt-1 !py-2.5 text-sm" />
              </div>
            </div>
            <button className="btn-primary w-full !py-3 !text-sm">Submit for admin approval</button>
            <p className="text-[11px] text-charcoal/50">
              Only the last 4 digits of your ID are stored for verification review. Full ID images are not uploaded.
            </p>
          </form>
        </div>
      </div>
    );
  }

  if (!profileQ.isLoading && profile && profile.status !== 'APPROVED') {
    return (
      <div className="container-page py-12">
        <div className="card mx-auto max-w-lg p-8 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Clock className="h-7 w-7" />
          </span>
          <h1 className="font-display mt-4 text-2xl font-extrabold text-ink">Verification {String(profile.status).toLowerCase()}</h1>
          <p className="mt-2 text-sm text-charcoal/60">
            Your collector verification status is currently {profile.status}. An administrator must approve
            your account before jobs are enabled.
          </p>
          <button type="button" onClick={() => profileQ.refetch()} className="btn-ghost mt-5 !py-2.5 !text-xs">
            Refresh status
          </button>
        </div>
      </div>
    );
  }

  const avgPerJob =
    (profile?.totalJobsCompleted ?? 0) > 0
      ? (profile.totalEarningsInr ?? 0) / profile.totalJobsCompleted
      : 0;
  const completionRate = jobs.length > 0 ? Math.round((completedJobs.length / jobs.length) * 100) : 0;

  return (
    <div className="container-page py-6 sm:py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="eyebrow">Collector partner</div>
          <h1 className="font-display mt-1.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            {profile?.userId?.name || user.name || 'Collector Dashboard'}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-charcoal/60">
            <ShieldCheck className="h-3.5 w-3.5 text-emeraldBrand" /> Verified partner
            {profile?.vehicleNumber && <span>· {profile.vehicleType?.replace('_', ' ')} · {profile.vehicleNumber}</span>}
            {profile?.serviceZone && <span>· Zone {profile.serviceZone}</span>}
          </p>
        </div>
        <button
          type="button"
          onClick={toggleOnline}
          disabled={busyId === 'online'}
          className={`inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-extrabold shadow-soft transition active:scale-95 ${
            profile?.isOnline ? 'bg-emeraldBrand text-white' : 'bg-slate-200 text-slate-700'
          }`}
        >
          <Power className="h-4 w-4" />
          {profile?.isOnline ? 'Online — receiving jobs' : 'Offline'}
        </button>
      </div>

      {/* Tabs */}
      <div className="mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {[
          { id: 'dashboard' as const, label: 'Dashboard', icon: BarChart3 },
          { id: 'jobs' as const, label: `Jobs${activeJobs.length ? ` (${activeJobs.length})` : ''}`, icon: Briefcase },
          { id: 'earnings' as const, label: 'Earnings', icon: IndianRupee },
          { id: 'profile' as const, label: 'Profile', icon: User },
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

      {/* DASHBOARD */}
      {tab === 'dashboard' && (
        <div className="mt-5 space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard label="Today's open jobs" value={activeJobs.length} icon={<Briefcase className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Completed jobs" value={profile?.totalJobsCompleted ?? 0} icon={<CheckCircle2 className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Total earnings" value={formatINR(profile?.totalEarningsInr ?? 0)} icon={<IndianRupee className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Rating" value={`★ ${(profile?.ratingAvg ?? 5).toFixed(1)}`} icon={<Star className="h-5 w-5 text-emeraldBrand" />} />
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-ink">Active assignments</h2>
              <button type="button" onClick={() => jobsQ.refetch()} className="text-xs font-extrabold text-emeraldBrand hover:underline">
                Refresh
              </button>
            </div>
            {activeJobs.length === 0 ? (
              <div className="mt-3 rounded-2xl bg-softBg p-6 text-center text-xs text-charcoal/60">
                {profile?.isOnline
                  ? 'No active jobs right now. New nearby pickups will appear here automatically.'
                  : 'You are offline. Go online to start receiving pickup requests.'}
              </div>
            ) : (
              <div className="mt-3 space-y-2">
                {activeJobs.slice(0, 4).map((b) => (
                  <button
                    key={b._id}
                    type="button"
                    onClick={() => setTab('jobs')}
                    className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-950/[0.06] bg-white p-4 text-left transition hover:border-emeraldBrand/30"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-ink">{b.bookingRef}</span>
                        <StatusBadge status={b.status} />
                      </div>
                      <div className="mt-1 text-[11px] text-charcoal/55">{b.addressLine} ({b.pincode})</div>
                    </div>
                    <span className="text-sm font-extrabold text-emeraldBrand">Est. {formatINR(b.estimatedValueInr ?? 0)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* JOBS */}
      {tab === 'jobs' && (
        <div className="mt-5 space-y-4">
          {jobsQ.isLoading && <div className="h-40 animate-pulse rounded-3xl bg-emerald-950/[0.05]" />}
          {!jobsQ.isLoading && jobs.length === 0 && (
            <div className="card p-10 text-center text-sm text-charcoal/60">No job requests assigned yet.</div>
          )}
          {jobs.map((b) => (
            <div key={b._id} className="card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-ink">{b.bookingRef}</span>
                    <StatusBadge status={b.status} />
                    <span className="rounded-full bg-softBg px-2.5 py-0.5 text-[10px] font-extrabold text-charcoal/60">
                      {PICKUP_TYPE_LABELS[b.pickupType] || b.pickupType}
                    </span>
                  </div>
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-charcoal/70">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emeraldBrand" />
                    {b.addressLine} ({b.pincode})
                  </p>
                  {b.notes && (
                    <p className="mt-1 rounded-xl bg-softBg px-3 py-2 text-[11px] text-charcoal/60">Note: {b.notes}</p>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/40">Est. value</div>
                  <div className="text-base font-extrabold text-emeraldBrand">{formatINR(b.estimatedValueInr ?? 0)}</div>
                </div>
              </div>

              {/* Item summary */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(b.items ?? []).map((it: any, idx: number) => (
                  <span key={idx} className="rounded-full bg-softBg px-2.5 py-1 text-[10px] font-bold text-charcoal/65">
                    {it.materialName} × {it.estimatedQty} {String(it.unit).toLowerCase()}
                  </span>
                ))}
              </div>

              {/* Actions */}
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${b.lat},${b.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-ghost !py-2.5 !text-xs"
                >
                  <Navigation className="h-3.5 w-3.5" /> Navigate
                </a>

                {['SEARCHING_COLLECTOR', 'ASSIGNED'].includes(b.status) && (
                  <button
                    type="button"
                    disabled={busyId === b._id}
                    onClick={() =>
                      run(b._id, () => apiFetch(`/api/v1/bookings/${b._id}/accept`, { method: 'POST' }), 'Job accepted.')
                    }
                    className="btn-primary !py-2.5 !text-xs"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Accept job
                  </button>
                )}
                {b.status === 'ASSIGNED' && (
                  <button
                    type="button"
                    disabled={busyId === b._id}
                    onClick={() =>
                      run(b._id, () => apiFetch(`/api/v1/bookings/${b._id}/decline`, { method: 'POST' }), 'Job declined.')
                    }
                    className="btn-ghost !border-rose-200 !py-2.5 !text-xs !text-rose-700"
                  >
                    Decline
                  </button>
                )}
                {b.status === 'ACCEPTED' && (
                  <button
                    type="button"
                    disabled={busyId === b._id}
                    onClick={() =>
                      run(
                        b._id,
                        () =>
                          apiFetch(`/api/v1/bookings/${b._id}/status`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'EN_ROUTE' }),
                          }),
                        'Marked en route.',
                      )
                    }
                    className="btn-primary !py-2.5 !text-xs"
                  >
                    Start trip (En route)
                  </button>
                )}
                {b.status === 'EN_ROUTE' && (
                  <button
                    type="button"
                    disabled={busyId === b._id}
                    onClick={() =>
                      run(
                        b._id,
                        () =>
                          apiFetch(`/api/v1/bookings/${b._id}/status`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'ARRIVED' }),
                          }),
                        'Marked arrived.',
                      )
                    }
                    className="btn-primary !py-2.5 !text-xs"
                  >
                    Mark arrived
                  </button>
                )}
                {b.status === 'ARRIVED' && (
                  <button
                    type="button"
                    disabled={busyId === b._id}
                    onClick={() =>
                      run(
                        b._id,
                        () =>
                          apiFetch(`/api/v1/bookings/${b._id}/status`, {
                            method: 'POST',
                            body: JSON.stringify({ status: 'INSPECTING' }),
                          }),
                        'Material inspection started.',
                      )
                    }
                    className="btn-primary !py-2.5 !text-xs"
                  >
                    <Scale className="h-3.5 w-3.5" /> Start inspection & weighing
                  </button>
                )}
              </div>

              {/* Weighing */}
              {b.status === 'INSPECTING' && (
                <div className="mt-4 rounded-2xl border border-emerald-950/[0.08] bg-softBg p-4">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-ink">
                    <Scale className="h-4 w-4 text-emeraldBrand" /> Digital weighing records
                  </div>
                  <p className="mt-1 text-[11px] text-charcoal/55">
                    Enter verified actual quantities for each material. Final valuation is computed server-side.
                  </p>
                  <div className="mt-3 space-y-2">
                    {(b.items ?? []).map((item: any) => (
                      <div key={item.materialId} className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-ink">
                          {item.materialName}
                          <span className="ml-1 text-[11px] font-normal text-charcoal/50">
                            (Est. {item.estimatedQty} {String(item.unit).toLowerCase()})
                          </span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.1"
                            min={0}
                            defaultValue={item.estimatedQty}
                            onChange={(e) =>
                              setWeights((prev) => ({
                                ...prev,
                                [b._id]: { ...(prev[b._id] ?? {}), [item.materialId]: Number(e.target.value) },
                              }))
                            }
                            className="w-24 rounded-xl border border-emerald-950/10 bg-white px-2 py-1.5 text-right text-xs font-extrabold"
                            aria-label={`Actual quantity for ${item.materialName}`}
                          />
                          <span className="w-8 text-[10px] font-bold uppercase text-charcoal/45">{item.unit}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Verification photos */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {(photos[b._id] ?? []).map((p, i) => (
                      <div key={i} className="relative h-16 w-16 overflow-hidden rounded-xl border border-emerald-950/10">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p} alt={`Verification ${i + 1}`} className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) => ({
                              ...prev,
                              [b._id]: (prev[b._id] ?? []).filter((_, idx) => idx !== i),
                            }))
                          }
                          className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-black/60 text-white"
                          aria-label="Remove verification photo"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
                    {(photos[b._id] ?? []).length < 3 && (
                      <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-emeraldBrand/40 bg-white text-[9px] font-bold text-emeraldBrand">
                        <Camera className="mb-0.5 h-4 w-4" />
                        {photoBusy === b._id ? '…' : 'Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleVerificationPhoto(b._id, e.target.files)}
                        />
                      </label>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busyId === b._id}
                    onClick={() => {
                      const w = weights[b._id] ?? {};
                      run(
                        b._id,
                        () =>
                          apiFetch(`/api/v1/bookings/${b._id}/valuation`, {
                            method: 'POST',
                            body: JSON.stringify({
                              items: (b.items ?? []).map((i: any) => ({
                                materialId: i.materialId,
                                grade: i.grade || 'GRADE_A',
                                actualQty: w[i.materialId] ?? i.estimatedQty,
                              })),
                              verificationPhotos: photos[b._id] ?? [],
                              notes: 'Recorded via collector portal',
                            }),
                          }),
                        'Authoritative valuation submitted to customer for approval.',
                      );
                    }}
                    className="btn-primary mt-3 w-full !py-2.5 !text-xs"
                  >
                    Submit authoritative valuation
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* EARNINGS */}
      {tab === 'earnings' && (
        <div className="mt-5 space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MetricCard label="Total earnings" value={formatINR(profile?.totalEarningsInr ?? 0)} hint="Credited after completed pickups" />
            <MetricCard label="Completed jobs" value={profile?.totalJobsCompleted ?? 0} />
            <MetricCard label="Avg per job" value={formatINR(avgPerJob)} />
            <MetricCard label="Completion rate" value={`${completionRate}%`} />
          </div>
          <div className="card p-5">
            <div className="flex items-center gap-2 text-sm font-extrabold text-ink">
              <TrendingUp className="h-4 w-4 text-emeraldBrand" /> Performance analytics
            </div>
            <p className="mt-1 text-xs text-charcoal/55">
              Calculated from your assigned jobs on WRAPSCRAP. Collector earnings accrue on each completed pickup.
            </p>
            <div className="mt-4 space-y-3">
              {[
                { label: 'Completed', value: completedJobs.length, total: Math.max(1, jobs.length), color: 'bg-emeraldBrand' },
                { label: 'Active', value: activeJobs.length, total: Math.max(1, jobs.length), color: 'bg-amber-400' },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between text-[11px] font-bold text-charcoal/60">
                    <span>{row.label}</span>
                    <span>{row.value}</span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-softBg">
                    <div className={`h-full rounded-full ${row.color}`} style={{ width: `${Math.min(100, (row.value / row.total) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-5">
            <h2 className="font-display text-base font-extrabold text-ink">Recent completed pickups</h2>
            {completedJobs.length === 0 ? (
              <p className="mt-2 text-xs text-charcoal/55">No completed pickups yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {completedJobs.slice(0, 8).map((b) => (
                  <div key={b._id} className="flex items-center justify-between gap-2 rounded-2xl bg-softBg px-3 py-2.5 text-xs">
                    <div>
                      <div className="font-extrabold text-ink">{b.bookingRef}</div>
                      <div className="text-[11px] text-charcoal/50">{b.addressLine} ({b.pincode})</div>
                    </div>
                    <div className="text-right font-extrabold text-emeraldBrand">
                      {formatINR(Math.max(30, Math.round((b.actualValueInr ?? 0) * 0.12)))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PROFILE */}
      {tab === 'profile' && (
        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card p-5 sm:p-6">
            <h2 className="font-display text-base font-extrabold text-ink">Partner profile & KYC</h2>
            <div className="mt-4 space-y-2.5 text-xs text-charcoal/70">
              <div className="flex justify-between"><span className="text-charcoal/50">Status</span><StatusBadge status={profile?.status || 'PENDING'} /></div>
              <div className="flex justify-between"><span className="text-charcoal/50">City</span><span className="font-bold text-ink">{profile?.cityCode}</span></div>
              <div className="flex justify-between"><span className="text-charcoal/50">Service zone</span><span className="font-bold text-ink">{profile?.serviceZone}</span></div>
              <div className="flex justify-between"><span className="text-charcoal/50">Vehicle</span><span className="font-bold text-ink">{profile?.vehicleType?.replace('_', ' ')} · {profile?.vehicleNumber}</span></div>
              <div className="flex justify-between"><span className="text-charcoal/50">KYC</span><span className="font-bold text-ink">{profile?.idDocType} ·••••{profile?.idDocLast4}</span></div>
              <div className="flex justify-between"><span className="text-charcoal/50">Rating</span><span className="font-bold text-ink">★ {(profile?.ratingAvg ?? 5).toFixed(1)} ({profile?.ratingCount ?? 0} reviews)</span></div>
            </div>
          </div>
          <div className="card p-5 sm:p-6">
            <h2 className="font-display text-base font-extrabold text-ink">Availability</h2>
            <p className="mt-1 text-xs text-charcoal/55">
              Toggle your availability to receive nearby pickup requests. Location updates use your service zone centre
              unless live GPS is enabled.
            </p>
            <button
              type="button"
              onClick={toggleOnline}
              disabled={busyId === 'online'}
              className={`mt-4 inline-flex items-center gap-2 rounded-2xl px-5 py-3 text-xs font-extrabold ${
                profile?.isOnline ? 'bg-emeraldBrand text-white' : 'bg-slate-200 text-slate-700'
              }`}
            >
              <Power className="h-4 w-4" /> {profile?.isOnline ? 'Online — receiving jobs' : 'Offline — go online'}
            </button>
            {profile?.lastLocationAt && (
              <p className="mt-3 text-[11px] text-charcoal/50">
                Last location update: {new Date(profile.lastLocationAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
