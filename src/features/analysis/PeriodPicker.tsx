import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, addMonthsClamped, formatDateDE, formatMonthDE, monthKey, monthRange } from '../../logic/dates';
import { btnGhost, input, segment, segmentWrap } from '../../ui/styles';
import type { ISODate } from '../../types';

export type PeriodKind = 'month' | 'quarter' | 'year' | 'custom';
export interface Period {
  kind: PeriodKind;
  from: ISODate;
  to: ISODate;
}

/** Zeitraum der Art `kind`, der `d` enthält. */
export function periodFor(kind: Exclude<PeriodKind, 'custom'>, d: ISODate): Period {
  const y = d.slice(0, 4);
  const m = Number(d.slice(5, 7));
  if (kind === 'month') return { kind, ...monthRange(monthKey(d)) };
  if (kind === 'year') return { kind, from: `${y}-01-01`, to: `${y}-12-31` };
  const qStart = Math.floor((m - 1) / 3) * 3 + 1;
  const from = `${y}-${String(qStart).padStart(2, '0')}-01`;
  return { kind, from, to: monthRange(monthKey(addMonthsClamped(from, 2))).to };
}

function shift(p: Period, dir: 1 | -1): Period {
  if (p.kind === 'custom') return p;
  const months = p.kind === 'month' ? 1 : p.kind === 'quarter' ? 3 : 12;
  return periodFor(p.kind, addMonthsClamped(p.from, dir * months));
}

export function periodLabel(p: Period): string {
  if (p.kind === 'month') return formatMonthDE(monthKey(p.from));
  if (p.kind === 'quarter') return `${Math.floor((Number(p.from.slice(5, 7)) - 1) / 3) + 1}. Quartal ${p.from.slice(0, 4)}`;
  if (p.kind === 'year') return p.from.slice(0, 4);
  return `${formatDateDE(p.from)} – ${formatDateDE(p.to)}`;
}

const LABEL: Record<PeriodKind, string> = { month: 'Monat', quarter: 'Quartal', year: 'Jahr', custom: 'Eigener' };

export function PeriodPicker({ value, onChange, today }: { value: Period; onChange: (p: Period) => void; today: ISODate }) {
  return (
    <div className="grid gap-2">
      <div className={segmentWrap}>
        {(Object.keys(LABEL) as PeriodKind[]).map((k) => (
          <button key={k} type="button" className={segment(value.kind === k)} aria-pressed={value.kind === k}
            onClick={() => onChange(k === 'custom' ? { kind: 'custom', from: addDays(today, -29), to: today } : periodFor(k, today))}>
            {LABEL[k]}
          </button>
        ))}
      </div>
      {value.kind === 'custom' ? (
        <div className="grid grid-cols-2 gap-2">
          <input type="date" className={input} value={value.from} aria-label="Von" onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })} />
          <input type="date" className={input} value={value.to} aria-label="Bis" onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })} />
        </div>
      ) : (
        <div className="flex items-center justify-center">
          <button type="button" className={btnGhost} aria-label="Zurück" onClick={() => onChange(shift(value, -1))}><ChevronLeft size={20} /></button>
          <span className="min-w-[10rem] text-center font-semibold">{periodLabel(value)}</span>
          <button type="button" className={btnGhost} aria-label="Weiter" onClick={() => onChange(shift(value, 1))}><ChevronRight size={20} /></button>
        </div>
      )}
    </div>
  );
}
