import { screen } from '@testing-library/react';
import { waterfallSteps } from '../../src/features/analysis/waterfall';
import { periodFor } from '../../src/features/analysis/PeriodPicker';
import AnalysisPage from '../../src/features/analysis/AnalysisPage';
import { ensureSeeded } from '../../src/data/seed';
import { renderWithApp } from '../render';
import { category } from '../fixtures';

const cats = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => category({ id, name: id.toUpperCase() }));

test('waterfallSteps verketten sich bis zum Überschuss', () => {
  const s = { income: 300000, fixedIncome: 300000, fixedExpense: 100000, variableExpense: 70000, net: 130000 };
  const byCat = [
    { categoryId: 'a', amount: 20000 }, { categoryId: 'b', amount: 15000 }, { categoryId: 'c', amount: 10000 },
    { categoryId: 'd', amount: 9000 }, { categoryId: 'e', amount: 8000 }, { categoryId: 'f', amount: 5000 }, { categoryId: 'g', amount: 3000 },
  ];
  const steps = waterfallSteps(s, byCat, cats);
  expect(steps.map((x) => x.label)).toEqual(['Einnahmen', 'Fixkosten', 'A', 'B', 'C', 'D', 'E', 'Sonstige', 'Überschuss']);
  expect(steps[0]).toEqual({ label: 'Einnahmen', start: 0, end: 300000, type: 'income' });
  expect(steps[1]).toEqual({ label: 'Fixkosten', start: 300000, end: 200000, type: 'expense' });
  for (let i = 1; i < steps.length - 1; i++) expect(steps[i].start).toBe(steps[i - 1].end);
  expect(steps[7]).toMatchObject({ start: 138000, end: 130000 });
  expect(steps.at(-1)).toEqual({ label: 'Überschuss', start: 0, end: 130000, type: 'total' });
});

test('waterfallSteps ohne Sonstige', () => {
  const s = { income: 1000, fixedIncome: 0, fixedExpense: 0, variableExpense: 300, net: 700 };
  const steps = waterfallSteps(s, [{ categoryId: 'a', amount: 300 }], cats);
  expect(steps.map((x) => x.label)).toEqual(['Einnahmen', 'Fixkosten', 'A', 'Überschuss']);
});

test('periodFor', () => {
  expect(periodFor('quarter', '2026-11-28')).toEqual({ kind: 'quarter', from: '2026-10-01', to: '2026-12-31' });
  expect(periodFor('month', '2026-02-10')).toEqual({ kind: 'month', from: '2026-02-01', to: '2026-02-28' });
  expect(periodFor('year', '2026-11-28')).toEqual({ kind: 'year', from: '2026-01-01', to: '2026-12-31' });
});

test('ohne Daten erscheint ein Leerzustand', async () => {
  await ensureSeeded();
  renderWithApp(<AnalysisPage />);
  expect(await screen.findByText('Noch keine Ausgaben in diesem Zeitraum')).toBeInTheDocument();
});
