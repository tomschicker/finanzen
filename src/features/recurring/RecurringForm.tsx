import { useState, type FormEvent } from 'react';
import { AmountInput } from '../../ui/AmountInput';
import { CategorySelect } from '../../ui/CategorySelect';
import { Field } from '../../ui/common';
import { btnPrimary, input, segment, segmentWrap } from '../../ui/styles';
import { repo, useList, useSettings } from '../../data/repo';
import { parseAmount } from '../../logic/money';
import { todayISO } from '../../logic/dates';
import { INTERVAL_LABEL, occurrencesBetween } from '../../logic/recurrence';
import { materializeRecurring } from '../../logic/booking';
import { INSURANCE_LABEL, TYPE_LABEL } from './groupRecurring';
import { PartsEditor, type PartDraft } from './PartsEditor';
import { centsToInput } from '../transactions/TransactionForm';
import type { ContractDetails, InsuranceType, Interval, Kind, Recurring, RecurringType } from '../../types';

type NoticeUnit = 'days' | 'weeks' | 'months';

export function RecurringForm({ initial, onDone }: { initial?: Recurring; onDone: (id: string) => void }) {
  const accounts = (useList('accounts') ?? []).filter((a) => !a.archived || a.id === initial?.accountId);
  const categories = useList('categories') ?? [];
  const settings = useSettings();
  const c = initial?.contract;

  const [name, setName] = useState(initial?.name ?? '');
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'expense');
  const [type, setType] = useState<RecurringType>(initial?.type ?? 'contract');
  const [amount, setAmount] = useState(initial && initial.parts.length === 0 ? centsToInput(initial.amount) : '');
  const [split, setSplit] = useState((initial?.parts.length ?? 0) > 0);
  const [parts, setParts] = useState<PartDraft[]>(
    initial?.parts.length ? initial.parts.map((p) => ({ name: p.name, amount: centsToInput(p.amount), categoryId: p.categoryId })) : [{ name: '', amount: '', categoryId: null }],
  );
  const [interval, setIntervalValue] = useState<Interval>(initial?.interval ?? 'monthly');
  const [startDate, setStartDate] = useState(initial?.startDate ?? todayISO());
  const [endDate, setEndDate] = useState(initial?.endDate ?? '');
  const [accountId, setAccountId] = useState(initial?.accountId ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null);
  const [autoBook, setAutoBook] = useState(initial?.autoBook ?? true);

  const [showContract, setShowContract] = useState(Boolean(c));
  const [provider, setProvider] = useState(c?.provider ?? '');
  const [contractNumber, setContractNumber] = useState(c?.contractNumber ?? '');
  const [minTermEnd, setMinTermEnd] = useState(c?.minTermEnd ?? '');
  const [noticeValue, setNoticeValue] = useState(c?.notice ? String(c.notice.value) : '');
  const [noticeUnit, setNoticeUnit] = useState<NoticeUnit>(c?.notice?.unit ?? 'months');
  const [renewal, setRenewal] = useState(c?.renewalMonths ? String(c.renewalMonths) : '');
  const [insuranceType, setInsuranceType] = useState<InsuranceType | ''>(c?.insuranceType ?? '');
  const [contractNote, setContractNote] = useState(c?.note ?? '');
  const [error, setError] = useState('');

  const account = accountId || settings?.defaultAccountId || accounts[0]?.id || '';
  const today = todayISO();
  const pastCount = !initial && autoBook && startDate && startDate <= today
    ? occurrencesBetween({ interval, startDate, endDate: endDate || null }, startDate, today).length
    : 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return setError('Bitte den ersten Termin angeben.');
    if (endDate && endDate < startDate) return setError('Das Enddatum liegt vor dem ersten Termin.');
    if (!account) return setError('Bitte ein Konto wählen.');

    let cleanParts: Recurring['parts'] = [];
    let cents = 0;
    if (split) {
      const filled = parts.filter((p) => p.name.trim() || p.amount);
      for (const p of filled) {
        const a = parseAmount(p.amount);
        if (!a) return setError(`Bitte für „${p.name || 'Teilposten'}“ einen gültigen Betrag eingeben.`);
        cleanParts.push({ name: p.name.trim() || 'Teilposten', amount: a, categoryId: p.categoryId });
      }
      if (cleanParts.length === 0) return setError('Bitte mindestens einen Teilposten angeben.');
      cents = cleanParts.reduce((s, p) => s + p.amount, 0);
    } else {
      const a = parseAmount(amount);
      if (!a) return setError('Bitte einen gültigen Betrag eingeben.');
      cents = a;
      cleanParts = [];
    }

    const nv = Number(noticeValue);
    const contract: ContractDetails | null = showContract
      ? {
          provider: provider.trim(), contractNumber: contractNumber.trim(), minTermEnd: minTermEnd || null,
          notice: noticeValue && nv > 0 ? { value: nv, unit: noticeUnit } : null,
          renewalMonths: renewal && Number(renewal) > 0 ? Number(renewal) : null,
          insuranceType: type === 'insurance' && insuranceType ? insuranceType : null,
          note: contractNote.trim(),
        }
      : null;

    const data = {
      name: name.trim(), kind, type, accountId: account, categoryId, interval, startDate, endDate: endDate || null,
      amount: cents, parts: cleanParts, contract, autoBook,
    };
    let id: string;
    if (initial) {
      const bookedThrough = initial.bookedThrough && initial.bookedThrough > today ? initial.bookedThrough : today;
      await repo.recurrings.update(initial.id, { ...data, bookedThrough });
      id = initial.id;
    } else {
      id = (await repo.recurrings.add({ ...data, skippedDates: [] })).id;
    }
    await materializeRecurring(todayISO());
    onDone(id);
  };

  return (
    <form onSubmit={submit} className="grid gap-3" noValidate>
      <div className={segmentWrap}>
        <button type="button" className={segment(kind === 'expense')} aria-pressed={kind === 'expense'} onClick={() => { setKind('expense'); setCategoryId(null); if (type === 'salary') setType('contract'); }}>Ausgabe</button>
        <button type="button" className={segment(kind === 'income')} aria-pressed={kind === 'income'} onClick={() => { setKind('income'); setCategoryId(null); setType('salary'); }}>Einnahme</button>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Name"><input className={input} value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" placeholder="z. B. Miete, Netflix, Haftpflicht" /></Field>
        <Field label="Typ">
          <select className={input} value={type} onChange={(e) => setType(e.target.value as RecurringType)} aria-label="Typ">
            {(Object.keys(TYPE_LABEL) as RecurringType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </select>
        </Field>
      </div>

      <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={split} onChange={(e) => setSplit(e.target.checked)} aria-label="In Teilposten aufschlüsseln" />
        In Teilposten aufschlüsseln
      </label>
      {split ? (
        <PartsEditor parts={parts} onChange={setParts} categories={categories} kind={kind} />
      ) : (
        <Field label="Betrag"><AmountInput value={amount} onChange={setAmount} /></Field>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Intervall">
          <select className={input} value={interval} onChange={(e) => setIntervalValue(e.target.value as Interval)} aria-label="Intervall">
            {(Object.keys(INTERVAL_LABEL) as Interval[]).map((i) => <option key={i} value={i}>{INTERVAL_LABEL[i]}</option>)}
          </select>
        </Field>
        <Field label="Erster Termin"><input type="date" className={input} value={startDate} onChange={(e) => setStartDate(e.target.value)} aria-label="Erster Termin" /></Field>
        <Field label="Endet am (optional)"><input type="date" className={input} value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-label="Endet am" /></Field>
        <Field label="Konto">
          <select className={input} value={account} onChange={(e) => setAccountId(e.target.value)} aria-label="Konto">
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Kategorie"><CategorySelect categories={categories} kind={kind} value={categoryId} onChange={setCategoryId} /></Field>

      <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium">
        <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={autoBook} onChange={(e) => setAutoBook(e.target.checked)} />
        Am Fälligkeitstag automatisch buchen
      </label>
      {initial && (
        <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Änderungen gelten für Termine ab morgen. Bereits gebuchte Termine bleiben unverändert und können unter „Buchungen“ angepasst werden.
        </p>
      )}
      {pastCount > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
          Es werden {pastCount} vergangene {pastCount === 1 ? 'Termin' : 'Termine'} nachgebucht.
        </p>
      )}

      <details open={showContract} onToggle={(e) => setShowContract((e.target as HTMLDetailsElement).open)} className="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
        <summary className="cursor-pointer select-none font-medium">Vertragsdetails & Kündigung</summary>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <Field label="Anbieter"><input className={input} value={provider} onChange={(e) => setProvider(e.target.value)} aria-label="Anbieter" /></Field>
          <Field label="Vertrags-/Policennummer"><input className={input} value={contractNumber} onChange={(e) => setContractNumber(e.target.value)} aria-label="Vertragsnummer" /></Field>
          <Field label="Mindestlaufzeit bis"><input type="date" className={input} value={minTermEnd} onChange={(e) => setMinTermEnd(e.target.value)} aria-label="Mindestlaufzeit bis" /></Field>
          <Field label="Kündigungsfrist">
            <div className="flex gap-2">
              <input className={`${input} w-20`} inputMode="numeric" value={noticeValue} onChange={(e) => setNoticeValue(e.target.value.replace(/\D/g, ''))} aria-label="Kündigungsfrist" placeholder="3" />
              <select className={input} value={noticeUnit} onChange={(e) => setNoticeUnit(e.target.value as NoticeUnit)} aria-label="Einheit der Kündigungsfrist">
                <option value="days">Tage</option><option value="weeks">Wochen</option><option value="months">Monate</option>
              </select>
            </div>
          </Field>
          <Field label="Verlängert sich um (Monate)" hint="leer = endet automatisch">
            <input className={input} inputMode="numeric" value={renewal} onChange={(e) => setRenewal(e.target.value.replace(/\D/g, ''))} aria-label="Verlängerung in Monaten" placeholder="12" />
          </Field>
          {type === 'insurance' && (
            <Field label="Versicherungsart">
              <select className={input} value={insuranceType} onChange={(e) => setInsuranceType(e.target.value as InsuranceType | '')} aria-label="Versicherungsart">
                <option value="">– wählen –</option>
                {(Object.keys(INSURANCE_LABEL) as InsuranceType[]).map((t) => <option key={t} value={t}>{INSURANCE_LABEL[t]}</option>)}
              </select>
            </Field>
          )}
          <div className="md:col-span-2">
            <Field label="Notiz"><textarea className={input} rows={2} value={contractNote} onChange={(e) => setContractNote(e.target.value)} aria-label="Vertragsnotiz" /></Field>
          </div>
        </div>
      </details>

      {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
      <button type="submit" className={btnPrimary}>Speichern</button>
    </form>
  );
}
