import type { MonthSummary } from '../../logic/stats';
import type { Category, Cents } from '../../types';

export interface WaterfallStep {
  label: string;
  start: Cents;
  end: Cents;
  type: 'income' | 'expense' | 'total';
}

/** Einnahmen → Fixkosten → Top-N variable Kategorien → Sonstige → Überschuss. `byCat` = nur variable Ausgaben. */
export function waterfallSteps(
  s: MonthSummary, byCat: { categoryId: string | null; amount: Cents }[], categories: Category[], topN = 5,
): WaterfallStep[] {
  const name = new Map(categories.map((c) => [c.id, c.name]));
  const steps: WaterfallStep[] = [{ label: 'Einnahmen', start: 0, end: s.income, type: 'income' }];
  let level = s.income;
  const push = (label: string, amount: Cents) => {
    steps.push({ label, start: level, end: level - amount, type: 'expense' });
    level -= amount;
  };
  push('Fixkosten', s.fixedExpense);
  const top = byCat.slice(0, topN);
  for (const c of top) push(c.categoryId ? name.get(c.categoryId) ?? 'Gelöschte Kategorie' : 'Ohne Kategorie', c.amount);
  const rest = s.variableExpense - top.reduce((sum, c) => sum + c.amount, 0);
  if (rest > 0) push('Sonstige', rest);
  steps.push({ label: 'Überschuss', start: 0, end: s.net, type: 'total' });
  return steps;
}
