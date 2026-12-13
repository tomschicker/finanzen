import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Repeat } from 'lucide-react';
import { AmountInput } from '../../ui/AmountInput';
import { CategorySelect } from '../../ui/CategorySelect';
import { Field } from '../../ui/common';
import { btnDanger, btnPrimary, input, segment, segmentWrap } from '../../ui/styles';
import { repo, useList, useSettings } from '../../data/repo';
import { parseAmount } from '../../logic/money';
import { todayISO } from '../../logic/dates';
import { AttachmentList } from '../documents/AttachmentList';
import type { Kind, Transaction } from '../../types';

type TxKind = Kind | 'transfer';
const KIND_LABEL: Record<TxKind, string> = { expense: 'Ausgabe', income: 'Einnahme', transfer: 'Umbuchung' };

export const centsToInput = (c: number) => (c / 100).toFixed(2).replace('.', ',');

export function TransactionForm({ initial, onDone }: { initial?: Transaction; onDone: () => void }) {
  const accounts = (useList('accounts') ?? []).filter((a) => !a.archived || a.id === initial?.accountId || a.id === initial?.toAccountId);
  const categories = useList('categories') ?? [];
  const recurrings = useList('recurrings') ?? [];
  const settings = useSettings();

  const [kind, setKind] = useState<TxKind>(initial?.kind ?? 'expense');
  const [amount, setAmount] = useState(initial ? centsToInput(initial.amount) : '');
  const [date, setDate] = useState(initial?.date ?? todayISO());
  const [accountId, setAccountId] = useState(initial?.accountId ?? '');
  const [toAccountId, setToAccountId] = useState(initial?.toAccountId ?? '');
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null);
  const [note, setNote] = useState(initial?.note ?? '');
  const [error, setError] = useState('');

  const from = accountId || settings?.defaultAccountId || accounts[0]?.id || '';
  const recurring = initial?.recurringId ? recurrings.find((r) => r.id === initial.recurringId) : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const cents = parseAmount(amount);
    if (!cents) return setError('Bitte einen gültigen Betrag eingeben.');
    if (!date) return setError('Bitte ein Datum wählen.');
    if (!from) return setError('Bitte ein Konto wählen.');
    if (kind === 'transfer' && (!toAccountId || toAccountId === from)) return setError('Bitte ein anderes Gegenkonto wählen.');
    const data = {
      date, amount: cents, kind, accountId: from,
      toAccountId: kind === 'transfer' ? toAccountId : null,
      categoryId: kind === 'transfer' ? null : categoryId,
      note: note.trim(),
    };
    if (initial) await repo.transactions.update(initial.id, data);
    else await repo.transactions.add({ ...data, recurringId: null, occurrenceDate: null, partIndex: null });
    onDone();
  };

  const remove = async () => {
    if (!initial) return;
    await repo.transactions.remove(initial.id);
    onDone();
  };

  return (
    <form onSubmit={submit} className="grid gap-3" noValidate>
      {recurring && (
        <Link to={`/vertraege/${recurring.id}`} className="flex items-center gap-2 rounded-xl bg-brand-50 p-3 text-sm text-brand-800 dark:bg-brand-800/30 dark:text-brand-100">
          <Repeat size={16} /> Aus Fixposten „{recurring.name}“
        </Link>
      )}
      <div className={segmentWrap}>
        {(['expense', 'income', 'transfer'] as TxKind[]).map((k) => (
          <button key={k} type="button" className={segment(kind === k)} aria-pressed={kind === k}
            onClick={() => { if (k !== kind) setCategoryId(null); setKind(k); }}>
            {KIND_LABEL[k]}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Betrag"><AmountInput value={amount} onChange={setAmount} /></Field>
        <Field label="Datum"><input type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Datum" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={kind === 'transfer' ? 'Von Konto' : 'Konto'}>
          <select className={input} value={from} onChange={(e) => setAccountId(e.target.value)} aria-label={kind === 'transfer' ? 'Von Konto' : 'Konto'}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </Field>
        {kind === 'transfer' ? (
          <Field label="Auf Konto">
            <select className={input} value={toAccountId} onChange={(e) => setToAccountId(e.target.value)} aria-label="Auf Konto">
              <option value="">– wählen –</option>
              {accounts.filter((a) => a.id !== from).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        ) : (
          <Field label="Kategorie">
            <CategorySelect categories={categories} kind={kind} value={categoryId} onChange={setCategoryId} />
          </Field>
        )}
      </div>
      <Field label="Notiz"><input className={input} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Notiz" placeholder="optional" /></Field>
      {initial ? (
        <div>
          <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">Belege</span>
          <AttachmentList transactionId={initial.id} />
        </div>
      ) : (
        <p className="text-xs text-slate-500">Einen Beleg kannst du nach dem Speichern anhängen oder direkt in der Schnellerfassung fotografieren.</p>
      )}
      {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
      <div className="mt-1 flex gap-2">
        {initial && <button type="button" className={btnDanger} onClick={remove}>Löschen</button>}
        <button type="submit" className={`${btnPrimary} flex-1`}>Speichern</button>
      </div>
    </form>
  );
}
