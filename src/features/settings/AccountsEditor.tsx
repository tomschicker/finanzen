import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { Card, Field, Money } from '../../ui/common';
import { Sheet } from '../../ui/Sheet';
import { btnGhost, btnSecondary, input } from '../../ui/styles';
import { updateSettings, useList, useSettings } from '../../data/repo';
import { todayISO } from '../../logic/dates';
import { accountBalance } from '../../logic/stats';
import { ROLE_LABEL, accountRole, accountsWithRole } from '../../logic/accounts';
import { AccountForm, ACCOUNT_TYPE_LABEL } from '../accounts/AccountForm';
import type { Account } from '../../types';

export function AccountsEditor() {
  const accounts = useList('accounts') ?? [];
  const txs = useList('transactions') ?? [];
  const settings = useSettings();
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const today = todayISO();
  const selectable = accounts.filter((a) => !a.archived);
  return (
    <Card title="Konten" action={<button type="button" className={btnSecondary} onClick={() => setEditing('new')}><Plus size={16} /> Neu</button>}>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {accounts.map((a) => (
          <li key={a.id} className={`flex items-center gap-3 py-2 ${a.archived ? 'opacity-50' : ''}`}>
            <Link to={`/konten/${a.id}`} className="min-w-0 flex-1">
              <span className="block truncate font-medium">{a.name}{settings?.defaultAccountId === a.id && <span className="ml-2 rounded bg-brand-50 px-1.5 text-xs text-brand-800 dark:bg-brand-800/30 dark:text-brand-100">Standard</span>}</span>
              <span className="text-xs text-slate-500">{ROLE_LABEL[accountRole(a)]} · {ACCOUNT_TYPE_LABEL[a.type]}{a.archived ? ' · archiviert' : ''}</span>
            </Link>
            <Money cents={accountBalance(a, txs, today)} kind="auto" signed={false} className="font-semibold" />
            <button type="button" className={btnGhost} onClick={() => setEditing(a)} aria-label={`${a.name} bearbeiten`}><Pencil size={16} /></button>
          </li>
        ))}
      </ul>
      {selectable.length > 1 && (
        <Field label="Standardkonto für neue Buchungen" hint={accountsWithRole(selectable, ['everyday']).length > 0 ? 'Meist dein Alltagskonto.' : undefined}>
          <select className={input} value={settings?.defaultAccountId ?? ''} onChange={(e) => void updateSettings({ defaultAccountId: e.target.value })} aria-label="Standardkonto">
            {selectable.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Neues Konto' : 'Konto bearbeiten'}>
        {editing !== null && <AccountForm initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </Card>
  );
}
