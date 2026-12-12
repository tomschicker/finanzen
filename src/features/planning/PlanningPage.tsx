import { useMemo, useState } from 'react';
import { Info, RotateCcw } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, PageHeader } from '../../ui/common';
import { btnGhost, segment, segmentWrap } from '../../ui/styles';
import { useList, useSettings } from '../../data/repo';
import { formatMonthDE, formatMonthShortDE, todayISO } from '../../logic/dates';
import { formatEUR } from '../../logic/money';
import { forecast, type WhatIf } from '../../logic/forecast';
import { monthlyEquivalent } from '../../logic/recurrence';
import { AXIS, GRID, euroTick, tooltipStyle } from '../analysis/charts';
import { Investments } from './Investments';
import { personalRecurrings } from '../../logic/accounts';

const HORIZONS = [
  { months: 12, label: '1 Jahr' },
  { months: 24, label: '2 Jahre' },
  { months: 36, label: '3 Jahre' },
  { months: 60, label: '5 Jahre' },
];

const NO_WHATIF: WhatIf = { removedRecurringIds: [], incomeDeltaMonthly: 0, contributionDeltaMonthly: 0 };

export default function PlanningPage() {
  const accounts = useList('accounts');
  const txs = useList('transactions');
  const recurrings = useList('recurrings');
  const budgets = useList('budgets') ?? [];
  const categories = useList('categories') ?? [];
  const investments = useList('investments');
  const settings = useSettings();
  const [months, setMonths] = useState(12);
  const [w, setW] = useState<WhatIf>(NO_WHATIF);

  const ready = accounts && txs && recurrings && investments && settings;
  const input = ready ? { accounts, txs, recurrings, budgets, categories, investments, today: todayISO(), avgMonths: settings.forecastAvgMonths } : null;
  const base = useMemo(() => (input ? forecast(input, months) : []), [input && JSON.stringify([accounts, txs, recurrings, budgets, investments, settings]), months]); // eslint-disable-line react-hooks/exhaustive-deps
  const active = w.removedRecurringIds.length > 0 || w.incomeDeltaMonthly !== 0 || w.contributionDeltaMonthly !== 0;
  const scenario = input && active ? forecast(input, months, w) : base;

  if (!ready) return null;

  const data = base.map((p, i) => ({
    label: formatMonthShortDE(p.month),
    month: p.month,
    Kontostand: p.balance / 100,
    Vermögen: p.netWorth / 100,
    ...(active ? { 'Kontostand (Szenario)': scenario[i].balance / 100, 'Vermögen (Szenario)': scenario[i].netWorth / 100 } : {}),
  }));
  const last = base.length - 1;
  const diff = active ? scenario[last].balance - base[last].balance : 0;
  const horizonLabel = HORIZONS.find((h) => h.months === months)!.label;
  const expenseFixed = personalRecurrings(recurrings, accounts).filter((r) => r.kind === 'expense').sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a));
  const toggle = (id: string) =>
    setW((s) => ({ ...s, removedRecurringIds: s.removedRecurringIds.includes(id) ? s.removedRecurringIds.filter((x) => x !== id) : [...s.removedRecurringIds, id] }));

  return (
    <>
      <PageHeader title="Planung" subtitle="Wohin entwickeln sich Kontostand und Vermögen?" />

      <Card className="mb-4">
        <div className={`${segmentWrap} mb-3`}>
          {HORIZONS.map((h) => (
            <button key={h.months} type="button" className={segment(months === h.months)} aria-pressed={months === h.months} onClick={() => setMonths(h.months)}>{h.label}</button>
          ))}
        </div>
        {!base[0]?.hasEnoughData && (
          <p className="mb-3 flex items-start gap-2 rounded-xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200">
            <Info size={18} className="mt-0.5 shrink-0" />
            Noch zu wenig Daten – die Prognose wird mit der Zeit genauer. Bisher fließen nur Kontostand und Fixposten ein.
          </p>
        )}
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={euroTick} width={60} />
              <Tooltip contentStyle={tooltipStyle} labelFormatter={(_, p) => (p?.[0] ? formatMonthDE(p[0].payload.month) : '')}
                formatter={(v: number, name: string) => [formatEUR(Math.round(v * 100)), name]} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line dataKey="Kontostand" stroke="#2563eb" strokeWidth={2} dot={false} strokeDasharray={active ? '5 4' : undefined} isAnimationActive={false} />
              <Line dataKey="Vermögen" stroke="#0d9488" strokeWidth={2} dot={false} strokeDasharray={active ? '5 4' : undefined} isAnimationActive={false} />
              {active && <Line dataKey="Kontostand (Szenario)" stroke="#2563eb" strokeWidth={2.5} dot={false} isAnimationActive={false} />}
              {active && <Line dataKey="Vermögen (Szenario)" stroke="#0d9488" strokeWidth={2.5} dot={false} isAnimationActive={false} />}
            </LineChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-sm text-slate-500">
          In {horizonLabel}: Kontostand ca. <strong className="text-slate-900 dark:text-slate-100">{formatEUR(scenario[last].balance)}</strong>,
          Vermögen ca. <strong className="text-slate-900 dark:text-slate-100">{formatEUR(scenario[last].netWorth)}</strong>.
        </p>
      </Card>

      <Card className="mb-4" title="Was wäre wenn …?" action={active && <button type="button" className={btnGhost} onClick={() => setW(NO_WHATIF)}><RotateCcw size={16} /> Zurücksetzen</button>}>
        <div className="grid gap-5 md:grid-cols-2">
          <div>
            <p className="mb-2 text-sm font-medium">Fixkosten (abwählen = kündigen)</p>
            {expenseFixed.length === 0 ? <p className="text-sm text-slate-500">Noch keine Fixkosten angelegt.</p> : (
              <ul className="grid max-h-64 gap-1 overflow-y-auto pr-1">
                {expenseFixed.map((r) => (
                  <li key={r.id}>
                    <label className="flex min-h-[40px] items-center gap-3 rounded-lg px-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                      <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={!w.removedRecurringIds.includes(r.id)} onChange={() => toggle(r.id)} aria-label={r.name} />
                      <span className={`flex-1 ${w.removedRecurringIds.includes(r.id) ? 'text-slate-400 line-through' : ''}`}>{r.name}</span>
                      <span className="tabular text-slate-500">{formatEUR(monthlyEquivalent(r))} / Mon.</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="grid content-start gap-5">
            <label className="block">
              <span className="mb-1 flex justify-between text-sm font-medium"><span>Einkommen pro Monat</span><span className="tabular">{formatEUR(w.incomeDeltaMonthly, { signed: true })}</span></span>
              <input type="range" min={-100000} max={100000} step={5000} value={w.incomeDeltaMonthly} className="w-full accent-brand-700"
                onChange={(e) => setW((s) => ({ ...s, incomeDeltaMonthly: Number(e.target.value) }))} aria-label="Einkommen pro Monat ändern" />
            </label>
            <label className="block">
              <span className="mb-1 flex justify-between text-sm font-medium"><span>Zusätzliche Sparrate pro Monat</span><span className="tabular">{formatEUR(w.contributionDeltaMonthly, { signed: true })}</span></span>
              <input type="range" min={-50000} max={100000} step={2500} value={w.contributionDeltaMonthly} className="w-full accent-brand-700"
                onChange={(e) => setW((s) => ({ ...s, contributionDeltaMonthly: Number(e.target.value) }))} aria-label="Sparrate ändern" />
            </label>
            {active && (
              <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-800 dark:bg-brand-800/30 dark:text-brand-100" data-testid="whatif-diff">
                Unterschied beim Kontostand nach {horizonLabel}: <strong>{formatEUR(diff, { signed: true })}</strong>
                {w.contributionDeltaMonthly !== 0 && <> · beim Vermögen: <strong>{formatEUR(scenario[last].netWorth - base[last].netWorth, { signed: true })}</strong></>}
              </p>
            )}
          </div>
        </div>
      </Card>

      <Investments investments={investments} />
    </>
  );
}
