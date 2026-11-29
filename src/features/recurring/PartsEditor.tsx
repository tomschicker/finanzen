import { Plus, Trash2 } from 'lucide-react';
import { AmountInput } from '../../ui/AmountInput';
import { CategorySelect } from '../../ui/CategorySelect';
import { btnGhost, btnSecondary, input } from '../../ui/styles';
import { formatEUR, parseAmount } from '../../logic/money';
import type { Category, Kind } from '../../types';

export interface PartDraft {
  name: string;
  amount: string;
  categoryId: string | null;
}

export function PartsEditor({ parts, onChange, categories, kind }: {
  parts: PartDraft[];
  onChange: (p: PartDraft[]) => void;
  categories: Category[];
  kind: Kind;
}) {
  const set = (i: number, patch: Partial<PartDraft>) => onChange(parts.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const sum = parts.reduce((s, p) => s + (parseAmount(p.amount) ?? 0), 0);
  return (
    <div className="grid gap-2 rounded-2xl bg-slate-50 p-3 dark:bg-slate-800/50">
      {parts.map((p, i) => (
        <div key={i} className="grid grid-cols-[1fr_7.5rem_auto] gap-2 md:grid-cols-[1fr_7.5rem_11rem_auto]">
          <input className={input} placeholder="z. B. Kaltmiete" value={p.name} onChange={(e) => set(i, { name: e.target.value })} aria-label={`Teilposten ${i + 1} Name`} />
          <AmountInput value={p.amount} onChange={(v) => set(i, { amount: v })} label={`Teilposten ${i + 1} Betrag`} />
          <div className="col-span-3 row-start-2 md:col-span-1 md:row-start-auto">
            <CategorySelect categories={categories} kind={kind} value={p.categoryId} onChange={(id) => set(i, { categoryId: id })}
              label={`Teilposten ${i + 1} Kategorie`} emptyLabel="wie Hauptposten" />
          </div>
          <button type="button" className={btnGhost} onClick={() => onChange(parts.filter((_, j) => j !== i))} aria-label={`Teilposten ${i + 1} entfernen`}>
            <Trash2 size={18} />
          </button>
        </div>
      ))}
      <div className="flex items-center justify-between gap-2">
        <button type="button" className={btnSecondary} onClick={() => onChange([...parts, { name: '', amount: '', categoryId: null }])}>
          <Plus size={16} /> Teilposten hinzufügen
        </button>
        <span className="tabular font-semibold" data-testid="parts-sum">Summe: {formatEUR(sum)}</span>
      </div>
      <p className="text-xs text-slate-500">Teilposten mit eigener Kategorie werden getrennt gebucht und ausgewertet.</p>
    </div>
  );
}
