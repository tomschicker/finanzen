import { useState } from 'react';
import { ChevronRight, Pencil, PiggyBank, Plus } from 'lucide-react';
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, EmptyState, Money } from '../../ui/common';
import { Sheet } from '../../ui/Sheet';
import { AmountInput } from '../../ui/AmountInput';
import { btnPrimary, btnSecondary, input } from '../../ui/styles';
import { formatDateDE, todayISO } from '../../logic/dates';
import { formatEUR, parseAmount } from '../../logic/money';
import { monthsToGoal, projectInvestment } from '../../logic/invest';
import { AXIS, GRID, euroTick, tooltipStyle } from '../analysis/charts';
import { InvestmentForm, INVESTMENT_TYPE_LABEL } from './InvestmentForm';
import { addValueToHistory } from './investmentActions';
import type { Investment } from '../../types';

function durationLabel(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} ${y === 1 ? 'Jahr' : 'Jahren'}` : '', m ? `${m} ${m === 1 ? 'Monat' : 'Monaten'}` : ''].filter(Boolean).join(' ') || 'sofort';
}

function InvestmentFan({ inv, years }: { inv: Investment; years: number }) {
  const months = years * 12;
  const p = projectInvestment(inv, months, 'pessimistic');
  const e = projectInvestment(inv, months, 'expected');
  const o = projectInvestment(inv, months, 'optimistic');
  const data = e.filter((_, i) => i % 3 === 0 || i === months).map((pt) => ({
    label: `${Math.floor(pt.month / 12)}J`,
    month: pt.month,
    base: p[pt.month].value / 100,
    band: (o[pt.month].value - p[pt.month].value) / 100,
    erwartet: pt.value / 100,
    eingezahlt: (inv.currentValue + pt.contributed) / 100,
  }));
  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="month" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(m: number) => (m % 12 === 0 ? `${m / 12} J` : '')} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={euroTick} width={56} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(m: number) => durationLabel(m)}
            formatter={(v: number, name: string, item) => {
              const pl = item.payload as { base: number; band: number };
              if (name === 'band') return [`${formatEUR(Math.round(pl.base * 100))} – ${formatEUR(Math.round((pl.base + pl.band) * 100))}`, 'Spanne'];
              if (name === 'base') return [null, null];
              return [formatEUR(Math.round(v * 100)), name];
            }} />
          <Area dataKey="base" stackId="fan" stroke="none" fill="transparent" isAnimationActive={false} legendType="none" />
          <Area dataKey="band" stackId="fan" stroke="none" fill="#0d9488" fillOpacity={0.18} isAnimationActive={false} />
          <Line dataKey="erwartet" stroke="#0d9488" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line dataKey="eingezahlt" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function InvestmentDetail({ inv, onEdit }: { inv: Investment; onEdit: () => void }) {
  const [years, setYears] = useState(10);
  const [date, setDate] = useState(todayISO());
  const [val, setVal] = useState('');
  const goalMonths = monthsToGoal(inv, 'expected');
  const end = projectInvestment(inv, years * 12, 'expected')[years * 12];
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm text-slate-500">{INVESTMENT_TYPE_LABEL[inv.type]} · Stand {formatDateDE(inv.valueDate)}</p>
          <p className="text-2xl font-bold"><Money cents={inv.currentValue} /></p>
        </div>
        <button type="button" className={btnSecondary} onClick={onEdit}><Pencil size={16} /> Bearbeiten</button>
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="font-medium">Hochrechnung</span>
          <select className="rounded-lg border border-slate-300 bg-transparent px-2 py-1 text-sm dark:border-slate-700" value={years} onChange={(e) => setYears(Number(e.target.value))} aria-label="Zeitraum der Hochrechnung">
            {[5, 10, 20, 30].map((y) => <option key={y} value={y}>{y} Jahre</option>)}
          </select>
        </div>
        <InvestmentFan inv={inv} years={years} />
        <p className="mt-1 text-sm text-slate-500">
          Erwartet nach {years} Jahren: <strong>{formatEUR(end.value)}</strong> (davon eingezahlt {formatEUR(inv.currentValue + end.contributed)}).
          Die Fläche zeigt die Spanne zwischen pessimistisch und optimistisch.
        </p>
      </div>
      {inv.goalAmount && (
        <div>
          <div className="mb-1 flex justify-between text-sm"><span>Sparziel {formatEUR(inv.goalAmount)}</span><span>{Math.min(100, Math.round((inv.currentValue / inv.goalAmount) * 100))} %</span></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800" role="progressbar" aria-label="Sparziel">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.min(100, (inv.currentValue / inv.goalAmount) * 100)}%` }} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {goalMonths === null ? 'Mit der aktuellen Sparrate wird das Ziel nicht erreicht.' : `Ziel erreicht in ca. ${durationLabel(goalMonths)}.`}
          </p>
        </div>
      )}
      <div>
        <p className="mb-2 text-sm font-medium">Aktuellen Wert eintragen</p>
        <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
          <input type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Datum des Werts" />
          <AmountInput value={val} onChange={setVal} label="Neuer Wert" />
          <button type="button" className={btnPrimary} disabled={!parseAmount(val) || !date}
            onClick={() => { void addValueToHistory(inv.id, date, parseAmount(val)!); setVal(''); }}>OK</button>
        </div>
        {inv.history.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {[...inv.history].reverse().slice(0, 10).map((h) => (
              <li key={h.date} className="flex justify-between py-1.5"><span>{formatDateDE(h.date)}</span><Money cents={h.value} /></li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function Investments({ investments }: { investments: Investment[] }) {
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const total = investments.reduce((s, i) => s + i.currentValue, 0);
  const totalRate = investments.reduce((s, i) => s + i.monthlyContribution, 0);
  const open = investments.find((i) => i.id === openId);
  const edit = investments.find((i) => i.id === editId);

  return (
    <Card title="Anlagen" action={<button type="button" className={btnSecondary} onClick={() => setAdding(true)}><Plus size={16} /> Anlage</button>}>
      {investments.length === 0 ? (
        <EmptyState icon={<PiggyBank size={28} />} title="Noch keine Anlagen">Trage Sparpläne, Tagesgeld oder Depots ein und sieh, wie sie wachsen können.</EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-500">Gesamt <strong className="text-slate-900 dark:text-slate-100"><Money cents={total} /></strong> · Sparraten <Money cents={totalRate} /> / Monat</p>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {investments.map((i) => (
              <li key={i.id}>
                <button type="button" onClick={() => setOpenId(i.id)} className="flex min-h-[56px] w-full items-center gap-3 py-2 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{i.name}</span>
                    <span className="block text-xs text-slate-500">{INVESTMENT_TYPE_LABEL[i.type]} · {formatEUR(i.monthlyContribution)} / Monat · {String(i.returns.expected * 100).replace('.', ',')} % p. a.</span>
                  </span>
                  <Money cents={i.currentValue} className="font-semibold" />
                  <ChevronRight size={18} className="text-slate-300" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Neue Anlage">
        {adding && <InvestmentForm onDone={() => setAdding(false)} />}
      </Sheet>
      <Sheet open={!!open && !edit} onClose={() => setOpenId(null)} title={open?.name ?? ''}>
        {open && <InvestmentDetail inv={open} onEdit={() => setEditId(open.id)} />}
      </Sheet>
      <Sheet open={!!edit} onClose={() => setEditId(null)} title="Anlage bearbeiten">
        {edit && <InvestmentForm initial={edit} onDone={() => { setEditId(null); setOpenId(null); }} />}
      </Sheet>
    </Card>
  );
}
