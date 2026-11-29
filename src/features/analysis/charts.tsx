import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { Money } from '../../ui/common';
import { btnGhost } from '../../ui/styles';
import { formatEUR } from '../../logic/money';
import { formatMonthShortDE } from '../../logic/dates';
import type { CashflowMonth } from '../../logic/stats';
import type { WaterfallStep } from './waterfall';
import type { Category, Cents } from '../../types';

export const GRID = 'rgb(148 163 184 / 0.25)';
export const AXIS = { fontSize: 11, fill: 'rgb(100 116 139)' };
const compact = new Intl.NumberFormat('de-DE', { notation: 'compact', maximumFractionDigits: 1 });
export const euroTick = (v: number) => `${compact.format(v)} €`;
export const tooltipStyle = { borderRadius: 12, border: '1px solid rgb(226 232 240)', fontSize: 12 };
const eur = (v: number) => formatEUR(Math.round(v * 100));

/** Donut der Ausgaben je Kategorie mit Drill-down in Unterkategorien. */
export function CategoryDonut({ rows, categories }: {
  rows: (parent: string | null) => { categoryId: string | null; amount: Cents }[];
  categories: Category[];
}) {
  const [parent, setParent] = useState<string | null>(null);
  const cat = new Map(categories.map((c) => [c.id, c]));
  const data = rows(parent).filter((r) => r.amount > 0);
  const total = data.reduce((s, r) => s + r.amount, 0);
  const hasChildren = (id: string | null) => !!id && categories.some((c) => c.parentId === id);
  return (
    <div>
      {parent && (
        <button type="button" className={`${btnGhost} -ml-3 mb-1 text-sm`} onClick={() => setParent(null)}>
          <ArrowLeft size={16} /> Zurück · {cat.get(parent)?.name}
        </button>
      )}
      <div className="grid items-center gap-4 md:grid-cols-[14rem_1fr]">
        <div className="relative mx-auto h-56 w-56">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="amount" nameKey="categoryId" innerRadius="62%" outerRadius="100%" paddingAngle={1} stroke="none" isAnimationActive={false}
                onClick={(d: { categoryId: string | null }) => hasChildren(d.categoryId) && setParent(d.categoryId)}>
                {data.map((r) => <Cell key={r.categoryId ?? 'none'} fill={r.categoryId ? cat.get(r.categoryId)?.color ?? '#94a3b8' : '#94a3b8'} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xs text-slate-500">Summe</span>
            <span className="tabular text-lg font-bold">{formatEUR(total)}</span>
          </div>
        </div>
        <ul className="grid gap-1.5 text-sm">
          {data.map((r) => {
            const c = r.categoryId ? cat.get(r.categoryId) : undefined;
            const drill = hasChildren(r.categoryId);
            return (
              <li key={r.categoryId ?? 'none'}>
                <button type="button" disabled={!drill} onClick={() => setParent(r.categoryId)}
                  className="flex w-full items-center gap-2 rounded-lg px-1 py-1 text-left enabled:hover:bg-slate-50 dark:enabled:hover:bg-slate-800">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: c?.color ?? '#94a3b8' }} />
                  <span className="flex-1 truncate">{c?.name ?? 'Ohne Kategorie'}{drill && <span className="text-slate-400"> ›</span>}</span>
                  <span className="w-12 text-right text-slate-500 tabular">{total ? Math.round((r.amount / total) * 100) : 0} %</span>
                  <Money cents={r.amount} className="w-24 text-right" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** Einnahmen vs. Ausgaben je Monat plus Sparquote. */
export function IncomeExpenseBars({ months }: { months: CashflowMonth[] }) {
  const data = months.map((m) => ({
    label: formatMonthShortDE(m.month),
    Einnahmen: m.income / 100,
    Ausgaben: (m.fixed + m.variable) / 100,
    Sparquote: m.income > 0 ? Math.round((m.surplus / m.income) * 100) : null,
  }));
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis yAxisId="eur" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={euroTick} width={56} />
          <YAxis yAxisId="pct" orientation="right" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(v) => `${v} %`} width={40} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number, name: string) => (name === 'Sparquote' ? [`${v} %`, name] : [eur(v), name])} />
          <Bar yAxisId="eur" dataKey="Einnahmen" fill="#059669" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
          <Bar yAxisId="eur" dataKey="Ausgaben" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
          <Line yAxisId="pct" dataKey="Sparquote" stroke="#2563eb" strokeWidth={2} dot={{ r: 2 }} connectNulls isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Wasserfall: wie aus den Einnahmen der Überschuss wird. */
export function CashflowWaterfall({ steps }: { steps: WaterfallStep[] }) {
  const data = steps.map((s) => ({
    label: s.label,
    base: Math.min(s.start, s.end) / 100,
    value: Math.abs(s.end - s.start) / 100,
    type: s.type,
    negative: s.type === 'total' && s.end < 0,
    raw: s.end - s.start,
  }));
  const color = (d: (typeof data)[number]) => (d.type === 'income' ? '#059669' : d.type === 'total' ? (d.negative ? '#dc2626' : '#2563eb') : '#f43f5e');
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={{ ...AXIS, fontSize: 10 }} tickLine={false} axisLine={false} interval={0} angle={-30} textAnchor="end" height={56} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={euroTick} width={56} />
          <Tooltip contentStyle={tooltipStyle} formatter={(_v, _n, p) => [formatEUR((p.payload as { raw: number }).raw, { signed: true }), (p.payload as { label: string }).label]} />
          <Bar dataKey="base" stackId="w" fill="transparent" isAnimationActive={false} />
          <Bar dataKey="value" stackId="w" radius={[4, 4, 4, 4]} isAnimationActive={false}>
            {data.map((d) => <Cell key={d.label} fill={color(d)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Verlauf einer Kategorie über die Monate. */
export function CategoryTrend({ data, color }: { data: { label: string; amount: number }[]; color: string }) {
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={euroTick} width={56} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [eur(v), 'Ausgaben']} />
          <Bar dataKey="amount" fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
