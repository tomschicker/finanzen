import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AmountInput } from '../../ui/AmountInput';
import { Card, Field } from '../../ui/common';
import { btnGhost, btnPrimary, btnSecondary, input } from '../../ui/styles';
import { getSettings, repo, updateSettings } from '../../data/repo';
import { loadSampleData } from '../../data/seed';
import { parseAmount } from '../../logic/money';
import { addMonthsClamped, todayISO } from '../../logic/dates';
import { materializeRecurring } from '../../logic/booking';
import { isIOS, isStandalone } from '../shell/platform';

/** Nächster Termin am Tag `day` strikt nach heute (der heutige Kontostand enthält heutige Buchungen schon). */
export function nextDayOfMonth(day: number, today: string): string {
  const thisMonth = addMonthsClamped(`${today.slice(0, 7)}-01`, 0, day);
  return thisMonth > today ? thisMonth : addMonthsClamped(`${today.slice(0, 7)}-01`, 1, day);
}

const clampDay = (s: string) => Math.min(31, Math.max(1, Number(s) || 1));

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [balance, setBalance] = useState('');
  const [negative, setNegative] = useState(false);
  const [salary, setSalary] = useState('');
  const [salaryDay, setSalaryDay] = useState('1');
  const [rent, setRent] = useState('');
  const [rentDay, setRentDay] = useState('1');
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    setBusy(true);
    const today = todayISO();
    const settings = await getSettings();
    const categories = await repo.categories.list();
    const cat = (name: string) => categories.find((c) => c.name === name)?.id ?? null;
    const accountId = settings.defaultAccountId ?? (await repo.accounts.list())[0]?.id;
    if (accountId) {
      const b = parseAmount(balance) ?? 0;
      await repo.accounts.update(accountId, { openingBalance: negative ? -b : b, openingDate: today });
      const base = { accountId, interval: 'monthly' as const, endDate: null, parts: [], contract: null, autoBook: true, skippedDates: [] };
      const s = parseAmount(salary);
      if (s) await repo.recurrings.add({ ...base, name: 'Gehalt', kind: 'income', type: 'salary', amount: s, categoryId: cat('Gehalt'), startDate: nextDayOfMonth(clampDay(salaryDay), today) });
      const r = parseAmount(rent);
      if (r) await repo.recurrings.add({ ...base, name: 'Miete', kind: 'expense', type: 'rent', amount: r, categoryId: cat('Wohnen'), startDate: nextDayOfMonth(clampDay(rentDay), today) });
      await materializeRecurring(today);
    }
    await updateSettings({ onboardingDone: true });
  };

  const skip = () => void updateSettings({ onboardingDone: true });
  const sample = async () => {
    setBusy(true);
    await loadSampleData();
  };

  return (
    <Card className="mb-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Leg los: in drei Schritten startklar</h2>
        <span className="text-sm text-slate-500">{step + 1} / 3</span>
      </div>

      {step === 0 && (
        <div className="grid gap-3">
          <p className="text-sm text-slate-500">Wie viel ist heute auf deinem Girokonto?</p>
          <Field label="Aktueller Kontostand">
            <AmountInput value={balance} onChange={setBalance} label="Aktueller Kontostand" />
          </Field>
          <label className="flex min-h-[44px] items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={negative} onChange={(e) => setNegative(e.target.checked)} />
            Konto ist im Minus (Dispo)
          </label>
        </div>
      )}
      {step === 1 && (
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <p className="col-span-2 text-sm text-slate-500">Dein Nettogehalt wird ab dem nächsten Termin automatisch gebucht.</p>
          <Field label="Nettogehalt"><AmountInput value={salary} onChange={setSalary} label="Nettogehalt" /></Field>
          <Field label="Tag im Monat"><input className={input} inputMode="numeric" value={salaryDay} onChange={(e) => setSalaryDay(e.target.value.replace(/\D/g, ''))} aria-label="Tag im Monat" /></Field>
        </div>
      )}
      {step === 2 && (
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <p className="col-span-2 text-sm text-slate-500">Deine Miete inklusive Nebenkosten. Aufschlüsseln kannst du sie später unter „Verträge“.</p>
          <Field label="Warmmiete"><AmountInput value={rent} onChange={setRent} label="Warmmiete" /></Field>
          <Field label="Tag"><input className={input} inputMode="numeric" value={rentDay} onChange={(e) => setRentDay(e.target.value.replace(/\D/g, ''))} aria-label="Tag der Miete" /></Field>
          {isIOS() && !isStandalone() && (
            <p className="col-span-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              Tipp: Installiere die App über Teilen → „Zum Home-Bildschirm“, damit deine Daten sicher gespeichert bleiben.
            </p>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {step > 0 && <button type="button" className={btnSecondary} onClick={() => setStep(step - 1)}>Zurück</button>}
        {step < 2 ? (
          <button type="button" className={btnPrimary} onClick={() => setStep(step + 1)}>Weiter</button>
        ) : (
          <button type="button" className={btnPrimary} disabled={busy} onClick={() => void finish()}>Fertig</button>
        )}
        <button type="button" className={`${btnGhost} ml-auto text-sm`} onClick={skip}>Überspringen</button>
      </div>
      <button type="button" disabled={busy} onClick={() => void sample()} className="mt-3 flex items-center gap-1 text-sm font-medium text-brand-700 dark:text-brand-100">
        <Sparkles size={16} /> Erst mal mit Beispieldaten ausprobieren
      </button>
    </Card>
  );
}
