import { screen } from '@testing-library/react';
import { budgetColor } from '../../src/ui/common';
import { setBudget } from '../../src/features/budget/setBudget';
import BudgetPage from '../../src/features/budget/BudgetPage';
import { repo } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { budgetForMonth } from '../../src/logic/stats';
import { monthKey, todayISO } from '../../src/logic/dates';
import { renderWithApp } from '../render';

const n = (s: string | null) => (s ?? '').replace(/ /g, ' ');

test('Ampelfarben', () => {
  expect(budgetColor(0.79)).toBe('green');
  expect(budgetColor(0.8)).toBe('orange');
  expect(budgetColor(1)).toBe('orange');
  expect(budgetColor(1.01)).toBe('red');
});

test('Budget ab Dezember ändern lässt November unverändert', async () => {
  await setBudget('leb', 30000, '2026-11');
  await setBudget('leb', 40000, '2026-12');
  const bs = await repo.budgets.list();
  expect(budgetForMonth(bs, 'leb', '2026-11')).toBe(30000);
  expect(budgetForMonth(bs, 'leb', '2026-12')).toBe(40000);
  expect(budgetForMonth(bs, 'leb', '2027-03')).toBe(40000);
});

test('Budget im selben Monat wird überschrieben statt dupliziert', async () => {
  await setBudget('leb', 30000, '2026-11');
  await setBudget('leb', 35000, '2026-11');
  const bs = await repo.budgets.list();
  expect(bs).toHaveLength(1);
  expect(bs[0].amount).toBe(35000);
});

test('Seite zeigt Restbetrag, Fixbuchung zählt nicht', async () => {
  await ensureSeeded();
  const [giro] = await repo.accounts.list();
  const leb = (await repo.categories.list()).find((c) => c.name === 'Lebensmittel')!;
  const k = monthKey(todayISO());
  await setBudget(leb.id, 40000, k);
  const base = { date: todayISO(), kind: 'expense' as const, accountId: giro.id, toAccountId: null, categoryId: leb.id, note: '', occurrenceDate: null, partIndex: null };
  await repo.transactions.add({ ...base, amount: 12000, recurringId: null });
  await repo.transactions.add({ ...base, amount: 5000, recurringId: 'abo' });
  renderWithApp(<BudgetPage />);
  const line = await screen.findByTestId(`budget-${leb.id}`);
  expect(n(line.textContent)).toContain('noch 280,00 € übrig');
  expect(line.querySelector('[role="progressbar"]')?.getAttribute('data-color')).toBe('green');
});
