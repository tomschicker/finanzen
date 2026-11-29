import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { AmountInput } from '../../ui/AmountInput';
import { Card, Field, Money } from '../../ui/common';
import { Sheet } from '../../ui/Sheet';
import { btnDanger, btnGhost, btnPrimary, btnSecondary, input } from '../../ui/styles';
import { repo, updateSettings, useList, useSettings } from '../../data/repo';
import { parseAmount } from '../../logic/money';
import { todayISO } from '../../logic/dates';
import { accountBalance } from '../../logic/stats';
import { centsToInput } from '../transactions/TransactionForm';
import type { Account, AccountType } from '../../types';

const TYPE_LABEL: Record<AccountType, string> = { checking: 'Girokonto', cash: 'Bargeld', savings: 'Tagesgeld', credit: 'Kreditkarte', other: 'Sonstiges' };

function AccountForm({ initial, onDone }: { initial?: Account; onDone: () => void }) {
  const txs = useList('transactions') ?? [];
  const recurrings = useList('recurrings') ?? [];
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<AccountType>(initial?.type ?? 'checking');
  const [opening, setOpening] = useState(initial ? centsToInput(Math.abs(initial.openingBalance)) : '');
  const [negative, setNegative] = useState((initial?.openingBalance ?? 0) < 0);
  const [openingDate, setOpeningDate] = useState(initial?.openingDate ?? todayISO());
  const [archived, setArchived] = useState(initial?.archived ?? false);
  const [error, setError] = useState('');
  const used = initial ? txs.some((t) => t.accountId === initial.id || t.toAccountId === initial.id) || recurrings.some((r) => r.accountId === initial.id) : false;

  const save = async () => {
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    const amount = opening.trim() === '' || /^0+([.,]0*)?$/.test(opening.trim()) ? 0 : parseAmount(opening);
    if (amount === null) return setError('Bitte einen gültigen Anfangsstand eingeben.');
    if (!openingDate) return setError('Bitte ein Datum angeben.');
    const data = { name: name.trim(), type, openingBalance: negative ? -amount : amount, openingDate, archived };
    if (initial) await repo.accounts.update(initial.id, data);
    else await repo.accounts.add(data);
    onDone();
  };

  const remove = async () => {
    if (!initial || !window.confirm(`Konto „${initial.name}“ löschen?`)) return;
    await repo.accounts.remove(initial.id);
    onDone();
  };

  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name"><input className={input} value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" /></Field>
        <Field label="Art">
          <select className={input} value={type} onChange={(e) => setType(e.target.value as AccountType)} aria-label="Art">
            {(Object.keys(TYPE_LABEL) as AccountType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </select>
        </Field>
        <Field label="Anfangsstand"><AmountInput value={opening} onChange={setOpening} label="Anfangsstand" /></Field>
        <Field label="Stand vom"><input type="date" className={input} value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} aria-label="Stand vom" /></Field>
      </div>
      <label className="flex min-h-[44px] items-center gap-2 text-sm">
        <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={negative} onChange={(e) => setNegative(e.target.checked)} /> Anfangsstand ist negativ
      </label>
      <p className="text-xs text-slate-500">Buchungen vor diesem Datum zählen nicht zum Kontostand.</p>
      {initial && (
        <label className="flex min-h-[44px] items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={archived} onChange={(e) => setArchived(e.target.checked)} /> Archiviert (ausgeblendet, zählt nicht zum Gesamtstand)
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

export function AccountsEditor() {
  const accounts = useList('accounts') ?? [];
  const txs = useList('transactions') ?? [];
  const settings = useSettings();
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const today = todayISO();
  return (
    <Card title="Konten" action={<button type="button" className={btnSecondary} onClick={() => setEditing('new')}><Plus size={16} /> Neu</button>}>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {accounts.map((a) => (
          <li key={a.id} className={`flex items-center gap-3 py-2 ${a.archived ? 'opacity-50' : ''}`}>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{a.name}{settings?.defaultAccountId === a.id && <span className="ml-2 rounded bg-brand-50 px-1.5 text-xs text-brand-800 dark:bg-brand-800/30 dark:text-brand-100">Standard</span>}</span>
              <span className="text-xs text-slate-500">{TYPE_LABEL[a.type]}{a.archived ? ' · archiviert' : ''}</span>
            </span>
            <Money cents={accountBalance(a, txs, today)} kind="auto" signed={false} className="font-semibold" />
            <button type="button" className={btnGhost} onClick={() => setEditing(a)} aria-label={`${a.name} bearbeiten`}><Pencil size={16} /></button>
          </li>
        ))}
      </ul>
      {accounts.filter((a) => !a.archived).length > 1 && (
        <Field label="Standardkonto für neue Buchungen">
          <select className={input} value={settings?.defaultAccountId ?? ''} onChange={(e) => void updateSettings({ defaultAccountId: e.target.value })} aria-label="Standardkonto">
            {accounts.filter((a) => !a.archived).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Neues Konto' : 'Konto bearbeiten'}>
        {editing !== null && <AccountForm initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </Card>
  );
}
