import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, ChevronDown, LayoutGrid, X } from 'lucide-react';
import { prepareFile } from '../../logic/image';
import { addDocument } from '../../data/documents';
import { defaultDocName } from '../../logic/documents';
import { Sheet } from '../../ui/Sheet';
import { AmountInput } from '../../ui/AmountInput';
import { CategoryIcon } from '../../ui/icons';
import { Field } from '../../ui/common';
import { input, segment, segmentWrap } from '../../ui/styles';
import { repo, useList, useSettings } from '../../data/repo';
import { formatEUR, parseAmount } from '../../logic/money';
import { todayISO } from '../../logic/dates';
import { useToast } from '../shell/context';
import { topCategories } from './topCategories';
import type { Category, Kind } from '../../types';

/** Schnellerfassung: Betrag tippen, Kategorie tippen, fertig. */
export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const categories = useList('categories');
  const accounts = useList('accounts');
  const txs = useList('transactions');
  const settings = useSettings();
  const toast = useToast();

  const [kind, setKind] = useState<Kind>('expense');
  const [amount, setAmount] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [showAll, setShowAll] = useState(false);
  // Das Sheet bleibt dauerhaft eingehängt: Ein unverändertes Datum bedeutet „heute“ und wird erst beim Speichern bestimmt.
  const [date, setDate] = useState(todayISO());
  const shownDay = useRef(date);
  const [accountId, setAccountId] = useState<string>('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState<File | null>(null);
  const receiptInput = useRef<HTMLInputElement>(null);

  // Beim Öffnen das angezeigte Datum auf heute setzen, falls der Nutzer es nicht geändert hat.
  useEffect(() => {
    if (!open) return;
    const today = todayISO();
    setDate((d) => (d === shownDay.current ? today : d));
    shownDay.current = today;
  }, [open]);

  const cents = parseAmount(amount);
  const activeAccounts = (accounts ?? []).filter((a) => !a.archived);
  const effectiveAccount = accountId || settings?.defaultAccountId || activeAccounts[0]?.id || '';

  const shown: Category[] = useMemo(() => {
    if (!categories) return [];
    if (showAll) {
      return categories.filter((c) => c.kind === kind).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    }
    return topCategories(categories, txs ?? [], kind, todayISO(), 8);
  }, [categories, txs, kind, showAll]);

  const reset = () => {
    setReceipt(null);
    setAmount('');
    setNote('');
    const today = todayISO();
    setDate(today);
    shownDay.current = today;
    setShowDetails(false);
    setShowAll(false);
    setKind('expense');
  };

  const save = async (categoryId: string) => {
    if (!cents || !effectiveAccount || saving) return;
    setSaving(true);
    try {
      const t = await repo.transactions.add({
        date: !date || date === shownDay.current ? todayISO() : date, amount: cents, kind, accountId: effectiveAccount, toAccountId: null, categoryId,
        note: note.trim(), recurringId: null, occurrenceDate: null, partIndex: null,
      });
      let receiptFailed = false;
      if (receipt) {
        try {
          const p = await prepareFile(receipt, { documentMode: true });
          await addDocument({
            name: defaultDocName('receipt', t.date), kind: 'receipt', date: t.date, mime: p.mime, size: p.data.byteLength,
            thumb: p.thumb, transactionId: t.id, recurringId: null, note: '',
          }, p.data);
        } catch {
          receiptFailed = true;
        }
      }
      toast({
        message: receiptFailed
          ? `${formatEUR(cents)} gespeichert, der Beleg konnte aber nicht gelesen werden`
          : `${formatEUR(cents)} gespeichert${receipt ? ' mit Beleg' : ''}`,
        action: { label: 'Rückgängig', onClick: () => void repo.transactions.remove(t.id) },
      });
      reset();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={kind === 'expense' ? 'Neue Ausgabe' : 'Neue Einnahme'}>
      <div className={segmentWrap}>
        <button type="button" className={segment(kind === 'expense')} onClick={() => setKind('expense')} aria-pressed={kind === 'expense'}>Ausgabe</button>
        <button type="button" className={segment(kind === 'income')} onClick={() => setKind('income')} aria-pressed={kind === 'income'}>Einnahme</button>
      </div>

      <div className="my-4">
        <AmountInput value={amount} onChange={setAmount} big autoFocus />
        <p className="h-5 text-center text-xs text-slate-500">
          {amount && !cents ? 'Bitte einen gültigen Betrag eingeben' : 'Betrag eingeben, dann Kategorie antippen'}
        </p>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {shown.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-label={c.name}
            disabled={!cents || saving}
            onClick={() => void save(c.id)}
            className="flex min-h-[76px] flex-col items-center justify-start gap-1 rounded-2xl p-1.5 text-center text-[11px] font-medium leading-tight text-slate-700 hover:bg-slate-100 active:scale-95 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <CategoryIcon icon={c.icon} color={c.color} />
            <span className="line-clamp-2">{c.name}</span>
          </button>
        ))}
        {!showAll && (
          <button type="button" onClick={() => setShowAll(true)}
            className="flex min-h-[76px] flex-col items-center justify-start gap-1 rounded-2xl p-1.5 text-[11px] font-medium text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800"><LayoutGrid size={20} /></span>
            Alle
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center justify-center gap-2 text-sm">
        {receipt ? (
          <span className="flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
            <Check size={16} /> Beleg bereit
            <button type="button" onClick={() => setReceipt(null)} aria-label="Beleg entfernen" className="ml-1"><X size={16} /></button>
          </span>
        ) : (
          <button type="button" onClick={() => receiptInput.current?.click()} className="flex min-h-[44px] items-center gap-1.5 rounded-full px-3 font-medium text-brand-700 hover:bg-brand-50 dark:text-brand-100 dark:hover:bg-slate-800">
            <Camera size={18} /> Kassenzettel fotografieren
          </button>
        )}
        <input ref={receiptInput} type="file" accept="image/*,application/pdf" capture="environment" className="hidden" aria-label="Beleg fotografieren"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setReceipt(f); }} />
      </div>

      <button type="button" onClick={() => setShowDetails((v) => !v)} className="mt-1 flex min-h-[44px] w-full items-center justify-center gap-1 text-sm text-slate-500">
        Details (Datum, Konto, Notiz) <ChevronDown size={16} className={showDetails ? 'rotate-180' : ''} />
      </button>
      {showDetails && (
        <div className="mt-2 grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Datum">
              <input type="date" className={input} value={date} onChange={(e) => setDate(e.target.value)} aria-label="Datum" />
            </Field>
            <Field label="Konto">
              <select className={input} value={effectiveAccount} onChange={(e) => setAccountId(e.target.value)} aria-label="Konto">
                {activeAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Notiz">
            <input className={input} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Notiz" placeholder="optional" />
          </Field>
        </div>
      )}
    </Sheet>
  );
}
