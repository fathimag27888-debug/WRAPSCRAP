'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, KeyRound, Loader2 } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { AuthAlert, AuthLayout } from '../../components/AuthLayout';

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (identifier.trim().length < 3) {
      setError('Enter your registered email address or mobile number.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/v1/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      setSuccess(res.message || 'If an account matches, a reset link has been sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start password reset.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="We will email you a secure link to set a new password. The link expires in 15 minutes."
    >
      <div className="space-y-3">
        {error && <AuthAlert kind="error">{error}</AuthAlert>}
        {success && <AuthAlert kind="success">{success}</AuthAlert>}
      </div>
      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <div>
          <label className="text-xs font-bold text-charcoal/75">Registered email or mobile number</label>
          <input
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="you@example.com or +919845000022"
            className="input mt-1.5"
          />
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full disabled:opacity-60">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          {loading ? 'Sending reset link…' : 'Send reset link'}
        </button>
      </form>
      <p className="mt-6 text-center text-xs text-slate-500">
        <Link href="/login" className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
