'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  Factory,
  Home,
  KeyRound,
  Loader2,
  MessageSquareText,
  Settings,
  ShieldCheck,
  Smartphone,
  Truck,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../components/Providers';
import { AuthAlert, AuthLayout } from '../../components/AuthLayout';
import type { AuthUserDTO, UserRole } from '@wrapscrap/shared-types';

const ROLES: Array<{ value: UserRole; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }> = [
  { value: 'CUSTOMER', label: 'Customer', desc: 'Household pickups', icon: Home },
  { value: 'COLLECTOR', label: 'Collector', desc: 'Pickup partner', icon: Truck },
  { value: 'RECYCLER', label: 'Recycler', desc: 'Recycling business', icon: Factory },
  { value: 'CORPORATE', label: 'Corporate', desc: 'Institutional buyer', icon: Building2 },
  { value: 'SUPER_ADMIN', label: 'Super Admin', desc: 'Full platform control', icon: ShieldCheck },
  { value: 'OPS_ADMIN', label: 'Ops Admin', desc: 'Daily operations', icon: Settings },
];

const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN', 'OPS_ADMIN'];

type LoginResult = {
  mfaRequired?: boolean;
  accessToken?: string;
  refreshToken?: string;
  user?: AuthUserDTO;
  identifier?: string;
  role?: UserRole;
  delivery?: string;
  devOtp?: string;
  expiresInSeconds?: number;
};

type OtpInfo = {
  delivery: 'sms' | 'email' | 'dev';
  devOtp?: string | null;
  resendCooldownSeconds?: number;
};

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [mode, setMode] = useState<'password' | 'otp'>('password');
  const [role, setRole] = useState<UserRole>('CUSTOMER');
  const [identifier, setIdentifier] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpInfo, setOtpInfo] = useState<OtpInfo | null>(null);
  const [mfa, setMfa] = useState<{ identifier: string; role: string } | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  function redirectByRole(r: string) {
    const next = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('next') : null;
    if (next && next.startsWith('/')) router.push(next);
    else if (ADMIN_ROLES.includes(r)) router.push('/admin');
    else if (r === 'COLLECTOR') router.push('/collector');
    else if (r === 'RECYCLER') router.push('/recycler');
    else router.push('/customer');
  }

  function finishLogin(res: { accessToken?: string; refreshToken?: string; user?: AuthUserDTO }) {
    if (!res.accessToken || !res.refreshToken || !res.user) {
      setError('The server did not return a valid session.');
      return;
    }
    setSession(res.accessToken, res.refreshToken, res.user);
    setSuccess('Signed in. Opening your dashboard…');
    redirectByRole(res.user.role);
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const id = identifier.trim();
    if (id.length < 3) {
      setError('Enter your registered mobile number or email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setLoading('password');
    try {
      const res = await apiFetch<LoginResult>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: id, password }),
      });
      if (res.mfaRequired) {
        setMfa({ identifier: res.identifier || id, role: res.role || 'ADMIN' });
        setOtp('');
        setOtpInfo({
          delivery: (res.delivery as OtpInfo['delivery']) || 'email',
          devOtp: res.devOtp || null,
          resendCooldownSeconds: 30,
        });
        setCooldown(30);
        setSuccess('Two-factor verification is required. Enter the 6-digit code we sent you.');
        return;
      }
      finishLogin(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed. Try again.');
    } finally {
      setLoading(null);
    }
  }

  async function handleSendOtp(e?: React.FormEvent) {
    e?.preventDefault();
    setError(null);
    setSuccess(null);
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setLoading('send-otp');
    try {
      const res = await apiFetch<{
        delivery: 'sms' | 'email' | 'dev';
        devOtp?: string;
        expiresInSeconds: number;
        resendCooldownSeconds: number;
      }>('/api/v1/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ phone, role }),
      });
      setOtpInfo({ delivery: res.delivery, devOtp: res.devOtp || null, resendCooldownSeconds: res.resendCooldownSeconds });
      setOtpSent(true);
      setOtp('');
      setCooldown(res.resendCooldownSeconds || 30);
      setSuccess(
        res.delivery === 'sms'
          ? 'A 6-digit OTP was sent by SMS.'
          : res.delivery === 'email'
            ? 'A 6-digit OTP was sent to your registered email.'
            : 'Development mode: use the OTP shown below.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send OTP.');
    } finally {
      setLoading(null);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit OTP.');
      return;
    }
    setLoading('verify-otp');
    try {
      const res = await apiFetch<LoginResult>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone, otp: otp.trim(), role }),
      });
      finishLogin(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setLoading(null);
    }
  }

  async function handleVerifyMfa(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    setLoading('mfa');
    try {
      const res = await apiFetch<LoginResult>('/api/v1/auth/mfa/verify', {
        method: 'POST',
        body: JSON.stringify({ identifier: mfa!.identifier, otp: otp.trim() }),
      });
      finishLogin(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(null);
    }
  }

  const otpBox = (onSubmit: (e: React.FormEvent) => void, buttonLabel: string, busyKey: string, onResend?: () => void) => (
    <form onSubmit={onSubmit} className="mt-4 space-y-3">
      {otpInfo?.devOtp && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          Development OTP: <span className="font-mono text-sm font-extrabold">{otpInfo.devOtp}</span>
        </div>
      )}
      <div>
        <label className="text-xs font-bold text-charcoal/75">6-digit verification code</label>
        <input
          inputMode="numeric"
          maxLength={6}
          required
          autoFocus
          placeholder="••••••"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
          className="input mt-1.5 text-center font-mono text-xl font-extrabold tracking-[0.4em]"
        />
      </div>
      <button type="submit" disabled={Boolean(loading)} className="btn-primary w-full disabled:opacity-60">
        {loading === busyKey ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
        {loading === busyKey ? 'Verifying…' : buttonLabel}
      </button>
      {onResend && (
        <button
          type="button"
          onClick={onResend}
          disabled={cooldown > 0 || Boolean(loading)}
          className="w-full text-center text-xs font-bold text-emeraldBrand disabled:text-charcoal/40"
        >
          {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
        </button>
      )}
    </form>
  );

  return (
    <AuthLayout
      title={mfa ? 'Two-factor verification' : 'Welcome back to WRAPSCRAP'}
      subtitle={
        mfa
          ? 'Your administrator account is protected with an extra verification step.'
          : 'Sign in with your password or a one-time code on your mobile.'
      }
      wide
    >
      <div className="space-y-3">
        {error && <AuthAlert kind="error">{error}</AuthAlert>}
        {success && <AuthAlert kind="success">{success}</AuthAlert>}
      </div>

      {mfa ? (
        <div className="mt-4">
          <div className="rounded-2xl bg-softBg px-4 py-3 text-xs text-charcoal/70">
            <span className="font-bold text-ink">{mfa.role.replace(/_/g, ' ')}</span> · code sent to{' '}
            <span className="font-semibold">{mfa.identifier}</span> via {otpInfo?.delivery === 'sms' ? 'SMS' : 'email'}
          </div>
          {otpBox(
            handleVerifyMfa,
            'Verify & sign in',
            'mfa',
            () => {
              setMfa(null);
              setOtp('');
              setMode('password');
              setSuccess(null);
            },
          )}
          <button
            type="button"
            onClick={() => {
              setMfa(null);
              setOtp('');
              setError(null);
              setSuccess(null);
            }}
            className="mt-3 w-full text-center text-xs font-bold text-charcoal/55 hover:text-emeraldBrand"
          >
            ← Back to sign in
          </button>
        </div>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setMode('password');
                setError(null);
                setSuccess(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 transition ${
                mode === 'password' ? 'bg-white text-ink shadow-sm' : 'text-slate-500'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" /> Password
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('otp');
                setError(null);
                setSuccess(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 transition ${
                mode === 'otp' ? 'bg-white text-ink shadow-sm' : 'text-slate-500'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Mobile OTP
            </button>
          </div>

          {mode === 'otp' && (
            <div className="mt-5">
              <div className="text-xs font-bold text-charcoal/75">Choose your portal</div>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {ROLES.map((r) => {
                  const Icon = r.icon;
                  const active = role === r.value;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => {
                        setRole(r.value);
                        setOtpSent(false);
                        setOtpInfo(null);
                        setSuccess(null);
                        setError(null);
                      }}
                      className={`rounded-2xl border p-2.5 text-left transition ${
                        active
                          ? 'border-emeraldBrand bg-emeraldBrand/[0.06] ring-2 ring-emeraldBrand/15'
                          : 'border-emerald-950/10 bg-white hover:border-emeraldBrand/30'
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${active ? 'text-emeraldBrand' : 'text-charcoal/45'}`} />
                      <div className="mt-1.5 text-[11px] font-extrabold text-ink">{r.label}</div>
                      <div className="text-[10px] text-charcoal/50">{r.desc}</div>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-charcoal/45">
                Admin portals accept only allowlisted mobile numbers. Permissions are verified by the backend.
              </p>

              {!otpSent ? (
                <form onSubmit={handleSendOtp} className="mt-4 space-y-3">
                  <div>
                    <label className="text-xs font-bold text-charcoal/75">Mobile number</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98450 00022"
                      className="input mt-1.5"
                    />
                  </div>
                  <button type="submit" disabled={Boolean(loading)} className="btn-primary w-full disabled:opacity-60">
                    {loading === 'send-otp' ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquareText className="h-4 w-4" />}
                    {loading === 'send-otp' ? 'Sending OTP…' : 'Send 6-digit OTP'}
                  </button>
                </form>
              ) : (
                <div className="mt-4">
                  <div className="flex items-center justify-between rounded-2xl bg-softBg px-3.5 py-2.5 text-xs text-charcoal/70">
                    <span>
                      Code sent to <span className="font-bold text-ink">{phone}</span>
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold text-emeraldBrand">
                      {role.replace(/_/g, ' ')}
                    </span>
                  </div>
                  {otpBox(handleVerifyOtp, 'Verify & continue', 'verify-otp', handleSendOtp)}
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtp('');
                      setOtpInfo(null);
                      setSuccess(null);
                      setError(null);
                    }}
                    className="mt-3 w-full text-center text-xs font-bold text-charcoal/55 hover:text-emeraldBrand"
                  >
                    Change number or portal
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'password' && (
            <form onSubmit={handlePasswordLogin} className="mt-5 space-y-3.5">
              <div>
                <label className="text-xs font-bold text-charcoal/75">Mobile number or email</label>
                <input
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="+919845000022 or you@example.com"
                  className="input mt-1.5"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-charcoal/75">Password</label>
                  <Link href="/forgot-password" className="text-[11px] font-bold text-emeraldBrand hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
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
              <button type="submit" disabled={Boolean(loading)} className="btn-primary w-full disabled:opacity-60">
                {loading === 'password' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {loading === 'password' ? 'Signing in…' : 'Sign in securely'}
              </button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-slate-500">
            New to WRAPSCRAP?{' '}
            <Link href="/register" className="font-bold text-emerald-700 hover:underline">
              Create an account
            </Link>
          </p>
        </>
      )}
    </AuthLayout>
  );
}
