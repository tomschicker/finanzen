import { screen } from '@testing-library/react';
import { upcoming } from '../../src/features/dashboard/upcoming';
import DashboardPage from '../../src/features/dashboard/DashboardPage';
import { repo, getSettings } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { addDays, todayISO } from '../../src/logic/dates';
import { availableUntilMonthEnd } from '../../src/logic/forecast';
import { formatEUR } from '../../src/logic/money';
import { renderWithApp } from '../render';
import { recurring } from '../fixtures';

const n = (s: string | null) => (s ?? '').replace(/ /g, ' ');

test('upcoming listet Termine der nächsten 14 Tage', () => {
  const rs = [
    recurring({ id: 'netflix', amount: 1399, startDate: '2026-01-03' }),
    recurring({ id: 'kfz', interval: 'yearly', amount: 40000, startDate: '2026-03-01' }),
    recurring({ id: 'strom', amount: 6000, startDate: '2026-01-30', skippedDates: ['2026-11-30'] }),
    recurring({ id: 'weg', amount: 100, startDate: '2026-01-01', deletedAt: 1 }),
  ];
  const res = upcoming(rs, '2026-11-28');
  expect(res.map((u) => [u.date, u.recurring.id, u.amount])).toEqual([
    ['2026-12-03', 'netflix', 1399],
  ]);
});

test('upcoming ab morgen, sortiert', () => {
  const rs = [
    recurring({ id: 'b', amount: 1, startDate: '2026-01-05' }),
    recurring({ id: 'a', amount: 1, startDate: '2026-01-01' }),
    recurring({ id: 'heute', amount: 1, startDate: '2026-01-28' }),
  ];
  expect(upcoming(rs, '2026-11-28').map((u) => u.recurring.id)).toEqual(['a', 'b']);
});

test('Dashboard zeigt verfügbaren Betrag und Kündigungshinweis', async () => {
  await ensureSeeded();
  const [giro] = await repo.accounts.list();
  await repo.accounts.update(giro.id, { openingBalance: 250000, openingDate: '2020-01-01' });
  const today = todayISO();
  await repo.recurrings.add({
    name: 'Fitnessstudio', kind: 'expense', type: 'contract', accountId: giro.id, categoryId: null, interval: 'monthly',
    startDate: '2026-01-01', endDate: null, amount: 3990, parts: [], autoBook: false, skippedDates: [],
    contract: { provider: '', contractNumber: '', minTermEnd: addDays(today, 50), notice: { value: 30, unit: 'days' }, renewalMonths: 12, insuranceType: null, note: '' },
  });
  renderWithApp(<DashboardPage />);
  const expected = availableUntilMonthEnd({
    accounts: await repo.accounts.list(), txs: [], recurrings: await repo.recurrings.list(), budgets: [], categories: [], investments: [],
    today, avgMonths: (await getSettings()).forecastAvgMonths,
  });
  const box = await screen.findByTestId('available');
  expect(n(box.textContent)).toContain(n(formatEUR(expected)));
  expect(await screen.findByText(/Fitnessstudio: bis .* kündbar/)).toBeInTheDocument();
});

test('Leerzustand zeigt Einstieg', async () => {
  await ensureSeeded();
  renderWithApp(<DashboardPage />);
  expect(await screen.findByText(/Leg los/)).toBeInTheDocument();
});

test('Review I6: Hinweis bei noch keinem vollständigen Monat', async () => {
  await ensureSeeded();
  const [giro] = await repo.accounts.list();
  await repo.transactions.add({ date: todayISO(), amount: 4000, kind: 'expense', accountId: giro.id, toAccountId: null, categoryId: null, note: '', recurringId: null, occurrenceDate: null, partIndex: null });
  renderWithApp(<DashboardPage />);
  expect(await screen.findByText(/noch kein vollständiger Monat/)).toBeInTheDocument();
});
