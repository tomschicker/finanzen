import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AmountInput } from '../../ui/AmountInput';
import { Field } from '../../ui/common';
import { btnDanger, btnPrimary, input } from '../../ui/styles';
import { repo, useList } from '../../data/repo';
import { parseAmount } from '../../logic/money';
import { todayISO } from '../../logic/dates';
import { ROLE_HINT, ROLE_LABEL, accountRole } from '../../logic/accounts';
import { centsToInput } from '../transactions/TransactionForm';
import type { Account, AccountRole, AccountType } from '../../types';

export const ACCOUNT_TYPE_LABEL: Record<AccountType, string> = {
  checking: 'Girokonto', cash: 'Bargeld', savings: 'Tagesgeld / Sparkonto', credit: 'Kreditkarte', broker: 'Depot-Verrechnungskonto', other: 'Sonstiges',
};

const DEFAULT_TYPE: Record<AccountRole, AccountType> = { everyday: 'checking', savings: 'savings', investment: 'broker', business: 'checking' };

export function AccountForm({ initial, onDone }: { initial?: Account; onDone: (id: string) => void }) {
  const txs = useList('transactions') ?? [];
  const recurrings = useList('recurrings') ?? [];
  const [name, setName] = useState(initial?.name ?? '');
  const [role, setRole] = useState<AccountRole>(initial ? accountRole(initial) : 'everyday');
  const [type, setType] = useState<AccountType>(initial?.type ?? 'checking');
  const [opening, setOpening] = useState(initial ? centsToInput(Math.abs(initial.openingBalance)) : '');
  const [negative, setNegative] = useState((initial?.openingBalance ?? 0) < 0);
  const [openingDate, setOpeningDate] = useState(initial?.openingDate ?? todayISO());
  const [archived, setArchived] = useState(initial?.archived ?? false);
  const [error, setError] = useState('');
  const used = initial
    ? txs.some((t) => t.accountId === initial.id || t.toAccountId === initial.id) || recurrings.some((r) => r.accountId === initial.id)
    : false;

  const pickRole = (r: AccountRole) => {
    setRole(r);
    if (!initial) setType(DEFAULT_TYPE[r]);
  };

  const save = async () => {
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    const amount = opening.trim() === '' || /^0+([.,]0*)?$/.test(opening.trim()) ? 0 : parseAmount(opening);
    if (amount === null) return setError('Bitte einen gültigen Kontostand eingeben.');
    if (!openingDate) return setError('Bitte ein Datum angeben.');
    const data = { name: name.trim(), type, role, openingBalance: negative ? -amount : amount, openingDate, archived };
    if (initial) {
      await repo.accounts.update(initial.id, data);
      onDone(initial.id);
    } else {
      onDone((await repo.accounts.add(data)).id);
    }
  };

  const remove = async () => {
    if (!initial || !window.confirm(`Konto „${initial.name}“ löschen?`)) return;
    await repo.accounts.remove(initial.id);
    onDone(initial.id);
  };

  return (
    <div className="grid gap-3">
      <Field label="Name"><input className={input} value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" placeholder="z. B. Geschäftskonto, Trade Republic" /></Field>

      <div>
        <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">Wofür ist das Konto?</span>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(ROLE_LABEL) as AccountRole[]).map((r) => (
            <button key={r} type="button" aria-pressed={role === r} onClick={() => pickRole(r)}
              className={`rounded-xl border p-2.5 text-left text-sm ${role === r
                ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-600/20 dark:bg-brand-800/30'
                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}`}>
              <span className="block font-semibold">{ROLE_LABEL[r]}</span>
              <span className="block text-xs text-slate-500">{ROLE_HINT[r]}</span>
            </button>
          ))}
        </div>
      </div>
      {role === 'investment' && (
        <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900 dark:bg-sky-950 dark:text-sky-200">
          Hier trägst du das Guthaben auf dem Verrechnungskonto ein. Dein Depot (Aktien, ETFs) legst du zusätzlich unter{' '}
          <Link to="/planung" className="font-semibold underline">Planung → Anlagen</Link> an.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Field label="Art">
          <select className={input} value={type} onChange={(e) => setType(e.target.value as AccountType)} aria-label="Art">
            {(Object.keys(ACCOUNT_TYPE_LABEL) as AccountType[]).map((t) => <option key={t} value={t}>{ACCOUNT_TYPE_LABEL[t]}</option>)}
          </select>
        </Field>
        <Field label="Stand vom"><input type="date" className={input} value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} aria-label="Stand vom" /></Field>
      </div>
      <Field label="Kontostand an diesem Tag"><AmountInput value={opening} onChange={setOpening} label="Anfangsstand" /></Field>
      <label className="flex min-h-[44px] items-center gap-2 text-sm">
        <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={negative} onChange={(e) => setNegative(e.target.checked)} /> Konto ist im Minus
      </label>
      <p className="text-xs text-slate-500">Buchungen vor diesem Datum zählen nicht zum Kontostand.</p>
      {initial && (
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Archiviert (ausgeblendet, zählt nirgends mehr)
        </label>
      )}
      {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
      <div className="flex gap-2">
        {initial && !used && <button type="button" className={btnDanger} onClick={() => void remove()}>Löschen</button>}
        <button type="button" className={`${btnPrimary} flex-1`} onClick={() => void save()}>Speichern</button>
      </div>
      {initial && used && <p className="text-xs text-slate-500">Dieses Konto hat Buchungen und kann nur archiviert werden.</p>}
    </div>
  );
}
