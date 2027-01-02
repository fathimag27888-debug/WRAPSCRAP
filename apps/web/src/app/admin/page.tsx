'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Factory,
  IndianRupee,
  Mail,
  MessageSquare,
  Package,
  Percent,
  Plug,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Tag,
  Truck,
  Users,
} from 'lucide-react';
import { formatINR } from '@wrapscrap/config';
import { MetricCard, StatusBadge } from '@wrapscrap/ui';
import type { WasteMaterialDTO } from '@wrapscrap/shared-types';
import { apiFetch } from '../../lib/api';
import { CITY_OPTIONS, PICKUP_TYPE_LABELS } from '../../lib/catalog';
import { useAuth } from '../../components/Providers';
import { AdminIntegrationCenter } from '../../components/AdminIntegrationCenter';

type AdminTab =
  | 'overview'
  | 'pickups'
  | 'users'
  | 'collectors'
  | 'recyclers'
  | 'pricing'
  | 'finance'
  | 'offers'
  | 'integrations'
  | 'audit';

const TABS: Array<{ id: AdminTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'pickups', label: 'Pickup Orders' },
  { id: 'users', label: 'Customers & Users' },
  { id: 'collectors', label: 'Collectors' },
  { id: 'recyclers', label: 'Recyclers' },
  { id: 'pricing', label: 'Material Pricing' },
  { id: 'finance', label: 'Payments & Settlements' },
  { id: 'offers', label: 'Coupons & Offers' },
  { id: 'integrations', label: 'System Configuration' },
  { id: 'audit', label: 'Security & Audit' },
];

type IntegrationSettingsDTO = {
  brevoSmtpHost: string;
  brevoSmtpPort: number;
  brevoSmtpUser: string;
  brevoSmtpPassHint: string;
  brevoEmailApiKeyHint: string;
  brevoFromEmail: string;
  brevoFromName: string;
  brevoSmsApiKeyHint: string;
  smsSender: string;
  razorpayKeyId: string;
  razorpayKeySecretHint: string;
  razorpayWebhookSecretHint: string;
  geminiApiKeyHint: string;
  geminiModel: string;
  autoEmailInvoice: boolean;
  autoSmsReceipt: boolean;
  invoicePrefix: string;
  billingCompanyName: string;
  billingGstin: string;
  billingAddress: string;
  readiness: { email: boolean; sms: boolean; razorpay: boolean; gemini: boolean };
  updatedAt?: string;
};

function SettingsField({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-[11px] font-bold text-charcoal/70">{label}</span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-[10px] text-charcoal/45">{hint}</span>}
    </label>
  );
}

type SecretField =
  | 'brevoSmtpPass'
  | 'brevoEmailApiKey'
  | 'brevoSmsApiKey'
  | 'razorpayKeySecret'
  | 'razorpayWebhookSecret'
  | 'geminiApiKey';

const PAGE_SIZE = 10;

function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escape = (v: string | number) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function AdminDashboardPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [floatMsg, setFloatMsg] = useState<string | null>(null);
  const [pricingCity, setPricingCity] = useState('MYSURU');
  const [edits, setEdits] = useState<Record<string, { rate: number; fee: number }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [integrationForm, setIntegrationForm] = useState<Record<string, string>>({});
  const [secretDraft, setSecretDraft] = useState<Partial<Record<SecretField, string>>>({});
  const [integrationToggles, setIntegrationToggles] = useState({ autoEmailInvoice: true, autoSmsReceipt: true });
  const [integrationBusy, setIntegrationBusy] = useState<string | null>(null);
  const [testTarget, setTestTarget] = useState({ email: '', sms: '' });
  const [cashbackPercent, setCashbackPercent] = useState('25');

  const isAdmin = Boolean(user && user.role === 'ADMIN');

  const overviewQ = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiFetch<{ overview: any }>('/api/v1/admin/overview'),
    enabled: isAdmin,
  });

  const bookingsQ = useQuery({
    queryKey: ['admin-bookings'],
    queryFn: () => apiFetch<{ bookings: any[] }>('/api/v1/bookings'),
    enabled: isAdmin && (tab === 'overview' || tab === 'pickups' || tab === 'collectors'),
  });

  const usersQ = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiFetch<{ users: any[] }>('/api/v1/admin/users'),
    enabled: isAdmin && tab === 'users',
  });

  const collectorsQ = useQuery({
    queryKey: ['admin-collectors'],
    queryFn: () => apiFetch<{ collectors: any[] }>('/api/v1/admin/collectors'),
    enabled: isAdmin && tab === 'collectors',
  });

  const recyclersQ = useQuery({
    queryKey: ['admin-recyclers'],
    queryFn: () => apiFetch<{ recyclers: any[] }>('/api/v1/admin/recyclers'),
    enabled: isAdmin && tab === 'recyclers',
  });

  const inventoryQ = useQuery({
    queryKey: ['admin-inventory'],
    queryFn: () => apiFetch<{ batches: any[] }>('/api/v1/inventory'),
    enabled: isAdmin && tab === 'recyclers',
  });

  const offersQ = useQuery({
    queryKey: ['admin-marketplace-offers'],
    queryFn: () => apiFetch<{ offers: any[] }>('/api/v1/marketplace/offers'),
    enabled: isAdmin && tab === 'recyclers',
  });

  const purchaseOrdersQ = useQuery({
    queryKey: ['admin-purchase-orders'],
    queryFn: () => apiFetch<{ orders: any[] }>('/api/v1/marketplace/purchase-orders'),
    enabled: isAdmin && tab === 'recyclers',
  });

  const cashbackSettingsQ = useQuery({
    queryKey: ['admin-legacy-settings'],
    queryFn: () => apiFetch<{ pickupCashbackPercent?: number }>('/api/v1/admin/integrations/legacy'),
    enabled: isAdmin && tab === 'pickups',
  });

  const financeQ = useQuery({
    queryKey: ['admin-finance'],
    queryFn: () => apiFetch<{ payments: any[]; settlements: any[] }>('/api/v1/admin/finance'),
    enabled: isAdmin && tab === 'finance',
  });

  const auditQ = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () => apiFetch<{ logs: any[] }>('/api/v1/admin/audit-logs'),
    enabled: isAdmin && tab === 'audit',
  });

  const materialsQ = useQuery({
    queryKey: ['admin-materials', pricingCity],
    queryFn: () =>
      apiFetch<{ materials: WasteMaterialDTO[] }>(`/api/v1/waste/materials?cityCode=${pricingCity}`),
    enabled: isAdmin && tab === 'pricing',
  });

  const couponsQ = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: () => apiFetch<{ coupons: any[] }>('/api/v1/coupons'),
    enabled: isAdmin && tab === 'offers',
  });

  const integrationsQ = useQuery({
    queryKey: ['admin-integrations'],
    queryFn: () => apiFetch<IntegrationSettingsDTO>('/api/v1/admin/integrations'),
    enabled: isAdmin && tab === 'integrations',
  });

  const invoicesQ = useQuery({
    queryKey: ['admin-invoices'],
    queryFn: () => apiFetch<{ invoices: any[] }>('/api/v1/admin/invoices'),
    enabled: isAdmin && (tab === 'integrations' || tab === 'finance'),
  });

  useEffect(() => {
    const d = cashbackSettingsQ.data;
    if (d?.pickupCashbackPercent != null) setCashbackPercent(String(d.pickupCashbackPercent));
  }, [cashbackSettingsQ.data]);

  useEffect(() => {
    const d = integrationsQ.data;
    if (!d) return;
    setIntegrationForm({
      brevoSmtpHost: d.brevoSmtpHost ?? '',
      brevoSmtpPort: String(d.brevoSmtpPort ?? 587),
      brevoSmtpUser: d.brevoSmtpUser ?? '',
      brevoFromEmail: d.brevoFromEmail ?? '',
      brevoFromName: d.brevoFromName ?? '',
      smsSender: d.smsSender ?? '',
      razorpayKeyId: d.razorpayKeyId ?? '',
      geminiModel: d.geminiModel ?? '',
      invoicePrefix: d.invoicePrefix ?? 'INV',
      billingCompanyName: d.billingCompanyName ?? '',
      billingGstin: d.billingGstin ?? '',
      billingAddress: d.billingAddress ?? '',
    });
    setIntegrationToggles({
      autoEmailInvoice: d.autoEmailInvoice !== false,
      autoSmsReceipt: d.autoSmsReceipt !== false,
    });
  }, [integrationsQ.data]);

  const ov = overviewQ.data?.overview;
  const bookings: any[] = bookingsQ.data?.bookings ?? [];

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const b of bookings) counts[b.status] = (counts[b.status] || 0) + 1;
    return counts;
  }, [bookings]);

  function changeTab(next: AdminTab) {
    setTab(next);
    setSearch('');
    setStatusFilter('ALL');
    setPage(1);
    setFloatMsg(null);
  }

  async function refreshAll() {
    await queryClient.invalidateQueries();
  }

  async function act(path: string, method: string, body: unknown, successMsg: string, keys: string[]) {
    setFloatMsg(null);
    try {
      await apiFetch(path, { method, body: body ? JSON.stringify(body) : undefined });
      setFloatMsg(successMsg);
      for (const k of keys) queryClient.invalidateQueries({ queryKey: [k] });
    } catch (e) {
      setFloatMsg(e instanceof Error ? e.message : 'Action failed');
    }
  }

  async function saveCashback() {
    const value = Number(cashbackPercent);
    if (!Number.isFinite(value) || value < 2 || value > 30) {
      setFloatMsg('Pickup cashback must be between 2 and 30 percent.');
      return;
    }
    await act(
      '/api/v1/admin/integrations',
      'PATCH',
      { pickupCashbackPercent: value },
      `Pickup cashback set to ${value}%.`,
      ['admin-legacy-settings', 'admin-bookings'],
    );
  }

  async function savePricing(m: WasteMaterialDTO) {
    const edit = edits[m.id];
    if (!edit) return;
    setSavingId(m.id);
    setFloatMsg(null);
    try {
      await apiFetch(`/api/v1/pricing/materials/${m.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          cityCode: pricingCity,
          ratePerUnitInr: edit.rate,
          disposalFeePerUnitInr: edit.fee,
        }),
      });
      setFloatMsg(`Updated pricing for ${m.name} in ${pricingCity}.`);
      setEdits((prev) => {
        const copy = { ...prev };
        delete copy[m.id];
        return copy;
      });
      queryClient.invalidateQueries({ queryKey: ['admin-materials', pricingCity] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
    } catch (e) {
      setFloatMsg(e instanceof Error ? e.message : 'Could not update pricing');
    } finally {
      setSavingId(null);
    }
  }

  async function saveIntegrations() {
    setIntegrationBusy('save');
    setFloatMsg(null);
    try {
      const secrets = Object.fromEntries(
        Object.entries(secretDraft).filter(([, value]) => Boolean(value && value.trim())),
      );
      await apiFetch('/api/v1/admin/integrations', {
        method: 'PATCH',
        body: JSON.stringify({ ...integrationForm, ...integrationToggles, ...secrets }),
      });
      setSecretDraft({});
      setFloatMsg('Integration settings saved. New keys are used immediately.');
      queryClient.invalidateQueries({ queryKey: ['admin-integrations'] });
      queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
    } catch (e) {
      setFloatMsg(e instanceof Error ? e.message : 'Could not save integration settings');
    } finally {
      setIntegrationBusy(null);
    }
  }

  async function runIntegrationTest(kind: 'email' | 'sms' | 'gemini' | 'razorpay') {
    setIntegrationBusy(kind);
    setFloatMsg(null);
    try {
      const res = await apiFetch<{ ok: boolean; message: string }>(`/api/v1/admin/integrations/test/${kind}`, {
        method: 'POST',
        body: JSON.stringify(kind === 'email' || kind === 'sms' ? { to: testTarget[kind] } : {}),
      });
      setFloatMsg(res.message);
      queryClient.invalidateQueries({ queryKey: ['admin-integrations'] });
    } catch (e) {
      setFloatMsg(e instanceof Error ? e.message : 'Test failed');
    } finally {
      setIntegrationBusy(null);
    }
  }

  async function resendInvoice(id: string) {
    setIntegrationBusy(`resend-${id}`);
    setFloatMsg(null);
    try {
      const res = await apiFetch<{ emailStatus: string; smsStatus: string; errors: string[] }>(
        `/api/v1/admin/invoices/${id}/resend`,
        { method: 'POST' },
      );
      setFloatMsg(
        res.errors.length > 0
          ? `Resend finished with problems: ${res.errors.join(' | ')}`
          : `Invoice sent again. Email: ${res.emailStatus}, SMS: ${res.smsStatus}.`,
      );
      queryClient.invalidateQueries({ queryKey: ['admin-invoices'] });
    } catch (e) {
      setFloatMsg(e instanceof Error ? e.message : 'Could not resend invoice');
    } finally {
      setIntegrationBusy(null);
    }
  }

  async function openInvoice(id: string) {
    try {
      const invoice = await apiFetch<{ html: string }>(`/api/v1/admin/invoices/${id}`);
      const url = URL.createObjectURL(new Blob([invoice.html], { type: 'text/html' }));
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setFloatMsg(e instanceof Error ? e.message : 'Could not open invoice');
    }
  }

  async function downloadInvoice(id: string, invoiceNumber: string) {
    try {
      const invoice = await apiFetch<{ html: string }>(`/api/v1/admin/invoices/${id}`);
      const url = URL.createObjectURL(new Blob([invoice.html], { type: 'text/html' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoiceNumber || 'invoice'}.html`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setFloatMsg(e instanceof Error ? e.message : 'Could not download invoice');
    }
  }

  async function generateInvoice(bookingId: string) {
    setIntegrationBusy(`generate-${bookingId}`);
    setFloatMsg(null);
    try {
      const res = await apiFetch<{ invoice: any; created: boolean }>('/api/v1/admin/invoices/generate', {
        method: 'POST',
        body: JSON.stringify({ bookingId }),
      });
      setFloatMsg(
        res.created
          ? `Invoice ${res.invoice.invoiceNumber} generated.`
          : `Invoice ${res.invoice.invoiceNumber} already exists.`,
      );
      queryClient.invalidateQueries({ queryKey: ['admin-invoices'] });
    } catch (e) {
      setFloatMsg(e instanceof Error ? e.message : 'Could not generate invoice');
    } finally {
      setIntegrationBusy(null);
    }
  }

  async function sendInvoiceEmail(id: string, defaultEmail: string) {
    const typed = window.prompt('Send this invoice through Brevo email to:', defaultEmail || '');
    if (typed === null) return;
    const to = typed.trim();
    if (!to) {
      setFloatMsg('Enter an email address.');
      return;
    }
    setIntegrationBusy(`send-${id}`);
    setFloatMsg(null);
    try {
      const res = await apiFetch<{ sentTo: string; via: string }>(`/api/v1/admin/invoices/${id}/send`, {
        method: 'POST',
        body: JSON.stringify({ to }),
      });
      setFloatMsg(`Invoice emailed to ${res.sentTo} via Brevo ${res.via === 'smtp' ? 'SMTP' : 'email API'}.`);
      queryClient.invalidateQueries({ queryKey: ['admin-invoices'] });
    } catch (e) {
      setFloatMsg(e instanceof Error ? e.message : 'Could not send invoice email');
    } finally {
      setIntegrationBusy(null);
    }
  }

  function paginate<T>(list: T[]) {
    const total = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    const safePage = Math.min(page, total);
    return {
      items: list.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
      totalPages: total,
      safePage,
    };
  }

  function Pager({ totalPages, safePage }: { totalPages: number; safePage: number }) {
    if (totalPages <= 1) return null;
    return (
      <div className="flex items-center justify-between border-t border-emerald-950/[0.06] px-4 py-3 text-xs">
        <span className="font-semibold text-charcoal/50">
          Page {safePage} of {totalPages}
        </span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setPage(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            className="rounded-lg border border-emerald-950/10 p-1.5 disabled:opacity-40"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setPage(Math.min(totalPages, safePage + 1))}
            disabled={safePage >= totalPages}
            className="rounded-lg border border-emerald-950/10 p-1.5 disabled:opacity-40"
            aria-label="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  if (!user && !loading) {
    return (
      <div className="container-page py-16 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-emeraldBrand" />
        <h1 className="font-display mt-3 text-2xl font-extrabold text-ink">Administrator Dashboard</h1>
        <p className="mt-2 text-sm text-charcoal/60">Sign in with an allowlisted Administrator account.</p>
        <Link href="/login" className="btn-primary mt-5">Sign In</Link>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container-page py-16 text-center">
        <h1 className="font-display text-2xl font-extrabold text-ink">Administrator Dashboard</h1>
        <p className="mt-2 text-sm text-charcoal/60">Sign in with an Administrator account to manage operations.</p>
        <Link href="/login" className="btn-primary mt-5">Sign In</Link>
      </div>
    );
  }

  // Filtered + paginated views
  const q = search.trim().toLowerCase();

  const filteredBookings = bookings.filter((b) => {
    if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
    if (q) {
      const hay = `${b.bookingRef} ${b.addressLine} ${b.pincode} ${b.cityCode} ${b.status}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const bookingsPage = paginate(filteredBookings);

  const invoiceList: any[] = invoicesQ.data?.invoices ?? [];
  const invoiceByPaymentId = new Map<string, any>(
    invoiceList.map((inv: any) => [String(inv.paymentId), inv]),
  );

  const usersList = (usersQ.data?.users ?? []).filter((u) => {
    if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
    if (q) {
      const hay = `${u.name || ''} ${u.phone} ${u.email || ''} ${u.role} ${u.cityCode}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const usersPage = paginate(usersList);

  const collectorsList = (collectorsQ.data?.collectors ?? []).filter((c) => {
    if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
    if (q) {
      const hay = `${c.userId?.name || ''} ${c.userId?.phone || ''} ${c.vehicleNumber || ''} ${c.serviceZone || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const recyclersList = (recyclersQ.data?.recyclers ?? []).filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (q) {
      const hay = `${r.businessName} ${r.contactPerson} ${r.registrationNumber} ${r.cityCode}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const pickupSuccessRate =
    ov && ov.totalBookings > 0 ? Math.round((ov.completedCount / ov.totalBookings) * 100) : 0;

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="eyebrow">Admin control center</div>
          <h1 className="font-display mt-1.5 text-3xl font-extrabold tracking-tight text-ink">Platform operations</h1>
          <p className="mt-1 text-sm text-charcoal/60">
            Centralized command center for pickups, partners, pricing, payments and audit trails.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={refreshAll} className="btn-ghost !py-2.5 !text-xs">
            Refresh data
          </button>
          <Link href="/" className="btn-primary !py-2.5 !text-xs">View marketplace</Link>
        </div>
      </div>

      <div className="mt-5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => changeTab(t.id)}
            className={`shrink-0 rounded-2xl px-3.5 py-2.5 text-xs font-extrabold transition ${
              tab === t.id
                ? 'bg-emeraldBrand text-white shadow-soft'
                : 'border border-emerald-950/[0.08] bg-white text-charcoal/70 hover:border-emeraldBrand/30'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {floatMsg && (
        <div className="mt-4 rounded-2xl border border-emeraldBrand/15 bg-emeraldBrand/5 px-4 py-3 text-xs font-bold text-emeraldBrand">
          {floatMsg}
        </div>
      )}

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <MetricCard label="Total orders" value={ov?.totalBookings ?? 0} icon={<Package className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Completed pickups" value={ov?.completedCount ?? 0} icon={<CheckCircle2 className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Active pickups" value={ov?.activePickups ?? 0} icon={<Truck className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Active customers" value={ov?.customers ?? 0} icon={<Users className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Available collectors" value={ov?.activeCollectors ?? 0} icon={<Truck className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Verified recyclers" value={ov?.verifiedRecyclers ?? 0} icon={<Factory className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Scrap volume" value={formatINR(ov?.totalScrapVolumeInr ?? 0)} icon={<IndianRupee className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="B2B volume" value={formatINR(ov?.b2bVolumeInr ?? 0)} icon={<BarChart3 className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="CO₂ saved" value={`${ov?.totalCo2SavedKg ?? 0} kg`} icon={<ShieldCheck className="h-5 w-5 text-emeraldBrand" />} />
            <MetricCard label="Pickup success rate" value={`${pickupSuccessRate}%`} icon={<Percent className="h-5 w-5 text-emeraldBrand" />} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="card p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Pickup orders by status</h2>
              <p className="mt-1 text-xs text-charcoal/55">Live distribution across the fulfillment lifecycle.</p>
              {Object.keys(statusCounts).length === 0 ? (
                <div className="mt-4 text-xs text-charcoal/50">
                  {bookingsQ.isLoading ? 'Loading order data…' : 'No pickup orders yet.'}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {Object.entries(statusCounts)
                    .sort((a, b) => b[1] - a[1])
                    .map(([status, count]) => (
                      <div key={status}>
                        <div className="flex justify-between text-[11px] font-bold text-charcoal/65">
                          <span>{status.replace(/_/g, ' ')}</span>
                          <span>{count}</span>
                        </div>
                        <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-softBg">
                          <div
                            className="h-full rounded-full bg-emeraldBrand"
                            style={{ width: `${bookings.length ? Math.min(100, (count / bookings.length) * 100) : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="card p-5 sm:p-6">
              <h2 className="font-display text-base font-extrabold text-ink">Financial snapshot</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-softBg p-4">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Platform scrap volume</div>
                  <div className="mt-1 text-xl font-extrabold text-emeraldBrand">{formatINR(ov?.totalScrapVolumeInr ?? 0)}</div>
                </div>
                <div className="rounded-2xl bg-softBg p-4">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">B2B recycler volume</div>
                  <div className="mt-1 text-xl font-extrabold text-emeraldBrand">{formatINR(ov?.b2bVolumeInr ?? 0)}</div>
                </div>
                <div className="rounded-2xl bg-softBg p-4">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">Pending settlements</div>
                  <div className="mt-1 text-xl font-extrabold text-amber-700">{ov?.pendingSettlements ?? 0}</div>
                </div>
                <div className="rounded-2xl bg-softBg p-4">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">CO₂ diverted</div>
                  <div className="mt-1 text-xl font-extrabold text-emeraldBrand">{ov?.totalCo2SavedKg ?? 0} kg</div>
                </div>
              </div>
              <button type="button" onClick={() => changeTab('pickups')} className="btn-ghost mt-4 !py-2.5 !text-xs">
                Open pickup orders →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PICKUPS */}
      {tab === 'pickups' && (
        <div className="mt-6 space-y-4">
          <div className="card flex flex-wrap items-end justify-between gap-3 p-4">
            <div>
              <h2 className="font-display text-base font-extrabold text-ink">Pickup cashback</h2>
              <p className="mt-0.5 text-xs text-charcoal/55">
                Cashback added to the customer wallet after pickup completion. Allowed range: 2–30%.
              </p>
            </div>
            <div className="flex items-end gap-2">
              <label className="block">
                <span className="text-[11px] font-bold text-charcoal/70">Cashback %</span>
                <input
                  type="number"
                  min={2}
                  max={30}
                  step={1}
                  value={cashbackPercent}
                  onChange={(e) => setCashbackPercent(e.target.value)}
                  className="input mt-1 !w-28 !py-2 text-sm"
                />
              </label>
              <button type="button" onClick={saveCashback} className="btn-primary !py-2.5 !text-xs">
                Save cashback
              </button>
            </div>
          </div>
          <div className="card flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search booking ref, address, pincode, city…"
                className="input !py-2.5 !pl-10 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-bold outline-none"
            >
              <option value="ALL">All statuses</option>
              {['PENDING', 'SEARCHING_COLLECTOR', 'ASSIGNED', 'ACCEPTED', 'EN_ROUTE', 'ARRIVED', 'INSPECTING', 'AWAITING_APPROVAL', 'COMPLETED', 'CANCELLED', 'DISPUTED', 'FAILED'].map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `wrapscrap-pickups-${Date.now()}.csv`,
                  ['Booking Ref', 'Status', 'Pickup Type', 'City', 'Pincode', 'Address', 'Est. Value (INR)', 'Actual Value (INR)', 'Collection Fee (INR)', 'CO2 (kg)', 'Created'],
                  filteredBookings.map((b) => [
                    b.bookingRef,
                    b.status,
                    b.pickupType,
                    b.cityCode,
                    b.pincode,
                    b.addressLine,
                    b.estimatedValueInr ?? 0,
                    b.actualValueInr ?? '',
                    b.collectionFeeInr ?? 0,
                    b.co2SavedKg ?? 0,
                    new Date(b.createdAt).toISOString(),
                  ]),
                )
              }
              className="btn-ghost !py-2.5 !text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Customer / Address</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Est. Value</th>
                    <th className="px-4 py-3">Fee</th>
                    <th className="px-4 py-3">CO₂</th>
                    <th className="px-4 py-3">Collector actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {bookingsPage.items.map((b) => (
                    <tr key={b._id}>
                      <td className="px-4 py-3">
                        <div className="font-mono font-extrabold text-ink">{b.bookingRef}</div>
                        <div className="mt-0.5 text-[10px] text-charcoal/45">
                          {new Date(b.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                        </div>
                      </td>
                      <td className="px-4 py-3 max-w-[240px]">
                        <div className="truncate text-charcoal/75">{b.addressLine}</div>
                        <div className="mt-0.5 text-[10px] text-charcoal/45">{b.pincode} · {b.cityCode}</div>
                      </td>
                      <td className="px-4 py-3">{PICKUP_TYPE_LABELS[b.pickupType] || b.pickupType}</td>
                      <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                      <td className="px-4 py-3 font-bold text-emeraldBrand">{formatINR(b.actualValueInr ?? b.estimatedValueInr ?? 0)}</td>
                      <td className="px-4 py-3">{formatINR(b.collectionFeeInr ?? 0)}</td>
                      <td className="px-4 py-3">{b.co2SavedKg ?? 0} kg</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {['SEARCHING_COLLECTOR', 'ASSIGNED'].includes(b.status) && (
                            <button
                              type="button"
                              onClick={() => act(`/api/v1/bookings/${b._id}/accept`, 'POST', undefined, 'Job accepted.', ['admin-bookings'])}
                              className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                            >
                              Accept
                            </button>
                          )}
                          {!['COMPLETED', 'CANCELLED', 'FAILED'].includes(b.status) && (
                            <button
                              type="button"
                              onClick={() => act(`/api/v1/bookings/${b._id}/admin-complete`, 'POST', undefined, 'Pickup completed, payout and cashback credited.', ['admin-bookings', 'admin-overview'])}
                              className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                            >
                              Complete pickup
                            </button>
                          )}
                          {b.status === 'COMPLETED' && (
                            <span className="text-[10px] font-bold text-charcoal/50">
                              Cashback {formatINR(b.cashbackInr ?? 0)}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!bookingsQ.isLoading && bookingsPage.items.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-charcoal/50">No pickup orders match.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pager totalPages={bookingsPage.totalPages} safePage={bookingsPage.safePage} />
          </div>
        </div>
      )}

      {/* USERS */}
      {tab === 'users' && (
        <div className="mt-6 space-y-4">
          <div className="card flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search name, phone, email, role…"
                className="input !py-2.5 !pl-10 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-bold outline-none"
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `wrapscrap-users-${Date.now()}.csv`,
                  ['Name', 'Phone', 'Email', 'Role', 'City', 'Status'],
                  usersList.map((u) => [u.name || '', u.phone, u.email || '', u.role, u.cityCode, u.status]),
                )
              }
              className="btn-ghost !py-2.5 !text-xs"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">City</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {usersPage.items.map((u) => (
                    <tr key={u._id}>
                      <td className="px-4 py-3 font-bold text-ink">{u.name || '—'}</td>
                      <td className="px-4 py-3">{u.phone}</td>
                      <td className="px-4 py-3">{u.email || '—'}</td>
                      <td className="px-4 py-3">{u.role}</td>
                      <td className="px-4 py-3">{u.cityCode}</td>
                      <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                      <td className="px-4 py-3">
                        {u.status === 'ACTIVE' ? (
                          <button
                            type="button"
                            onClick={() => act(`/api/v1/admin/users/${u._id}/status`, 'PATCH', { status: 'SUSPENDED' }, 'User suspended.', ['admin-users'])}
                            className="rounded-lg border border-rose-200 px-2 py-1 text-rose-700 hover:bg-rose-50"
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => act(`/api/v1/admin/users/${u._id}/status`, 'PATCH', { status: 'ACTIVE' }, 'User activated.', ['admin-users'])}
                            className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                          >
                            Activate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!usersQ.isLoading && usersPage.items.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-charcoal/50">No users match.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <Pager totalPages={usersPage.totalPages} safePage={usersPage.safePage} />
          </div>
        </div>
      )}

      {/* COLLECTORS */}
      {tab === 'collectors' && (
        <div className="mt-6 space-y-4">
          <div className="card overflow-hidden">
            <div className="border-b border-emerald-950/[0.06] px-5 py-4">
              <h2 className="font-display text-base font-extrabold text-ink">Collector workspace</h2>
              <p className="mt-0.5 text-xs text-charcoal/55">
                Accept and complete pickup jobs directly from the admin portal. Completion auto-approves the pickup and credits the customer wallet.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Booking</th>
                    <th className="px-4 py-3">Address</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Est. Value</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {bookings
                    .filter((b) => !['COMPLETED', 'CANCELLED', 'FAILED'].includes(b.status))
                    .slice(0, 10)
                    .map((b) => (
                      <tr key={b._id}>
                        <td className="px-4 py-3 font-mono font-extrabold text-ink">{b.bookingRef}</td>
                        <td className="px-4 py-3 text-charcoal/75">{b.addressLine}, {b.pincode}</td>
                        <td className="px-4 py-3"><StatusBadge status={b.status} /></td>
                        <td className="px-4 py-3 font-bold text-emeraldBrand">{formatINR(b.estimatedValueInr ?? 0)}</td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1.5">
                            {['SEARCHING_COLLECTOR', 'ASSIGNED'].includes(b.status) && (
                              <button
                                type="button"
                                onClick={() => act(`/api/v1/bookings/${b._id}/accept`, 'POST', undefined, 'Job accepted.', ['admin-bookings'])}
                                className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                              >
                                Accept
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => act(`/api/v1/bookings/${b._id}/admin-complete`, 'POST', undefined, 'Pickup completed, payout and cashback credited.', ['admin-bookings', 'admin-overview'])}
                              className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                            >
                              Complete pickup
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  {!bookingsQ.isLoading && bookings.filter((b) => !['COMPLETED', 'CANCELLED', 'FAILED'].includes(b.status)).length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-charcoal/50">No active pickup jobs.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search collector, vehicle, zone…"
                className="input !py-2.5 !pl-10 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-bold outline-none"
            >
              <option value="ALL">All statuses</option>
              {['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Collector</th>
                    <th className="px-4 py-3">Vehicle</th>
                    <th className="px-4 py-3">Zone</th>
                    <th className="px-4 py-3">Online</th>
                    <th className="px-4 py-3">Jobs</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {collectorsList.map((c) => (
                    <tr key={c._id}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-ink">{c.userId?.name || '—'}</div>
                        <div className="text-[10px] text-charcoal/45">{c.userId?.phone}</div>
                      </td>
                      <td className="px-4 py-3">{String(c.vehicleType || '').replace('_', ' ')}<br /><span className="text-[10px] text-charcoal/45">{c.vehicleNumber}</span></td>
                      <td className="px-4 py-3">{c.serviceZone}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${c.isOnline ? 'bg-emeraldBrand/10 text-emeraldBrand' : 'bg-slate-100 text-slate-500'}`}>
                          {c.isOnline ? 'Online' : 'Offline'}
                        </span>
                      </td>
                      <td className="px-4 py-3">{c.totalJobsCompleted ?? 0}</td>
                      <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          {c.status !== 'APPROVED' && (
                            <button
                              type="button"
                              onClick={() => act(`/api/v1/admin/collectors/${c._id}/status`, 'PATCH', { status: 'APPROVED' }, 'Collector approved.', ['admin-collectors'])}
                              className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                            >
                              Approve
                            </button>
                          )}
                          {c.status !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => act(`/api/v1/admin/collectors/${c._id}/status`, 'PATCH', { status: 'REJECTED' }, 'Collector rejected.', ['admin-collectors'])}
                              className="rounded-lg border border-rose-200 px-2 py-1 text-rose-700 hover:bg-rose-50"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!collectorsQ.isLoading && collectorsList.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-charcoal/50">No collectors match.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* RECYCLERS */}
      {tab === 'recyclers' && (
        <div className="mt-6 space-y-4">
          <div className="card overflow-hidden">
            <div className="border-b border-emerald-950/[0.06] px-5 py-4">
              <h2 className="font-display text-base font-extrabold text-ink">Recycler marketplace</h2>
              <p className="mt-0.5 text-xs text-charcoal/55">
                Browse inventory and place purchase orders directly from the admin portal.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Material</th>
                    <th className="px-4 py-3">Available</th>
                    <th className="px-4 py-3">Asking price</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {(inventoryQ.data?.batches ?? []).map((batch) => (
                    <tr key={batch._id}>
                      <td className="px-4 py-3 font-mono font-bold text-ink">{batch.batchNumber}</td>
                      <td className="px-4 py-3">{batch.materialName} · {batch.grade}</td>
                      <td className="px-4 py-3">{batch.availableWeightKg} kg</td>
                      <td className="px-4 py-3">{formatINR(batch.askingPricePerKgInr)}/kg</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            act(
                              '/api/v1/marketplace/purchase-orders',
                              'POST',
                              { batchId: batch._id, weightKg: batch.availableWeightKg },
                              `Purchase order created for ${batch.batchNumber}.`,
                              ['admin-inventory', 'admin-purchase-orders'],
                            )
                          }
                          className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                        >
                          Buy all
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!inventoryQ.isLoading && (inventoryQ.data?.batches ?? []).length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-charcoal/50">No inventory available.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card overflow-hidden">
            <div className="border-b border-emerald-950/[0.06] px-5 py-4">
              <h2 className="font-display text-base font-extrabold text-ink">Purchase orders</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">PO number</th>
                    <th className="px-4 py-3">Weight</th>
                    <th className="px-4 py-3">Unit price</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {(purchaseOrdersQ.data?.orders ?? []).map((po) => (
                    <tr key={po._id}>
                      <td className="px-4 py-3 font-mono font-bold text-ink">{po.poNumber}</td>
                      <td className="px-4 py-3">{po.weightKg} kg</td>
                      <td className="px-4 py-3">{formatINR(po.unitPriceInr)}</td>
                      <td className="px-4 py-3 font-bold text-emeraldBrand">{formatINR(po.totalAmountInr)}</td>
                      <td className="px-4 py-3"><StatusBadge status={po.status} /></td>
                    </tr>
                  ))}
                  {!purchaseOrdersQ.isLoading && (purchaseOrdersQ.data?.orders ?? []).length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-charcoal/50">No purchase orders yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card overflow-hidden">
            <div className="border-b border-emerald-950/[0.06] px-5 py-4">
              <h2 className="font-display text-base font-extrabold text-ink">Purchase offers</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Requested weight</th>
                    <th className="px-4 py-3">Offered price</th>
                    <th className="px-4 py-3">Notes</th>
                    <th className="px-4 py-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {(offersQ.data?.offers ?? []).map((offer) => (
                    <tr key={offer._id}>
                      <td className="px-4 py-3">{offer.requestedWeightKg} kg</td>
                      <td className="px-4 py-3">{formatINR(offer.offeredPricePerKgInr)}/kg</td>
                      <td className="px-4 py-3">{offer.notes || '—'}</td>
                      <td className="px-4 py-3 text-charcoal/50">{new Date(offer.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                    </tr>
                  ))}
                  {!offersQ.isLoading && (offersQ.data?.offers ?? []).length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-charcoal/50">No purchase offers yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card flex flex-wrap items-center gap-3 p-4">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search business, contact, registration…"
                className="input !py-2.5 !pl-10 text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-bold outline-none"
            >
              <option value="ALL">All statuses</option>
              {['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Business</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Registration</th>
                    <th className="px-4 py-3">Capacity</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {recyclersList.map((r) => (
                    <tr key={r._id}>
                      <td className="px-4 py-3 font-bold text-ink">{r.businessName}</td>
                      <td className="px-4 py-3">{r.contactPerson}<br /><span className="text-[10px] text-charcoal/45">{r.cityCode}</span></td>
                      <td className="px-4 py-3">{r.registrationNumber}</td>
                      <td className="px-4 py-3">{r.monthlyCapacityKg} kg/mo</td>
                      <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          {r.status !== 'APPROVED' && (
                            <button
                              type="button"
                              onClick={() => act(`/api/v1/admin/recyclers/${r._id}/status`, 'PATCH', { status: 'APPROVED' }, 'Recycler approved.', ['admin-recyclers'])}
                              className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                            >
                              Approve
                            </button>
                          )}
                          {r.status !== 'REJECTED' && (
                            <button
                              type="button"
                              onClick={() => act(`/api/v1/admin/recyclers/${r._id}/status`, 'PATCH', { status: 'REJECTED' }, 'Recycler rejected.', ['admin-recyclers'])}
                              className="rounded-lg border border-rose-200 px-2 py-1 text-rose-700 hover:bg-rose-50"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!recyclersQ.isLoading && recyclersList.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-charcoal/50">No recyclers match.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PRICING */}
      {tab === 'pricing' && (
        <div className="mt-6 space-y-4">
          <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <h2 className="font-display text-base font-extrabold text-ink">Material pricing configuration</h2>
              <p className="mt-0.5 text-xs text-charcoal/55">
                Rates and disposal fees are configurable per city. Changes are audit-logged and reflected immediately.
              </p>
            </div>
            <select
              value={pricingCity}
              onChange={(e) => setPricingCity(e.target.value)}
              className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-bold outline-none"
            >
              {CITY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Material</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Unit</th>
                    <th className="px-4 py-3">Scrap rate (₹/unit)</th>
                    <th className="px-4 py-3">Disposal fee (₹/unit)</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {(materialsQ.data?.materials ?? []).map((m) => {
                    const edit = edits[m.id];
                    return (
                      <tr key={m.id}>
                        <td className="px-4 py-3 font-bold text-ink">{m.name}</td>
                        <td className="px-4 py-3">{String(m.categoryGroup).replace('_', ' ')}</td>
                        <td className="px-4 py-3">{m.unit}</td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            value={edit ? edit.rate : m.ratePerUnitInr}
                            onChange={(e) =>
                              setEdits((prev) => ({
                                ...prev,
                                [m.id]: {
                                  rate: Number(e.target.value),
                                  fee: prev[m.id]?.fee ?? m.disposalFeePerUnitInr,
                                },
                              }))
                            }
                            className="w-28 rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            value={edit ? edit.fee : m.disposalFeePerUnitInr}
                            onChange={(e) =>
                              setEdits((prev) => ({
                                ...prev,
                                [m.id]: {
                                  rate: prev[m.id]?.rate ?? m.ratePerUnitInr,
                                  fee: Number(e.target.value),
                                },
                              }))
                            }
                            className="w-28 rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={!edit || savingId === m.id}
                            onClick={() => savePricing(m)}
                            className="btn-primary !px-3 !py-1.5 !text-[11px] disabled:opacity-40"
                          >
                            {savingId === m.id ? 'Saving…' : 'Save'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {materialsQ.isLoading && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-charcoal/50">Loading materials…</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* FINANCE */}
      {tab === 'finance' && (
        <div className="mt-6 space-y-6">
          <div className="card overflow-hidden">
            <div className="border-b border-emerald-950/[0.06] px-5 py-4">
              <h2 className="font-display text-base font-extrabold text-ink">Payments</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Razorpay Order</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Invoice</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {(financeQ.data?.payments ?? []).map((p) => {
                    const inv = invoiceByPaymentId.get(String(p._id));
                    return (
                      <tr key={p._id}>
                        <td className="px-4 py-3">{String(p.type).replace(/_/g, ' ')}</td>
                        <td className="px-4 py-3 font-bold text-ink">{formatINR(p.amountInr)}</td>
                        <td className="px-4 py-3 font-mono text-[10px] text-charcoal/50">{p.razorpayOrderId || '—'}</td>
                        <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                        <td className="px-4 py-3 text-charcoal/50">{new Date(p.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                        <td className="px-4 py-3">
                          {inv ? (
                            <span className="font-mono text-[10px] font-bold text-emerald-700">{inv.invoiceNumber}</span>
                          ) : p.status === 'CAPTURED' && p.bookingId ? (
                            <button
                              type="button"
                              disabled={integrationBusy === `generate-${p.bookingId}`}
                              onClick={() => generateInvoice(String(p.bookingId))}
                              className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                            >
                              {integrationBusy === `generate-${p.bookingId}` ? 'Generating…' : 'Generate invoice'}
                            </button>
                          ) : (
                            <span className="text-charcoal/40">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!financeQ.isLoading && (financeQ.data?.payments ?? []).length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-charcoal/50">No payments yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-emerald-950/[0.06] px-5 py-4">
              <h2 className="font-display text-base font-extrabold text-ink">Invoices</h2>
              <p className="mt-1 text-xs text-charcoal/55">
                Invoices are generated after a payment is captured. Send any invoice to the customer through Brevo email.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {invoiceList.map((inv) => (
                    <tr key={inv._id}>
                      <td className="px-4 py-3 font-mono text-[10px] font-bold text-ink">{inv.invoiceNumber}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-ink">{inv.customerName || 'Customer'}</div>
                        <div className="text-[10px] text-charcoal/50">{inv.customerEmail || inv.customerPhone || '—'}</div>
                      </td>
                      <td className="px-4 py-3 font-bold text-ink">{formatINR(inv.totalInr ?? inv.amountInr ?? 0)}</td>
                      <td className="px-4 py-3 text-charcoal/50">{new Date(inv.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                      <td className="px-4 py-3"><StatusBadge status={inv.emailStatus || 'PENDING'} /></td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openInvoice(inv._id)}
                            className="rounded-lg border border-emerald-950/10 px-2 py-1 hover:bg-softBg"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadInvoice(inv._id, inv.invoiceNumber)}
                            className="rounded-lg border border-emerald-950/10 px-2 py-1 hover:bg-softBg"
                          >
                            <Download className="mr-1 inline h-3 w-3" /> Download
                          </button>
                          <button
                            type="button"
                            disabled={integrationBusy === `send-${inv._id}`}
                            onClick={() => sendInvoiceEmail(inv._id, inv.customerEmail)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                          >
                            <Send className="h-3 w-3" />
                            {integrationBusy === `send-${inv._id}` ? 'Sending…' : 'Send email'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!invoicesQ.isLoading && invoiceList.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-10 text-center text-charcoal/50">No invoices yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-emerald-950/[0.06] px-5 py-4">
              <h2 className="font-display text-base font-extrabold text-ink">Settlements</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-softBg uppercase text-charcoal/50">
                  <tr>
                    <th className="px-4 py-3">Beneficiary</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Gross</th>
                    <th className="px-4 py-3">Commission</th>
                    <th className="px-4 py-3">Net</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-950/[0.05]">
                  {(financeQ.data?.settlements ?? []).map((s) => (
                    <tr key={s._id}>
                      <td className="px-4 py-3 font-mono text-[10px] text-charcoal/60">{String(s.beneficiaryId).slice(-8)}</td>
                      <td className="px-4 py-3">{s.beneficiaryRole}</td>
                      <td className="px-4 py-3">{formatINR(s.grossAmountInr)}</td>
                      <td className="px-4 py-3">{formatINR(s.commissionInr ?? 0)}</td>
                      <td className="px-4 py-3 font-bold text-ink">{formatINR(s.netAmountInr)}</td>
                      <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                      <td className="px-4 py-3">
                        {s.status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => act(`/api/v1/admin/settlements/${s._id}/process`, 'POST', undefined, 'Settlement processed.', ['admin-finance'])}
                            className="rounded-lg border border-emerald-200 px-2 py-1 text-emerald-700 hover:bg-emerald-50"
                          >
                            Process
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!financeQ.isLoading && (financeQ.data?.settlements ?? []).length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-10 text-center text-charcoal/50">No settlements yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* OFFERS */}
      {tab === 'offers' && (
        <div className="mt-6 space-y-4">
          <div className="card p-5">
            <h2 className="font-display text-base font-extrabold text-ink">Active coupons</h2>
            <p className="mt-1 text-xs text-charcoal/55">
              Coupons are validated server-side during checkout and applied to paid pickup fees.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(couponsQ.data?.coupons ?? []).map((c) => (
                <div key={c.code} className="rounded-2xl border border-dashed border-emeraldBrand/30 bg-emeraldBrand/5 p-4">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-emeraldBrand" />
                    <span className="font-display text-base font-extrabold text-emeraldBrand">{c.code}</span>
                  </div>
                  <div className="mt-1 text-xs text-charcoal/65">{c.description}</div>
                  <div className="mt-2 flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-wide text-charcoal/45">
                    <span>{c.discountType === 'PERCENT' ? `${c.discountValue}% off` : `₹${c.discountValue} off`}</span>
                    <span>· Max ₹{c.maxDiscountInr}</span>
                    <span>· Min fee ₹{c.minFeeInr}</span>
                  </div>
                </div>
              ))}
              {!couponsQ.isLoading && (couponsQ.data?.coupons ?? []).length === 0 && (
                <div className="text-xs text-charcoal/55">No active coupons.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SYSTEM CONFIGURATION / INTEGRATION CENTER */}
      {tab === 'integrations' && <AdminIntegrationCenter />}

      {/* AUDIT */}
      {tab === 'audit' && (
        <div className="mt-6 card overflow-hidden">
          <div className="border-b border-emerald-950/[0.06] px-5 py-4">
            <h2 className="font-display text-base font-extrabold text-ink">Security & audit logs</h2>
            <p className="mt-0.5 text-xs text-charcoal/55">Immutable trail of privileged actions on the platform.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-softBg uppercase text-charcoal/50">
                <tr>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-emerald-950/[0.05]">
                {(auditQ.data?.logs ?? []).map((l) => (
                  <tr key={l._id}>
                    <td className="px-4 py-3 font-bold text-ink">{l.action}</td>
                    <td className="px-4 py-3 font-mono text-[10px] text-charcoal/60">{String(l.actorId).slice(-8)} ({l.actorRole})</td>
                    <td className="px-4 py-3">{l.targetType}: <span className="font-mono text-[10px]">{String(l.targetId).slice(-8)}</span></td>
                    <td className="px-4 py-3 text-charcoal/50">{new Date(l.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</td>
                  </tr>
                ))}
                {!auditQ.isLoading && (auditQ.data?.logs ?? []).length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-10 text-center text-charcoal/50">No audit logs yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
