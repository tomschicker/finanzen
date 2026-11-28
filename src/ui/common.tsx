import type { ReactNode } from 'react';
import { formatEUR } from '../logic/money';
import { card } from './styles';
import type { Cents } from '../types';

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`${card} ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h2 className="font-semibold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Betrag mit Farbe: Einnahmen grün, Ausgaben rot. */
export function Money({ cents, kind, signed, className = '' }: { cents: Cents; kind?: 'income' | 'expense' | 'transfer' | 'auto'; signed?: boolean; className?: string }) {
  let value = cents;
  let color = '';
  if (kind === 'income') color = 'text-emerald-600 dark:text-emerald-400';
  if (kind === 'expense') {
    color = 'text-slate-900 dark:text-slate-100';
    value = -cents;
  }
  if (kind === 'auto') color = cents < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400';
  return <span className={`tabular whitespace-nowrap ${color} ${className}`}>{formatEUR(value, { signed: signed ?? (kind === 'income' || kind === 'expense') })}</span>;
}

export function budgetColor(ratio: number): 'green' | 'orange' | 'red' {
  if (ratio > 1) return 'red';
  if (ratio >= 0.8) return 'orange';
  return 'green';
}

const BAR = { green: 'bg-emerald-500', orange: 'bg-amber-500', red: 'bg-red-500' };

export function ProgressBar({ ratio, label }: { ratio: number; label?: string }) {
  const color = budgetColor(ratio);
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-label={label}
      aria-valuenow={Math.round(ratio * 100)} aria-valuemin={0} aria-valuemax={100} data-color={color}>
      <div className={`h-full rounded-full ${BAR[color]}`} style={{ width: `${Math.min(100, Math.max(2, ratio * 100))}%` }} />
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
      {icon && <div className="text-slate-400">{icon}</div>}
      <p className="font-medium">{title}</p>
      {children && <div className="text-sm text-slate-500 dark:text-slate-400">{children}</div>}
    </div>
  );
}

export function Field({ label: text, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">{text}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}
