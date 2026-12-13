import { useMemo, useState } from 'react';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Paperclip, Plus, Receipt, Repeat, Search } from 'lucide-react';
import { EmptyState, Money, PageHeader } from '../../ui/common';
import { CategoryIcon } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { CategorySelect } from '../../ui/CategorySelect';
import { btnGhost, btnPrimary, input } from '../../ui/styles';
import { useList } from '../../data/repo';
import { addMonthsKey, formatDayDE, formatMonthDE, monthKey, monthRange, todayISO } from '../../logic/dates';
import { filterTransactions, type TxFilter } from './filterTransactions';
import { TransactionForm } from './TransactionForm';
import type { Kind, Transaction } from '../../types';

export default function TransactionsPage() {
  const txs = useList('transactions');
  const categories = useList('categories') ?? [];
  const accounts = useList('accounts') ?? [];
  const docs = useList('documents');

  const [month, setMonth] = useState<string | null>(monthKey(todayISO()));
  const [text, setText] = useState('');
  const [kind, setKind] = useState<Kind | 'transfer' | ''>('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [accountId, setAccountId] = useState('');
  const [editing, setEditing] = useState<Transaction | 'new' | null>(null);

  const filter: TxFilter = {
    ...(month ? monthRange(month) : {}),
    text: text || undefined,
    kind: kind || undefined,
    categoryIds: categoryId ? [categoryId, ...categories.filter((c) => c.parentId === categoryId).map((c) => c.id)] : undefined,
    accountId: accountId || undefined,
  };
  const list = useMemo(() => filterTransactions(txs ?? [], filter, categories), [txs, categories, JSON.stringify(filter)]); // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const m = new Map<string, Transaction[]>();
    for (const t of list) m.set(t.date, [...(m.get(t.date) ?? []), t]);
    return [...m];
  }, [list]);

  const cat = new Map(categories.map((c) => [c.id, c]));
  const acc = new Map(accounts.map((a) => [a.id, a]));
  const withDocs = new Set((docs ?? []).map((d) => d.transactionId).filter(Boolean));
  const sumIn = list.filter((t) => t.kind === 'income').reduce((s, t) => s + t.amount, 0);
  const sumOut = list.filter((t) => t.kind === 'expense').reduce((s, t) => s + t.amount, 0);

  return (
    <>
      <PageHeader
        title="Buchungen"
        actions={<button type="button" className={btnPrimary} onClick={() => setEditing('new')}><Plus size={18} /> Buchung</button>}
      />

      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center">
          <button type="button" className={btnGhost} aria-label="Vorheriger Monat" disabled={!month} onClick={() => month && setMonth(addMonthsKey(month, -1))}><ChevronLeft size={20} /></button>
          <span className="min-w-[9rem] text-center font-semibold">{month ? formatMonthDE(month) : 'Alle Zeiträume'}</span>
          <button type="button" className={btnGhost} aria-label="Nächster Monat" disabled={!month} onClick={() => month && setMonth(addMonthsKey(month, 1))}><ChevronRight size={20} /></button>
        </div>
        <button type="button" className="text-sm font-medium text-brand-700 dark:text-brand-100" onClick={() => setMonth(month ? null : monthKey(todayISO()))}>
          {month ? 'Alle anzeigen' : 'Nach Monat'}
        </button>
      </div>

      <div className="mb-4 grid gap-2 md:grid-cols-4">
        <label className="relative md:col-span-1">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className={`${input} pl-9`} placeholder="Suchen…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Suchen" />
        </label>
        <select className={input} value={kind} onChange={(e) => { setKind(e.target.value as Kind | ''); setCategoryId(null); }} aria-label="Art">
          <option value="">Alle Arten</option>
          <option value="expense">Ausgaben</option>
          <option value="income">Einnahmen</option>
          <option value="transfer">Umbuchungen</option>
        </select>
        <CategorySelect categories={categories} kind={kind === 'income' ? 'income' : 'expense'} value={categoryId} onChange={setCategoryId} label="Kategorie-Filter" emptyLabel="Alle Kategorien" />
        <select className={input} value={accountId} onChange={(e) => setAccountId(e.target.value)} aria-label="Konto-Filter">
          <option value="">Alle Konten</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      {list.length > 0 && (
        <div className="mb-3 flex gap-4 text-sm text-slate-500">
          <span>Einnahmen <Money cents={sumIn} kind="income" /></span>
          <span>Ausgaben <Money cents={sumOut} kind="expense" /></span>
        </div>
      )}

      {txs && list.length === 0 && (
        <EmptyState icon={<Receipt size={32} />} title="Keine Buchungen gefunden">
          Tippe auf „+“, um eine Ausgabe oder Einnahme zu erfassen.
        </EmptyState>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        {groups.map(([date, items]) => {
          const daySum = items.reduce((s, t) => s + (t.kind === 'income' ? t.amount : t.kind === 'expense' ? -t.amount : 0), 0);
          return (
            <section key={date}>
              <div className="mb-1 flex justify-between px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <span>{formatDayDE(date)}</span>
                <Money cents={daySum} signed />
              </div>
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                {items.map((t) => {
                  const c = t.categoryId ? cat.get(t.categoryId) : undefined;
                  const title = t.note || c?.name || (t.kind === 'transfer' ? 'Umbuchung' : 'Ohne Kategorie');
                  const sub = t.kind === 'transfer'
                    ? `${acc.get(t.accountId)?.name ?? '?'} → ${acc.get(t.toAccountId ?? '')?.name ?? '?'}`
                    : [t.note ? c?.name : null, accounts.length > 1 ? acc.get(t.accountId)?.name : null].filter(Boolean).join(' · ');
                  return (
                    <li key={t.id}>
                      <button type="button" onClick={() => setEditing(t)} className="flex min-h-[60px] w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        {t.kind === 'transfer' ? (
                          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800"><ArrowLeftRight size={18} /></span>
                        ) : (
                          <CategoryIcon icon={c?.icon ?? 'circle'} color={c?.color ?? '#94a3b8'} />
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1 truncate font-medium">
                            {title}
                            {t.recurringId && <Repeat size={13} className="shrink-0 text-slate-400" aria-label="Fixposten" />}
                            {withDocs.has(t.id) && <Paperclip size={13} className="shrink-0 text-slate-400" aria-label="Mit Beleg" />}
                          </span>
                          {sub && <span className="block truncate text-xs text-slate-500">{sub}</span>}
                        </span>
                        <Money cents={t.amount} kind={t.kind} className="font-semibold" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Neue Buchung' : 'Buchung bearbeiten'}>
        {editing !== null && <TransactionForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </>
  );
}
