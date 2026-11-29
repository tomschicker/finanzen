import { useState, type FormEvent } from 'react';
import { AmountInput } from '../../ui/AmountInput';
import { Field } from '../../ui/common';
import { btnDanger, btnPrimary, input } from '../../ui/styles';
import { repo } from '../../data/repo';
import { parseAmount } from '../../logic/money';
import { todayISO } from '../../logic/dates';
import { centsToInput } from '../transactions/TransactionForm';
import type { Investment, InvestmentType } from '../../types';

export const INVESTMENT_TYPE_LABEL: Record<InvestmentType, string> = {
  etf: 'ETF-Sparplan', savings: 'Tagesgeld', fixed: 'Festgeld', stocks: 'Aktien', building: 'Bausparen', pension: 'Altersvorsorge', other: 'Sonstiges',
};

const pct = (v: number) => String(Math.round(v * 1000) / 10).replace('.', ',');
const parsePct = (s: string): number | null => {
  const v = Number(s.replace(',', '.'));
  return s.trim() !== '' && Number.isFinite(v) && v > -50 && v < 50 ? v / 100 : null;
};

export function InvestmentForm({ initial, onDone }: { initial?: Investment; onDone: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<InvestmentType>(initial?.type ?? 'etf');
  const [value, setValue] = useState(initial ? centsToInput(initial.currentValue) : '');
  const [rate, setRate] = useState(initial ? centsToInput(initial.monthlyContribution) : '');
  const [pess, setPess] = useState(pct(initial?.returns.pessimistic ?? 0.02));
  const [exp, setExp] = useState(pct(initial?.returns.expected ?? 0.05));
  const [opt, setOpt] = useState(pct(initial?.returns.optimistic ?? 0.07));
  const [goal, setGoal] = useState(initial?.goalAmount ? centsToInput(initial.goalAmount) : '');
  const [goalDate, setGoalDate] = useState(initial?.goalDate ?? '');
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    const current = value.trim() === '' || value.trim() === '0' ? 0 : parseAmount(value);
    if (current === null) return setError('Bitte einen gültigen aktuellen Wert eingeben.');
    const contribution = rate.trim() === '' || rate.trim() === '0' ? 0 : parseAmount(rate);
    if (contribution === null) return setError('Bitte eine gültige Sparrate eingeben.');
    const r = { pessimistic: parsePct(pess), expected: parsePct(exp), optimistic: parsePct(opt) };
    if (r.pessimistic === null || r.expected === null || r.optimistic === null) return setError('Bitte gültige Renditen in Prozent angeben.');
    const goalAmount = goal.trim() ? parseAmount(goal) : null;
    const today = todayISO();
    const data = {
      name: name.trim(), type, monthlyContribution: contribution,
      returns: r as Investment['returns'], goalAmount, goalDate: goalDate || null,
    };
    if (initial) {
      const valueChanged = current !== initial.currentValue;
      await repo.investments.update(initial.id, {
        ...data,
        ...(valueChanged ? {
          currentValue: current, valueDate: today,
          history: [...initial.history.filter((h) => h.date !== today), { date: today, value: current }].sort((a, b) => a.date.localeCompare(b.date)),
        } : {}),
      });
    } else {
      await repo.investments.add({ ...data, currentValue: current, valueDate: today, history: [{ date: today, value: current }] });
    }
    onDone();
  };

  const remove = async () => {
    if (!initial || !window.confirm(`„${initial.name}“ löschen?`)) return;
    await repo.investments.remove(initial.id);
    onDone();
  };

  return (
    <form onSubmit={submit} className="grid gap-3" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name"><input className={input} value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" placeholder="z. B. MSCI World" /></Field>
        <Field label="Art">
          <select className={input} value={type} onChange={(e) => setType(e.target.value as InvestmentType)} aria-label="Art">
            {(Object.keys(INVESTMENT_TYPE_LABEL) as InvestmentType[]).map((t) => <option key={t} value={t}>{INVESTMENT_TYPE_LABEL[t]}</option>)}
          </select>
        </Field>
        <Field label="Aktueller Wert"><AmountInput value={value} onChange={setValue} label="Aktueller Wert" /></Field>
        <Field label="Sparrate pro Monat"><AmountInput value={rate} onChange={setRate} label="Sparrate pro Monat" /></Field>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-600 dark:text-slate-300">Angenommene Rendite pro Jahr (%)</legend>
        <div className="grid grid-cols-3 gap-2">
          <Field label="pessimistisch"><input className={input} inputMode="decimal" value={pess} onChange={(e) => setPess(e.target.value)} aria-label="Rendite pessimistisch" /></Field>
          <Field label="erwartet"><input className={input} inputMode="decimal" value={exp} onChange={(e) => setExp(e.target.value)} aria-label="Rendite erwartet" /></Field>
          <Field label="optimistisch"><input className={input} inputMode="decimal" value={opt} onChange={(e) => setOpt(e.target.value)} aria-label="Rendite optimistisch" /></Field>
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Sparziel (optional)"><AmountInput value={goal} onChange={setGoal} label="Sparziel" /></Field>
        <Field label="Zieldatum (optional)"><input type="date" className={input} value={goalDate} onChange={(e) => setGoalDate(e.target.value)} aria-label="Zieldatum" /></Field>
      </div>
      <p className="text-xs text-slate-500">Tipp: Lege die Sparrate zusätzlich als Fixposten an, damit sie in Kontostand und Prognose erscheint.</p>
      {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
      <div className="flex gap-2">
        {initial && <button type="button" className={btnDanger} onClick={remove}>Löschen</button>}
        <button type="submit" className={`${btnPrimary} flex-1`}>Speichern</button>
      </div>
    </form>
  );
}
