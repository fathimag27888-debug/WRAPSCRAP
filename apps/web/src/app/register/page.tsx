'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Building2, Eye, EyeOff, Factory, Home, Loader2, Truck } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../components/Providers';
import { AuthAlert, AuthLayout } from '../../components/AuthLayout';
import type { AuthUserDTO } from '@wrapscrap/shared-types';

const ROLES = [
  { value: 'CUSTOMER', label: 'Customer / Household', desc: 'Book doorstep pickups', icon: Home },
  { value: 'COLLECTOR', label: 'Collector', desc: 'Pickup partner portal', icon: Truck },
  { value: 'RECYCLER', label: 'Recycler', desc: 'Recycling business', icon: Factory },
  { value: 'CORPORATE', label: 'Corporate', desc: 'Institutional customer', icon: Building2 },
] as const;

const CITIES = [
  { value: 'MYSURU', label: 'Mysuru' },
  { value: 'BENGALURU', label: 'Bengaluru' },
  { value: 'MANGALURU', label: 'Mangaluru' },
];

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    role: 'CUSTOMER',
    cityCode: 'MYSURU',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState<{ role: string; verifySent: boolean } | null>(null);

  function goToDashboard(role: string) {
    if (role === 'COLLECTOR') router.push('/collector');
    else if (role === 'RECYCLER') router.push('/recycler');
    else if (role === 'ADMIN' || role === 'SUPER_ADMIN' || role === 'OPS_ADMIN') router.push('/admin');
    else router.push('/customer');
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const digits = form.phone.replace(/\D/g, '');
    if (form.name.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    if (digits.length < 10) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError('Enter a valid email address or leave it blank.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{
        accessToken: string;
        refreshToken: string;
        user: AuthUserDTO;
        emailVerificationSent?: boolean;
      }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({ ...form, email: form.email.trim() || undefined }),
      });
      setSession(res.accessToken, res.refreshToken, res.user);
      if (res.emailVerificationSent) {
        setPending({ role: res.user.role, verifySent: true });
        setSuccess('Account created. We sent a verification link to your email. You can verify it now or later from your account.');
        return;
      }
      setSuccess('Account created. Opening your dashboard…');
      goToDashboard(res.user.role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed. Try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title={pending ? 'Check your inbox' : 'Create your WRAPSCRAP account'}
      subtitle={pending ? 'Your account is ready. Verify your email to secure it.' : 'Choose your role. Each role opens its own secure dashboard.'}
      wide
    >
      <div className="space-y-3">
        {error && <AuthAlert kind="error">{error}</AuthAlert>}
        {success && <AuthAlert kind="success">{success}</AuthAlert>}
      </div>

      {pending ? (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl bg-softBg p-4 text-xs leading-relaxed text-charcoal/70">
            <div className="font-extrabold text-ink">Email verification sent</div>
            <p className="mt-1">
              Open the link in your email to verify your address. The link expires in 24 hours. If email delivery is not
              active, ask an administrator to configure Brevo email in the Integration Center.
            </p>
          </div>
          <button type="button" onClick={() => goToDashboard(pending.role)} className="btn-primary w-full">
            Continue to my dashboard <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <div className="text-xs font-bold text-charcoal/75">Account type</div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {ROLES.map((r) => {
                const Icon = r.icon;
                const active = form.role === r.value;
                return (
                  <button
                    key={r.value}
                    type="button"
                    onClick={() => setForm({ ...form, role: r.value })}
                    className={`flex items-start gap-2 rounded-2xl border p-2.5 text-left transition ${
                      active
                        ? 'border-emeraldBrand bg-emeraldBrand/[0.06] ring-2 ring-emeraldBrand/15'
                        : 'border-emerald-950/10 bg-white hover:border-emeraldBrand/30'
                    }`}
                  >
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-emeraldBrand' : 'text-charcoal/45'}`} />
                    <span>
                      <span className="block text-[11px] font-extrabold text-ink">{r.label}</span>
                      <span className="block text-[10px] text-charcoal/50">{r.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[10px] text-charcoal/45">
              Administrator roles cannot be chosen at sign-up. They are assigned by an authorised Super Admin.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-charcoal/75">Full name / contact person</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ananya Rao"
                className="input mt-1.5"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal/75">Mobile number</label>
              <input
                required
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98450 00022"
                className="input mt-1.5"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-charcoal/75">Email address (optional, for verification & invoices)</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
              className="input mt-1.5"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-bold text-charcoal/75">Password</label>
              <div className="relative mt-1.5">
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  minLength={8}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="At least 8 characters"
                  className="input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-charcoal/45 hover:text-emeraldBrand"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-charcoal/75">City</label>
              <select
                value={form.cityCode}
                onChange={(e) => setForm({ ...form, cityCode: e.target.value })}
                className="input mt-1.5"
              >
                {CITIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-xs text-slate-500">
        Already registered?{' '}
        <Link href="/login" className="font-bold text-emerald-700 hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
