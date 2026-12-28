'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2, MailCheck, XCircle } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { AuthAlert, AuthLayout } from '../../components/AuthLayout';

export default function VerifyEmailPage() {
  const [state, setState] = useState<'loading' | 'done' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address…');

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    if (!token) {
      setState('error');
      setMessage('This verification link is incomplete.');
      return;
    }
    apiFetch<{ message: string }>('/api/v1/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        setState('done');
        setMessage(res.message || 'Email verified successfully.');
      })
      .catch((err) => {
        setState('error');
        setMessage(err instanceof Error ? err.message : 'Verification failed.');
      });
  }, []);

  return (
    <AuthLayout title="Email verification" subtitle="Confirm your email address for your WRAPSCRAP account.">
      {state === 'loading' && (
        <div className="flex items-center gap-3 rounded-2xl bg-softBg p-4 text-sm font-semibold text-charcoal/70">
          <Loader2 className="h-5 w-5 animate-spin text-emeraldBrand" /> {message}
        </div>
      )}
      {state === 'done' && (
        <div className="space-y-4">
          <AuthAlert kind="success">{message}</AuthAlert>
          <Link href="/login" className="btn-primary w-full">
            <CheckCircle2 className="h-4 w-4" /> Continue to sign in
          </Link>
        </div>
      )}
      {state === 'error' && (
        <div className="space-y-4">
          <AuthAlert kind="error">{message}</AuthAlert>
          <Link href="/login" className="btn-ghost w-full">
            <XCircle className="h-4 w-4" /> Back to sign in
          </Link>
          <p className="text-center text-[11px] text-charcoal/50">
            <MailCheck className="mr-1 inline h-3.5 w-3.5" /> Sign in and use “Resend verification” from your account.
          </p>
        </div>
      )}
    </AuthLayout>
  );
}
