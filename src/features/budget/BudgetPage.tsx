import { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Wallet } from 'lucide-react';
import { Card, EmptyState, Money, PageHeader, ProgressBar } from '../../ui/common';
import { CategoryIcon } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { AmountInput } from '../../ui/AmountInput';
import { btnGhost, btnPrimary, btnSecondary } from '../../ui/styles';
import { useList } from '../../data/repo';
import { addMonthsKey, formatMonthDE, monthKey, todayISO } from '../../logic/dates';
import { formatEUR, parseAmount } from '../../logic/money';
import { budgetForMonth, budgetStatus, monthSummary } from '../../logic/stats';
import { setBudget } from './setBudget';
import { personalTxs } from '../../logic/accounts';
import { centsToInput } from '../transactions/TransactionForm';
import type { Budget, Category, MonthKey } from '../../types';

function BudgetEditor({ categories, budgets, month, onDone }: { categories: Category[]; budgets: Budget[]; month: MonthKey; onDone: () => void }) {
  const cats = categories.filter((c) => c.kind === 'expense' && !c.parentId).sort((a, b) => a.sortOrder - b.sortOrder);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(cats.map((c) => {
      const b = budgetForMonth(budgets, c.id, month);
      return [c.id, b ? centsToInput(b) : ''];
    })),
  );
  const save = async () => {
    for (const c of cats) {
      const before = budgetForMonth(budgets, c.id, month) ?? 0;
      const after = values[c.id] ? parseAmount(values[c.id]) ?? 0 : 0;
      if (after !== before) await setBudget(c.id, after, month);
    }
    onDone();
  };
  const total = cats.reduce((s, c) => s + (parseAmount(values[c.id] ?? '') ?? 0), 0);
  return (
    <div className="grid gap-2">
      <p className="text-sm text-slate-500">Gilt ab {formatMonthDE(month)}. Frühere Monate bleiben unverändert. Leer = kein Budget.</p>
      {cats.map((c) => (
        <div key={c.id} className="grid grid-cols-[auto_1fr_8rem] items-center gap-3">
          <CategoryIcon icon={c.icon} color={c.color} size="sm" />
          <span className="truncate text-sm font-medium">{c.name}</span>
          <AmountInput value={values[c.id] ?? ''} onChange={(v) => setValues((s) => ({ ...s, [c.id]: v }))} label={`Budget ${c.name}`} />
        </div>
      ))}
      <div className="mt-2 flex items-center justify-between">
        <span className="text-sm text-slate-500">Summe {formatEUR(total)}</span>
        <button type="button" className={btnPrimary} onClick={() => void save()}>Speichern</button>
      </div>
    </div>
  );
}

export default function BudgetPage() {
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [editing, setEditing] = useState(false);
  const budgets = useList('budgets');
  const accounts = useList('accounts') ?? [];
  const txs = personalTxs(useList('transactions') ?? [], accounts);
  const categories = useList('categories') ?? [];

  const lines = budgetStatus(budgets ?? [], txs, categories, month).sort((a, b) => b.ratio - a.ratio);
  const cat = new Map(categories.map((c) => [c.id, c]));
  const totalBudget = lines.reduce((s, l) => s + l.budget, 0);
  const totalSpent = lines.reduce((s, l) => s + l.spent, 0);
  const summary = monthSummary(txs, month);

  return (
    <>
      <PageHeader title="Budget" actions={<button type="button" className={btnSecondary} onClick={() => setEditing(true)}><Pencil size={16} /> Budgets bearbeiten</button>} />

      <div className="mb-4 flex items-center justify-center">
        <button type="button" className={btnGhost} aria-label="Vorheriger Monat" onClick={() => setMonth(addMonthsKey(month, -1))}><ChevronLeft size={20} /></button>
        <span className="min-w-[10rem] text-center font-semibold">{formatMonthDE(month)}</span>
        <button type="button" className={btnGhost} aria-label="Nächster Monat" onClick={() => setMonth(addMonthsKey(month, 1))}><ChevronRight size={20} /></button>
      </div>

      {budgets && lines.length === 0 ? (
        <EmptyState icon={<Wallet size={32} />} title="Noch keine Budgets">
          Lege fest, wie viel du pro Monat z. B. für Lebensmittel oder Freizeit ausgeben möchtest.
          <div className="mt-3"><button type="button" className={btnPrimary} onClick={() => setEditing(true)}>Budgets festlegen</button></div>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Card>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="font-semibold">Gesamt</span>
              <span className="text-sm"><Money cents={totalSpent} /> von <Money cents={totalBudget} /></span>
            </div>
            <ProgressBar ratio={totalBudget ? totalSpent / totalBudget : 0} label="Gesamtbudget" />
            <p className="mt-2 text-sm text-slate-500">
              {totalBudget - totalSpent >= 0 ? `noch ${formatEUR(totalBudget - totalSpent)} übrig` : `${formatEUR(totalSpent - totalBudget)} drüber`}
            </p>
          </Card>

          <Card title="Kategorien">
            <ul className="grid grid-cols-[minmax(0,1fr)] gap-4">
              {lines.map((l) => {
                const c = cat.get(l.categoryId);
                const rest = l.budget - l.spent;
                return (
                  <li key={l.categoryId} data-testid={`budget-${l.categoryId}`}>
                    <div className="mb-1.5 flex items-center gap-3">
                      <CategoryIcon icon={c?.icon ?? 'circle'} color={c?.color ?? '#94a3b8'} size="sm" />
                      <span className="flex-1 font-medium">{c?.name ?? 'Gelöschte Kategorie'}</span>
                      <span className="text-sm tabular"><Money cents={l.spent} /> / <Money cents={l.budget} /></span>
                    </div>
                    <ProgressBar ratio={l.ratio} label={c?.name} />
                    <p className={`mt-1 text-xs ${rest < 0 ? 'font-medium text-red-600 dark:text-red-400' : 'text-slate-500'}`}>
                      {rest >= 0 ? `noch ${formatEUR(rest)} übrig` : `${formatEUR(-rest)} drüber`}
                    </p>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}

      <Card title="Fixkosten diesen Monat" className="mt-4">
        <p className="text-sm text-slate-500">
          Fixe Ausgaben von <Money cents={summary.fixedExpense} className="font-semibold text-slate-900 dark:text-slate-100" /> laufen separat
          und belasten die Budgets nicht.
        </p>
      </Card>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Budgets bearbeiten">
        {editing && budgets && <BudgetEditor categories={categories} budgets={budgets} month={month} onDone={() => setEditing(false)} />}
      </Sheet>
    </>
  );
}
