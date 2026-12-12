import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowLeftRight, Pencil } from 'lucide-react';
import { Card, EmptyState, Money, PageHeader } from '../../ui/common';
import { Sheet } from '../../ui/Sheet';
import { btnGhost, btnSecondary } from '../../ui/styles';
import { useList } from '../../data/repo';
import { addMonthsKey, formatDayDE, formatMonthShortDE, monthKey, monthRange, todayISO } from '../../logic/dates';
import { ROLE_HINT, ROLE_LABEL, accountRole } from '../../logic/accounts';
import { accountBalance } from '../../logic/stats';
import { AccountForm, ACCOUNT_TYPE_LABEL } from './AccountForm';
import type { Transaction } from '../../types';

/** Ansicht eines einzelnen Kontos – für das Geschäftskonto die getrennte Übersicht. */
export default function AccountPage() {
  const { id } = useParams();
  const accounts = useList('accounts');
  const txs = useList('transactions') ?? [];
  const categories = useList('categories') ?? [];
  const [editing, setEditing] = useState(false);
  if (!accounts) return null;
  const a = accounts.find((x) => x.id === id);
  if (!a) {
    return (
      <>
        <PageHeader title="Konto nicht gefunden" />
        <EmptyState title="Dieses Konto gibt es nicht mehr."><Link to="/" className="underline">Zur Übersicht</Link></EmptyState>
      </>
    );
  }

  const today = todayISO();
  const role = accountRole(a);
  const own = txs.filter((t) => t.deletedAt === null && (t.accountId === a.id || t.toAccountId === a.id));
  const signed = (t: Transaction) => (t.kind === 'income' ? t.amount : t.kind === 'expense' ? -t.amount : t.toAccountId === a.id ? t.amount : -t.amount);
  const months = Array.from({ length: 6 }, (_, i) => {
    const k = addMonthsKey(monthKey(today), i - 5);
    const { from, to } = monthRange(k);
    const inMonth = own.filter((t) => t.date >= from && t.date <= to);
    const income = inMonth.filter((t) => signed(t) > 0).reduce((s, t) => s + signed(t), 0);
    const expense = inMonth.filter((t) => signed(t) < 0).reduce((s, t) => s - signed(t), 0);
    return { k, income, expense, net: income - expense };
  });
  const recent = [...own].sort((x, y) => y.date.localeCompare(x.date) || y.createdAt - x.createdAt).slice(0, 30);
  const cat = new Map(categories.map((c) => [c.id, c.name]));
  const acc = new Map(accounts.map((x) => [x.id, x.name]));
  const current = months[5];

  return (
    <>
      <Link to="/" className={`${btnGhost} -ml-3 mb-2`}><ArrowLeft size={18} /> Übersicht</Link>
      <PageHeader
        title={a.name}
        subtitle={`${ROLE_LABEL[role]} · ${ACCOUNT_TYPE_LABEL[a.type]} – ${ROLE_HINT[role]}`}
        actions={<button type="button" className={btnSecondary} onClick={() => setEditing(true)}><Pencil size={16} /> Bearbeiten</button>}
      />

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Card className="col-span-2"><p className="text-xs text-slate-500">Kontostand</p><p className="text-2xl font-bold" data-testid="account-balance"><Money cents={accountBalance(a, txs, today)} kind="auto" signed={false} /></p></Card>
        <Card><p className="text-xs text-slate-500">Eingänge diesen Monat</p><p className="font-bold"><Money cents={current.income} kind="income" signed={false} /></p></Card>
        <Card><p className="text-xs text-slate-500">Ausgänge diesen Monat</p><p className="font-bold"><Money cents={current.expense} /></p></Card>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        <Card title="Letzte 6 Monate">
          <table className="w-full text-sm tabular">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1 font-medium">Monat</th><th className="text-right font-medium">Ein</th><th className="text-right font-medium">Aus</th><th className="text-right font-medium">Saldo</th></tr></thead>
            <tbody>
              {months.map((m) => (
                <tr key={m.k} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="py-1.5">{formatMonthShortDE(m.k)}</td>
                  <td className="text-right text-emerald-600 dark:text-emerald-400">{(m.income / 100).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</td>
                  <td className="text-right">{(m.expense / 100).toLocaleString('de-DE', { minimumFractionDigits: 2 })}</td>
                  <td className="text-right"><Money cents={m.net} kind="auto" signed /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title="Buchungen">
          {recent.length === 0 ? <p className="text-sm text-slate-500">Noch keine Buchungen auf diesem Konto.</p> : (
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {recent.map((t) => (
                <li key={t.id} className="flex items-center gap-2 py-2">
                  <span className="w-20 shrink-0 text-xs text-slate-500">{formatDayDE(t.date)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {t.kind === 'transfer' && <ArrowLeftRight size={13} className="mr-1 inline text-slate-400" />}
                    {t.note || (t.kind === 'transfer'
                      ? `${t.toAccountId === a.id ? 'von' : 'an'} ${acc.get(t.toAccountId === a.id ? t.accountId : t.toAccountId ?? '') ?? '?'}`
                      : cat.get(t.categoryId ?? '') ?? 'Ohne Kategorie')}
                  </span>
                  <Money cents={signed(t)} kind="auto" signed />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-xs text-slate-500">Neue Buchungen für dieses Konto: über „+“ und unter „Details“ das Konto wählen.</p>
        </Card>
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Konto bearbeiten">
        {editing && <AccountForm initial={a} onDone={() => setEditing(false)} />}
      </Sheet>
    </>
  );
}
