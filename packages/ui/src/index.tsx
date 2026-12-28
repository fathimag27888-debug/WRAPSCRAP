import React from 'react';
import { Recycle, Leaf } from 'lucide-react';
import { formatINR } from '@wrapscrap/config';

export function WrapscrapLogo({ subtitle }: { subtitle?: string }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm shadow-emerald-900/20">
        <Recycle className="h-5 w-5" />
      </div>
      <div className="leading-tight">
        <div className="flex items-center gap-1.5">
          <span className="text-lg font-extrabold tracking-tight text-slate-900">WRAPSCRAP</span>
          <span className="inline-flex items-center gap-0.5 rounded-full bg-lime-300 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-950">
            <Leaf className="h-2.5 w-2.5" />
            ECO
          </span>
        </div>
        {subtitle && <p className="text-[11px] font-medium text-slate-500">{subtitle}</p>}
      </div>
    </div>
  );
}

const BADGE_STYLES: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  SEARCHING_COLLECTOR: 'bg-sky-100 text-sky-800 border-sky-200',
  ASSIGNED: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  ACCEPTED: 'bg-blue-100 text-blue-800 border-blue-200',
  EN_ROUTE: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  ARRIVED: 'bg-violet-100 text-violet-800 border-violet-200',
  INSPECTING: 'bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200',
  AWAITING_APPROVAL: 'bg-orange-100 text-orange-800 border-orange-200',
  COMPLETED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CANCELLED: 'bg-rose-100 text-rose-800 border-rose-200',
  DISPUTED: 'bg-red-100 text-red-800 border-red-200',
  FAILED: 'bg-slate-200 text-slate-700 border-slate-300',
  APPROVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  REJECTED: 'bg-rose-100 text-rose-800 border-rose-200',
  SUSPENDED: 'bg-slate-200 text-slate-700 border-slate-300',
  AVAILABLE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  RESERVED: 'bg-amber-100 text-amber-800 border-amber-200',
  SOLD: 'bg-slate-200 text-slate-700 border-slate-300',
  SENT: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CAPTURED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  ISSUED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CREATED: 'bg-sky-100 text-sky-800 border-sky-200',
  SKIPPED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function StatusBadge({ status }: { status: string }) {
  const cls = BADGE_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${cls}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        {icon}
      </div>
      <div className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">{value}</div>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function Money({ amount, className = '' }: { amount: number; className?: string }) {
  return <span className={className}>{formatINR(amount)}</span>;
}
