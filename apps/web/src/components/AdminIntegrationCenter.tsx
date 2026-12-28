'use client';

import React, { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  IndianRupee,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Pencil,
  Plug,
  Power,
  RefreshCw,
  Save,
  ScrollText,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../lib/api';

interface ProviderField {
  key: string;
  label: string;
  type: 'text' | 'password' | 'number' | 'email' | 'url' | 'select' | 'boolean';
  secret?: boolean;
  required?: boolean;
  requiredWhen?: { key: string; values: string[] };
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
  help?: string;
  default?: string | number | boolean;
}

interface IntegrationView {
  provider: string;
  name: string;
  service: string;
  category: string;
  description: string;
  logo: { initials: string; gradient: string };
  docsUrl?: string;
  unavailable?: string;
  fields: ProviderField[];
  publicConfiguration: Record<string, any>;
  credentials: Record<string, { present: boolean; hint: string }>;
  isEnabled: boolean;
  isValidated: boolean;
  healthStatus: string;
  lastTestedAt?: string;
  lastSuccessfulAt?: string;
  lastError?: string;
  secretVersion: number;
  supportsTestEmail?: boolean;
  supportsTestSms?: boolean;
  supportsTestPayment?: boolean;
}

type SectionId =
  | 'general'
  | 'integrations'
  | 'email'
  | 'sms'
  | 'payments'
  | 'ai'
  | 'auth'
  | 'notifications'
  | 'health'
  | 'logs'
  | 'audit';

const SECTIONS: Array<{ id: SectionId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'general', label: 'General Settings', icon: Settings },
  { id: 'integrations', label: 'Integrations & API Keys', icon: Plug },
  { id: 'email', label: 'Email Configuration', icon: Mail },
  { id: 'sms', label: 'SMS Configuration', icon: MessageSquare },
  { id: 'payments', label: 'Payment Gateway', icon: IndianRupee },
  { id: 'ai', label: 'AI Services', icon: Sparkles },
  { id: 'auth', label: 'Authentication Settings', icon: ShieldCheck },
  { id: 'notifications', label: 'Notification Settings', icon: Bell },
  { id: 'health', label: 'API Health Monitor', icon: Activity },
  { id: 'logs', label: 'System Logs', icon: ScrollText },
  { id: 'audit', label: 'Security & Audit Logs', icon: Lock },
];

const SECTION_CATEGORY: Partial<Record<SectionId, string>> = {
  email: 'email',
  sms: 'sms',
  payments: 'payments',
  ai: 'ai',
  auth: 'auth',
};

const HEALTH_META: Record<string, { label: string; className: string }> = {
  connected: { label: 'Connected', className: 'bg-emerald-100 text-emerald-800' },
  disconnected: { label: 'Disconnected', className: 'bg-rose-100 text-rose-700' },
  not_configured: { label: 'Not configured', className: 'bg-slate-100 text-slate-600' },
  testing: { label: 'Testing', className: 'bg-sky-100 text-sky-700' },
  authentication_failed: { label: 'Authentication failed', className: 'bg-rose-100 text-rose-700' },
  rate_limited: { label: 'Rate limited', className: 'bg-amber-100 text-amber-800' },
  provider_unavailable: { label: 'Provider unavailable', className: 'bg-orange-100 text-orange-800' },
  disabled: { label: 'Disabled', className: 'bg-slate-200 text-slate-600' },
};

const NOTIFICATION_EVENTS = [
  'User registration',
  'Account verification',
  'New pickup',
  'Pickup accepted',
  'Collector assigned',
  'Collector arrival',
  'Pickup completed',
  'Material verification',
  'Final valuation',
  'Payment confirmation',
  'Refund',
  'Cancellation',
  'Admin alerts',
];

function fmt(date?: string) {
  if (!date) return 'Never';
  try {
    return new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  } catch {
    return date;
  }
}

function HealthBadge({ status }: { status: string }) {
  const meta = HEALTH_META[status] || { label: status.replace(/_/g, ' '), className: 'bg-slate-100 text-slate-600' };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold ${meta.className}`}>
      {status === 'connected' ? <CheckCircle2 className="h-3 w-3" /> : status === 'disabled' ? <Power className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
      {meta.label}
    </span>
  );
}

function FieldInput({
  field,
  value,
  onChange,
  credentialHint,
}: {
  field: ProviderField;
  value: any;
  onChange: (value: any) => void;
  credentialHint?: { present: boolean; hint: string };
}) {
  const [show, setShow] = useState(false);
  if (field.type === 'boolean') {
    return (
      <label className="flex items-center gap-2 rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-bold text-charcoal/75">
        <input type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 rounded border-emerald-950/20" />
        {field.label}
      </label>
    );
  }
  return (
    <label className="block">
      <span className="flex items-center justify-between text-[11px] font-bold text-charcoal/70">
        <span>
          {field.label}
          {field.required && <span className="ml-0.5 text-rose-500">*</span>}
        </span>
        {field.secret && credentialHint?.present && (
          <span className="font-mono text-[10px] font-semibold text-charcoal/45">Saved: {credentialHint.hint}</span>
        )}
      </span>
      <div className="relative mt-1">
        {field.type === 'select' ? (
          <select
            value={String(value ?? '')}
            onChange={(e) => onChange(e.target.value)}
            className="w-full rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-semibold outline-none focus:border-emeraldBrand focus:ring-4 focus:ring-emeraldBrand/10"
          >
            {(field.options || []).map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : (
          <>
            <input
              type={field.type === 'password' ? (show ? 'text' : 'password') : field.type === 'number' ? 'number' : field.type}
              value={value === undefined || value === null ? '' : String(value)}
              onChange={(e) => onChange(field.type === 'number' ? e.target.value : e.target.value)}
              placeholder={field.secret ? `${field.placeholder || 'Enter a new value'}${credentialHint?.present ? ' (leave blank to keep saved)' : ''}` : field.placeholder}
              autoComplete={field.secret ? 'new-password' : 'off'}
              className={`w-full rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-semibold outline-none focus:border-emeraldBrand focus:ring-4 focus:ring-emeraldBrand/10 ${field.type === 'password' ? 'pr-10' : ''}`}
            />
            {field.type === 'password' && (
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal/45 hover:text-emeraldBrand"
                aria-label={show ? 'Hide value' : 'Show value'}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            )}
          </>
        )}
      </div>
      {field.help && <span className="mt-1 block text-[10px] leading-relaxed text-charcoal/45">{field.help}</span>}
    </label>
  );
}

export function AdminIntegrationCenter() {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<SectionId>('integrations');
  const [pageMsg, setPageMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [logProvider, setLogProvider] = useState('');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Record<string, any>>({});
  const [credentialDraft, setCredentialDraft] = useState<Record<string, string>>({});
  const [sendTo, setSendTo] = useState('');
  const [confirmLive, setConfirmLive] = useState(false);
  const [modalMsg, setModalMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [showRotate, setShowRotate] = useState(false);
  const [rotateDraft, setRotateDraft] = useState<Record<string, string>>({});

  const listQ = useQuery({
    queryKey: ['integration-center'],
    queryFn: () => apiFetch<{ integrations: IntegrationView[] }>('/api/v1/admin/integrations'),
  });

  const logsQ = useQuery({
    queryKey: ['integration-logs', logProvider],
    queryFn: () =>
      apiFetch<{ logs: any[] }>(
        `/api/v1/admin/integrations/logs?limit=100${logProvider ? `&provider=${logProvider}` : ''}`,
      ),
    enabled: section === 'logs' || section === 'notifications',
  });

  const auditQ = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () => apiFetch<{ logs: any[] }>('/api/v1/admin/audit-logs'),
    enabled: section === 'audit',
  });

  const integrations = listQ.data?.integrations ?? [];
  const selected = integrations.find((i) => i.provider === selectedId) || null;

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: ['integration-center'] });
    queryClient.invalidateQueries({ queryKey: ['integration-logs'] });
    queryClient.invalidateQueries({ queryKey: ['admin-audit'] });
  }

  function openModal(view: IntegrationView) {
    const nextDraft: Record<string, any> = {};
    const nextCreds: Record<string, string> = {};
    for (const field of view.fields) {
      if (field.secret) {
        nextCreds[field.key] = '';
      } else {
        const val = view.publicConfiguration?.[field.key];
        nextDraft[field.key] = val !== undefined ? val : field.default ?? '';
      }
    }
    setDraft(nextDraft);
    setCredentialDraft(nextCreds);
    setSendTo('');
    setConfirmLive(false);
    setModalMsg(null);
    setShowRotate(false);
    setRotateDraft({});
    setSelectedId(view.provider);
  }

  function buildPayload(view: IntegrationView) {
    const payload: Record<string, unknown> = {};
    for (const field of view.fields) {
      if (field.secret) {
        const val = (credentialDraft[field.key] || '').trim();
        if (val) payload[field.key] = val;
      } else if (field.key in draft) {
        payload[field.key] = draft[field.key];
      }
    }
    return payload;
  }

  function updateSelectedFromResponse(providerView: IntegrationView) {
    queryClient.setQueryData<{ integrations: IntegrationView[] }>(['integration-center'], (old) => {
      if (!old) return old;
      return {
        ...old,
        integrations: old.integrations.map((i) => (i.provider === providerView.provider ? providerView : i)),
      };
    });
  }

  async function testProvider(view: IntegrationView, opts: { modal?: boolean; sendTo?: string } = {}) {
    const key = `test-${view.provider}`;
    setBusy(key);
    if (opts.modal) setModalMsg(null);
    else setPageMsg(null);
    try {
      const body = opts.modal ? buildPayload(view) : {};
      if (opts.sendTo) (body as any).sendTo = opts.sendTo;
      const res = await apiFetch<{ ok: boolean; result: { message: string }; provider: IntegrationView }>(
        `/api/v1/admin/integrations/${view.provider}/test`,
        { method: 'POST', body: JSON.stringify(body) },
      );
      const msg = { ok: res.ok, text: res.result.message };
      if (opts.modal) {
        setModalMsg(msg);
        setCredentialDraft((prev) => Object.fromEntries(Object.keys(prev).map((k) => [k, ''])));
      } else setPageMsg(msg);
      updateSelectedFromResponse(res.provider);
      invalidate();
    } catch (err) {
      const msg = { ok: false, text: err instanceof Error ? err.message : 'Connection test failed' };
      if (opts.modal) setModalMsg(msg);
      else setPageMsg(msg);
    } finally {
      setBusy(null);
    }
  }

  async function configureProvider(view: IntegrationView, opts: { silent?: boolean } = {}) {
    const res = await apiFetch<IntegrationView>(`/api/v1/admin/integrations/${view.provider}/configure`, {
      method: 'POST',
      body: JSON.stringify(buildPayload(view)),
    });
    updateSelectedFromResponse(res);
    if (!opts.silent) setModalMsg({ ok: true, text: 'Configuration saved securely. Run a connection test, then activate.' });
    return res;
  }

  async function activateProvider(view: IntegrationView, opts: { modal?: boolean; liveConfirmed?: boolean } = {}) {
    const key = `activate-${view.provider}`;
    setBusy(key);
    if (opts.modal) setModalMsg(null);
    else setPageMsg(null);
    try {
      if (view.provider === 'razorpay' && String(view.publicConfiguration?.mode || 'test') === 'live' && !opts.liveConfirmed) {
        const msg = { ok: false, text: 'Tick the live-mode confirmation box before activating live payments.' };
        if (opts.modal) setModalMsg(msg);
        else setPageMsg(msg);
        return;
      }
      const res = await apiFetch<IntegrationView>(`/api/v1/admin/integrations/${view.provider}/activate`, {
        method: 'POST',
        body: JSON.stringify({ confirmLive: opts.liveConfirmed === true }),
      });
      updateSelectedFromResponse(res);
      const msg = { ok: true, text: `${view.name} is active. Runtime configuration updated without a redeploy.` };
      if (opts.modal) setModalMsg(msg);
      else setPageMsg(msg);
      invalidate();
    } catch (err) {
      const msg = { ok: false, text: err instanceof Error ? err.message : 'Activation failed' };
      if (opts.modal) setModalMsg(msg);
      else setPageMsg(msg);
    } finally {
      setBusy(null);
    }
  }

  async function saveAndActivate(view: IntegrationView, modal: boolean) {
    const key = `save-${view.provider}`;
    setBusy(key);
    if (modal) setModalMsg(null);
    else setPageMsg(null);
    try {
      const candidate = modal ? ((await configureProvider(view, { silent: true })) as IntegrationView) : view;
      if (!candidate.isValidated) {
        const msg = { ok: false, text: 'Run a successful Test Connection first. Activation needs a validated connection.' };
        if (modal) setModalMsg(msg);
        else setPageMsg(msg);
        return;
      }
      await activateProvider(candidate, { modal, liveConfirmed: confirmLive });
      if (modal) {
        setCredentialDraft((prev) => Object.fromEntries(Object.keys(prev).map((k) => [k, ''])));
      }
    } catch (err) {
      const msg = { ok: false, text: err instanceof Error ? err.message : 'Could not save configuration' };
      if (modal) setModalMsg(msg);
      else setPageMsg(msg);
    } finally {
      setBusy(null);
    }
  }

  async function deactivateProvider(view: IntegrationView) {
    if (!window.confirm(`Disable ${view.name}? The application will stop using these credentials until you activate it again.`)) return;
    const key = `disable-${view.provider}`;
    setBusy(key);
    setPageMsg(null);
    try {
      const res = await apiFetch<IntegrationView>(`/api/v1/admin/integrations/${view.provider}/deactivate`, {
        method: 'POST',
      });
      updateSelectedFromResponse(res);
      setPageMsg({ ok: true, text: `${view.name} is disabled.` });
      invalidate();
    } catch (err) {
      setPageMsg({ ok: false, text: err instanceof Error ? err.message : 'Could not disable integration' });
    } finally {
      setBusy(null);
    }
  }

  async function rotateSecret(view: IntegrationView) {
    setBusy(`rotate-${view.provider}`);
    setModalMsg(null);
    try {
      const payload: Record<string, string> = {};
      for (const [k, v] of Object.entries(rotateDraft)) if (v && v.trim()) payload[k] = v.trim();
      const res = await apiFetch<IntegrationView>(`/api/v1/admin/integrations/${view.provider}/rotate-secret`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      updateSelectedFromResponse(res);
      setRotateDraft({});
      setShowRotate(false);
      setModalMsg({ ok: true, text: `Secret rotated to version ${res.secretVersion}. Run Test Connection to validate it.` });
      invalidate();
    } catch (err) {
      setModalMsg({ ok: false, text: err instanceof Error ? err.message : 'Secret rotation failed' });
    } finally {
      setBusy(null);
    }
  }

  const visibleProviders = useMemo(() => {
    const cat = SECTION_CATEGORY[section];
    if (!cat) return integrations;
    return integrations.filter((i) => i.category === cat);
  }, [integrations, section]);

  const healthCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const i of integrations) counts[i.healthStatus] = (counts[i.healthStatus] || 0) + 1;
    return counts;
  }, [integrations]);

  function renderCard(view: IntegrationView) {
    const isBusy = (k: string) => busy === k;
    return (
      <div key={view.provider} className="card flex flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${view.logo.gradient} text-sm font-extrabold text-white shadow-soft`}
            >
              {view.logo.initials}
            </span>
            <div>
              <h3 className="font-display text-sm font-extrabold text-ink">{view.name}</h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-charcoal/55">{view.description}</p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
              view.isEnabled ? 'bg-emeraldBrand text-white' : 'bg-slate-100 text-slate-500'
            }`}
          >
            {view.isEnabled ? 'Active' : 'Inactive'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HealthBadge status={view.healthStatus} />
          {view.unavailable && (
            <span className="rounded-full bg-orange-100 px-2.5 py-1 text-[10px] font-extrabold text-orange-800">Unavailable</span>
          )}
          {view.secretVersion > 1 && (
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">Secret v{view.secretVersion}</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-softBg p-3 text-[10px]">
          <div>
            <div className="font-extrabold uppercase tracking-wide text-charcoal/40">Last successful</div>
            <div className="mt-0.5 font-semibold text-charcoal/70">{fmt(view.lastSuccessfulAt)}</div>
          </div>
          <div>
            <div className="font-extrabold uppercase tracking-wide text-charcoal/40">Last test</div>
            <div className="mt-0.5 font-semibold text-charcoal/70">{fmt(view.lastTestedAt)}</div>
          </div>
        </div>

        {view.lastError && (
          <div className="rounded-xl bg-rose-50 px-3 py-2 text-[10px] font-semibold leading-relaxed text-rose-700">
            {view.lastError}
          </div>
        )}

        <div className="mt-auto flex flex-wrap gap-2 border-t border-emerald-950/[0.06] pt-3">
          <button type="button" onClick={() => openModal(view)} className="btn-primary !rounded-xl !px-3 !py-2 !text-[11px]">
            <Settings className="h-3.5 w-3.5" /> Configure
          </button>
          <button
            type="button"
            onClick={() => testProvider(view)}
            disabled={isBusy(`test-${view.provider}`)}
            className="rounded-xl border border-emeraldBrand/30 px-3 py-2 text-[11px] font-bold text-emeraldBrand disabled:opacity-50"
          >
            {isBusy(`test-${view.provider}`) ? 'Testing…' : 'Test Connection'}
          </button>
          <button
            type="button"
            onClick={() => saveAndActivate(view, false)}
            disabled={isBusy(`save-${view.provider}`) || isBusy(`activate-${view.provider}`)}
            className="rounded-xl border border-emerald-950/10 px-3 py-2 text-[11px] font-bold text-ink disabled:opacity-50"
          >
            {isBusy(`save-${view.provider}`) || isBusy(`activate-${view.provider}`) ? 'Activating…' : 'Save & Activate'}
          </button>
          <button type="button" onClick={() => openModal(view)} className="rounded-xl border border-emerald-950/10 px-3 py-2 text-[11px] font-bold text-charcoal/70">
            <Pencil className="inline h-3 w-3" /> Edit Configuration
          </button>
          <button
            type="button"
            onClick={() => deactivateProvider(view)}
            disabled={!view.isEnabled || isBusy(`disable-${view.provider}`)}
            className="rounded-xl border border-rose-200 px-3 py-2 text-[11px] font-bold text-rose-700 disabled:opacity-40"
          >
            <Power className="inline h-3 w-3" /> Disable Integration
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[250px_1fr]">
      {/* Sidebar */}
      <aside className="card h-fit p-3">
        <div className="px-2 pb-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-charcoal/40">
          System Configuration
        </div>
        <nav className="flex gap-1 overflow-x-auto no-scrollbar lg:flex-col lg:overflow-visible">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSection(s.id);
                  setPageMsg(null);
                  setLogProvider('');
                }}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition lg:w-full ${
                  active ? 'bg-emeraldBrand text-white shadow-soft' : 'text-charcoal/65 hover:bg-softBg hover:text-emeraldBrand'
                }`}
              >
                <Icon className="h-4 w-4" />
                {s.label}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Content */}
      <div className="min-w-0 space-y-4">
        {pageMsg && (
          <div
            className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              pageMsg.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {pageMsg.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            <span className="flex-1">{pageMsg.text}</span>
            <button type="button" onClick={() => setPageMsg(null)} aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {section === 'general' && (
          <div className="space-y-4">
            <div className="card p-5">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-emeraldBrand" />
                <h2 className="font-display text-base font-extrabold text-ink">Platform configuration overview</h2>
              </div>
              <p className="mt-1 text-xs text-charcoal/60">
                Every integration is managed from this portal. Credential changes take effect at once and never require a
                frontend redeploy.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { label: 'Configured providers', value: `${integrations.length}` },
                  { label: 'Active integrations', value: `${integrations.filter((i) => i.isEnabled).length}` },
                  { label: 'Connected & healthy', value: `${integrations.filter((i) => i.healthStatus === 'connected').length}` },
                  { label: 'Secret storage', value: 'AES-256-GCM' },
                  { label: 'Runtime loading', value: 'Cache with safe invalidation' },
                  { label: 'Credential access', value: 'Super Admin only' },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl bg-softBg p-4">
                    <div className="text-[10px] font-extrabold uppercase tracking-wide text-charcoal/45">{item.label}</div>
                    <div className="mt-1 text-sm font-extrabold text-ink">{item.value}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="card p-5 text-xs leading-relaxed text-charcoal/65">
              <div className="font-display text-sm font-extrabold text-ink">Security rules</div>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                <li>Provider secrets are stored encrypted and only masked hints are returned to the browser.</li>
                <li>A saved configuration is never shown as connected until a real provider connection test succeeds.</li>
                <li>Live payment mode needs explicit Super Admin confirmation and a successful test.</li>
                <li>Every change, test, activation, deactivation and secret rotation is written to the audit log.</li>
              </ul>
            </div>
          </div>
        )}

        {['integrations', 'email', 'sms', 'payments', 'ai', 'auth'].includes(section) && (
          <div className="space-y-4">
            <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <h2 className="font-display text-base font-extrabold text-ink">{
                  SECTIONS.find((s) => s.id === section)?.label
                }</h2>
                <p className="mt-0.5 text-xs text-charcoal/55">
                  {section === 'integrations'
                    ? 'Configure, test, save, activate and disable every service provider.'
                    : 'Manage the providers in this category. Connection status comes from real backend tests.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  invalidate();
                  listQ.refetch();
                }}
                className="btn-ghost !rounded-xl !px-3 !py-2 !text-[11px]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${listQ.isFetching ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>
            {listQ.isLoading && <div className="card p-6 text-xs text-charcoal/50">Loading integrations…</div>}
            {listQ.isError && (
              <div className="card p-6 text-xs font-semibold text-rose-700">
                Could not load integrations: {listQ.error instanceof Error ? listQ.error.message : 'Unknown error'}
              </div>
            )}
            {!listQ.isLoading && visibleProviders.length === 0 && (
              <div className="card p-6 text-xs text-charcoal/50">No providers in this category.</div>
            )}
            <div className="grid gap-4 lg:grid-cols-2">{visibleProviders.map(renderCard)}</div>
          </div>
        )}

        {section === 'notifications' && (
          <div className="space-y-4">
            <div className="card p-5">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-emeraldBrand" />
                <h2 className="font-display text-base font-extrabold text-ink">Event-driven notifications</h2>
              </div>
              <p className="mt-1 text-xs text-charcoal/60">
                Business events send branded email and SMS through the active Brevo integrations, plus in-app notifications.
                Delivery is queued with retries, deduplication and delivery logs.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {NOTIFICATION_EVENTS.map((e) => (
                  <span key={e} className="rounded-full border border-emerald-950/10 bg-softBg px-3 py-1.5 text-[11px] font-bold text-charcoal/70">
                    {e}
                  </span>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                {integrations
                  .filter((i) => ['brevo-smtp', 'brevo-email', 'brevo-sms'].includes(i.provider))
                  .map((i) => (
                    <span key={i.provider} className="inline-flex items-center gap-2 rounded-xl border border-emerald-950/10 px-3 py-1.5 font-bold text-charcoal/70">
                      {i.name}: <HealthBadge status={i.healthStatus} />
                    </span>
                  ))}
              </div>
              <button type="button" onClick={() => setSection('email')} className="btn-ghost mt-4 !rounded-xl !px-3 !py-2 !text-[11px]">
                <Mail className="h-3.5 w-3.5" /> Configure email channels
              </button>
            </div>
            <div className="card overflow-hidden">
              <div className="border-b border-emerald-950/[0.06] px-5 py-3">
                <h3 className="font-display text-sm font-extrabold text-ink">Recent notification delivery logs</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="bg-softBg uppercase text-charcoal/50">
                    <tr>
                      <th className="px-4 py-2.5">Action</th>
                      <th className="px-4 py-2.5">Outcome</th>
                      <th className="px-4 py-2.5">Message</th>
                      <th className="px-4 py-2.5">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-950/[0.05]">
                    {(logsQ.data?.logs ?? [])
                      .filter((l) => l.provider === 'notification')
                      .slice(0, 25)
                      .map((l) => (
                        <tr key={l._id}>
                          <td className="px-4 py-2.5 font-mono text-[10px] font-bold text-ink">{l.action}</td>
                          <td className="px-4 py-2.5"><StatusPill outcome={l.outcome} /></td>
                          <td className="px-4 py-2.5 text-charcoal/65">{l.message}</td>
                          <td className="px-4 py-2.5 text-charcoal/50">{fmt(l.createdAt)}</td>
                        </tr>
                      ))}
                    {!logsQ.isLoading && (logsQ.data?.logs ?? []).filter((l) => l.provider === 'notification').length === 0 && (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-charcoal/50">No notification deliveries yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {section === 'health' && (
          <div className="space-y-4">
            <div className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Activity className="h-5 w-5 text-emeraldBrand" />
                    <h2 className="font-display text-base font-extrabold text-ink">API Health Monitor</h2>
                  </div>
                  <p className="mt-1 text-xs text-charcoal/60">Live connection status from real provider tests. Errors are shown without secrets.</p>
                </div>
                <button type="button" onClick={() => listQ.refetch()} className="btn-ghost !rounded-xl !px-3 !py-2 !text-[11px]">
                  <RefreshCw className={`h-3.5 w-3.5 ${listQ.isFetching ? 'animate-spin' : ''}`} /> Refresh status
                </button>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {Object.entries(healthCounts).map(([status, count]) => (
                  <span key={status} className="inline-flex items-center gap-2 rounded-xl bg-softBg px-3 py-1.5 text-[11px] font-bold text-charcoal/65">
                    {HEALTH_META[status]?.label || status} <span className="text-ink">{count}</span>
                  </span>
                ))}
              </div>
            </div>
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead className="bg-softBg uppercase text-charcoal/50">
                    <tr>
                      <th className="px-4 py-3">Provider</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Active</th>
                      <th className="px-4 py-3">Last tested</th>
                      <th className="px-4 py-3">Last success</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-950/[0.05]">
                    {integrations.map((i) => (
                      <tr key={i.provider}>
                        <td className="px-4 py-3">
                          <div className="font-bold text-ink">{i.name}</div>
                          <div className="text-[10px] text-charcoal/45">{i.service}</div>
                          {i.lastError && <div className="mt-1 max-w-xs text-[10px] font-semibold text-rose-600">{i.lastError}</div>}
                        </td>
                        <td className="px-4 py-3"><HealthBadge status={i.healthStatus} /></td>
                        <td className="px-4 py-3 font-bold text-charcoal/65">{i.isEnabled ? 'Yes' : 'No'}</td>
                        <td className="px-4 py-3 text-charcoal/55">{fmt(i.lastTestedAt)}</td>
                        <td className="px-4 py-3 text-charcoal/55">{fmt(i.lastSuccessfulAt)}</td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => testProvider(i)}
                            disabled={busy === `test-${i.provider}`}
                            className="rounded-lg border border-emeraldBrand/30 px-2.5 py-1.5 text-[10px] font-bold text-emeraldBrand disabled:opacity-50"
                          >
                            {busy === `test-${i.provider}` ? 'Testing…' : 'Test now'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {section === 'logs' && (
          <div className="space-y-4">
            <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <h2 className="font-display text-base font-extrabold text-ink">System & integration logs</h2>
                <p className="mt-0.5 text-xs text-charcoal/55">Connection tests, activations, secret rotations and notification deliveries.</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={logProvider}
                  onChange={(e) => setLogProvider(e.target.value)}
                  className="rounded-xl border border-emerald-950/10 bg-white px-3 py-2 text-xs font-bold outline-none"
                >
                  <option value="">All providers</option>
                  {integrations.map((i) => (
                    <option key={i.provider} value={i.provider}>{i.name}</option>
                  ))}
                  <option value="notification">Notifications</option>
                </select>
                <button type="button" onClick={() => logsQ.refetch()} className="btn-ghost !rounded-xl !px-3 !py-2 !text-[11px]">
                  <RefreshCw className={`h-3.5 w-3.5 ${logsQ.isFetching ? 'animate-spin' : ''}`} /> Refresh
                </button>
              </div>
            </div>
            <div className="card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="bg-softBg uppercase text-charcoal/50">
                    <tr>
                      <th className="px-4 py-3">Provider</th>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Outcome</th>
                      <th className="px-4 py-3">Message</th>
                      <th className="px-4 py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-emerald-950/[0.05]">
                    {(logsQ.data?.logs ?? []).map((l) => (
                      <tr key={l._id}>
                        <td className="px-4 py-3 font-bold text-ink">{l.provider}</td>
                        <td className="px-4 py-3 font-mono text-[10px] text-charcoal/65">{l.action}</td>
                        <td className="px-4 py-3"><StatusPill outcome={l.outcome} /></td>
                        <td className="px-4 py-3 text-charcoal/65">{l.message}</td>
                        <td className="px-4 py-3 text-charcoal/50">{fmt(l.createdAt)}</td>
                      </tr>
                    ))}
                    {!logsQ.isLoading && (logsQ.data?.logs ?? []).length === 0 && (
                      <tr><td colSpan={5} className="px-4 py-10 text-center text-charcoal/50">No integration logs yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {section === 'audit' && (
          <div className="card overflow-hidden">
            <div className="border-b border-emerald-950/[0.06] px-5 py-4">
              <h2 className="font-display text-base font-extrabold text-ink">Security & audit logs</h2>
              <p className="mt-0.5 text-xs text-charcoal/55">Privileged configuration changes and security events.</p>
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
                      <td className="px-4 py-3">{l.targetType}: <span className="font-mono text-[10px]">{String(l.targetId).slice(-12)}</span></td>
                      <td className="px-4 py-3 text-charcoal/50">{fmt(l.createdAt)}</td>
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

      {/* Configuration modal */}
      {selected && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-ink/45 p-4 backdrop-blur-sm sm:items-center">
          <div className="my-auto w-full max-w-2xl rounded-3xl border border-emerald-950/[0.08] bg-white shadow-lift animate-pop">
            <div className="flex items-start justify-between gap-3 border-b border-emerald-950/[0.06] px-5 py-4">
              <div className="flex items-start gap-3">
                <span className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${selected.logo.gradient} text-xs font-extrabold text-white`}>
                  {selected.logo.initials}
                </span>
                <div>
                  <h3 className="font-display text-base font-extrabold text-ink">{selected.name}</h3>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <HealthBadge status={selected.healthStatus} />
                    <span className="text-[10px] font-bold text-charcoal/50">
                      {selected.isEnabled ? 'Active' : 'Inactive'} · Secret v{selected.secretVersion}
                    </span>
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} className="rounded-xl p-1.5 text-charcoal/50 hover:bg-softBg" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="max-h-[65vh] space-y-4 overflow-y-auto px-5 py-4">
              {modalMsg && (
                <div className={`flex items-start gap-2 rounded-2xl border px-3.5 py-3 text-xs font-semibold ${modalMsg.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
                  {modalMsg.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                  <span>{modalMsg.text}</span>
                </div>
              )}

              {selected.unavailable && (
                <div className="rounded-2xl border border-orange-200 bg-orange-50 px-3.5 py-3 text-xs font-semibold text-orange-800">
                  {selected.unavailable}
                </div>
              )}

              {selected.provider === 'image-enhancement' && String(draft.provider) === 'remini' && (
                <div className="rounded-2xl border border-orange-200 bg-orange-50 px-3.5 py-3 text-xs font-semibold leading-relaxed text-orange-800">
                  Remini's official public API is discontinued. Credentials for Remini cannot be validated. Pick Clipdrop or a
                  custom compatible adapter to enable image enhancement.
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {selected.fields
                  .filter((f) => !f.secret)
                  .map((field) => (
                    <FieldInput
                      key={field.key}
                      field={field}
                      value={draft[field.key]}
                      onChange={(v) => setDraft((p) => ({ ...p, [field.key]: v }))}
                    />
                  ))}
                {selected.fields
                  .filter((f) => f.secret)
                  .map((field) => (
                    <FieldInput
                      key={field.key}
                      field={field}
                      value={credentialDraft[field.key] || ''}
                      onChange={(v) => setCredentialDraft((p) => ({ ...p, [field.key]: v }))}
                      credentialHint={selected.credentials?.[field.key]}
                    />
                  ))}
              </div>

              {(selected.supportsTestEmail || selected.supportsTestSms) && (
                <label className="block">
                  <span className="text-[11px] font-bold text-charcoal/70">
                    Send the test to (optional — blank uses your admin account contact)
                  </span>
                  <div className="mt-1 flex gap-2">
                    <input
                      value={sendTo}
                      onChange={(e) => setSendTo(e.target.value)}
                      placeholder={selected.supportsTestSms ? '+919900000001' : 'you@example.com'}
                      className="flex-1 rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-semibold outline-none focus:border-emeraldBrand"
                    />
                    <button
                      type="button"
                      onClick={() => testProvider(selected, { modal: true, sendTo: sendTo.trim() || undefined })}
                      disabled={busy === `test-${selected.provider}`}
                      className="rounded-xl border border-emeraldBrand/30 px-3 py-2 text-[11px] font-bold text-emeraldBrand disabled:opacity-50"
                    >
                      {busy === `test-${selected.provider}` ? 'Testing…' : selected.supportsTestSms ? 'Send test SMS' : 'Send test email'}
                    </button>
                  </div>
                </label>
              )}

              {selected.provider === 'razorpay' && String(draft.mode) === 'live' && (
                <label className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-xs font-semibold text-amber-900">
                  <input type="checkbox" checked={confirmLive} onChange={(e) => setConfirmLive(e.target.checked)} className="mt-0.5 h-4 w-4" />
                  I confirm that real customer payments will use these LIVE Razorpay credentials. I am a Super Admin.
                </label>
              )}

              {selected.docsUrl && (
                <a href={selected.docsUrl} target="_blank" rel="noreferrer" className="inline-block text-[11px] font-bold text-emeraldBrand hover:underline">
                  Open provider key settings ↗
                </a>
              )}

              {selected.fields.some((f) => f.secret) && (
                <div className="rounded-2xl border border-emerald-950/[0.07] bg-softBg p-3.5">
                  <button type="button" onClick={() => setShowRotate((v) => !v)} className="flex w-full items-center justify-between text-xs font-extrabold text-ink">
                    <span className="inline-flex items-center gap-1.5"><KeyRound className="h-3.5 w-3.5 text-emeraldBrand" /> Rotate credentials</span>
                    <span className="text-[10px] text-charcoal/50">{showRotate ? 'Hide' : 'Open'}</span>
                  </button>
                  {showRotate && (
                    <div className="mt-3 space-y-3">
                      <p className="text-[10px] leading-relaxed text-charcoal/55">
                        Secret version increases by one and the integration must pass a new connection test before its new
                        credentials are used.
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        {selected.fields
                          .filter((f) => f.secret)
                          .map((field) => (
                            <label key={field.key} className="block">
                              <span className="text-[11px] font-bold text-charcoal/70">New {field.label}</span>
                              <input
                                type="password"
                                value={rotateDraft[field.key] || ''}
                                onChange={(e) => setRotateDraft((p) => ({ ...p, [field.key]: e.target.value }))}
                                placeholder="Enter new secret value"
                                autoComplete="new-password"
                                className="mt-1 w-full rounded-xl border border-emerald-950/10 bg-white px-3 py-2.5 text-xs font-semibold outline-none focus:border-emeraldBrand"
                              />
                            </label>
                          ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => rotateSecret(selected)}
                        disabled={busy === `rotate-${selected.provider}`}
                        className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-extrabold text-amber-900 disabled:opacity-50"
                      >
                        {busy === `rotate-${selected.provider}` ? 'Rotating…' : 'Rotate secret now'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-emerald-950/[0.06] px-5 py-4">
              <button type="button" onClick={() => setSelectedId(null)} className="btn-ghost !rounded-xl !px-4 !py-2.5 !text-xs">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => testProvider(selected, { modal: true })}
                disabled={Boolean(busy)}
                className="rounded-xl border border-emeraldBrand/30 px-4 py-2.5 text-xs font-bold text-emeraldBrand disabled:opacity-50"
              >
                {busy === `test-${selected.provider}` ? 'Testing…' : 'Test Connection'}
              </button>
              <button
                type="button"
                onClick={() => saveAndActivate(selected, true)}
                disabled={Boolean(busy)}
                className="btn-primary !rounded-xl !px-4 !py-2.5 !text-xs disabled:opacity-50"
              >
                {busy === `save-${selected.provider}` || busy === `activate-${selected.provider}` ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save & Activate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StatusPill({ outcome }: { outcome: string }) {
  const cls =
    outcome === 'success'
      ? 'bg-emerald-100 text-emerald-800'
      : outcome === 'failure'
        ? 'bg-rose-100 text-rose-700'
        : 'bg-slate-100 text-slate-600';
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${cls}`}>{outcome}</span>;
}

export default AdminIntegrationCenter;
