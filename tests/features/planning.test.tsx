import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PlanningPage from '../../src/features/planning/PlanningPage';
import { InvestmentForm } from '../../src/features/planning/InvestmentForm';
import { addValueToHistory } from '../../src/features/planning/investmentActions';
import { repo } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { addMonthsClamped, monthKey, monthRange, todayISO } from '../../src/logic/dates';
import { formatEUR } from '../../src/logic/money';
import { renderWithApp } from '../render';

const n = (s: string | null) => (s ?? '').replace(/ /g, ' ');

async function setupNetflix() {
  await ensureSeeded();
  const [giro] = await repo.accounts.list();
  await repo.recurrings.add({
    name: 'Netflix', kind: 'expense', type: 'subscription', accountId: giro.id, categoryId: null, interval: 'monthly',
    startDate: '2026-01-31', endDate: null, amount: 1399, parts: [], contract: null, autoBook: false, skippedDates: [],
  });
}

test('Abwählen von Netflix zeigt Unterschied nach 12 Monaten', async () => {
  await setupNetflix();
  renderWithApp(<PlanningPage />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('checkbox', { name: /Netflix/ }));
  // Termin am Monatsende: der aktuelle Monat zählt nur, wenn der Termin noch aussteht.
  const pendingThisMonth = monthRange(monthKey(todayISO())).to > todayISO() ? 1 : 0;
  const diff = await screen.findByTestId('whatif-diff');
  expect(n(diff.textContent)).toContain(n(formatEUR((11 + pendingThisMonth) * 1399, { signed: true })));
});

test('Hinweis bei zu wenig Daten', async () => {
  await ensureSeeded();
  renderWithApp(<PlanningPage />);
  expect(await screen.findByText(/Noch zu wenig Daten/)).toBeInTheDocument();
});

test('Neue Anlage anlegen', async () => {
  await ensureSeeded();
  const onDone = vi.fn();
  renderWithApp(<InvestmentForm onDone={onDone} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Name'), 'ETF-Sparplan');
  await user.type(screen.getByLabelText('Aktueller Wert'), '5.000');
  await user.type(screen.getByLabelText('Sparrate pro Monat'), '200');
  await user.click(screen.getByRole('button', { name: 'Speichern' }));
  await waitFor(async () => expect(await repo.investments.list()).toHaveLength(1));
  const [inv] = await repo.investments.list();
  expect(inv).toMatchObject({ currentValue: 500000, monthlyContribution: 20000, returns: { pessimistic: 0.02, expected: 0.05, optimistic: 0.07 } });
  expect(inv.history).toEqual([{ date: todayISO(), value: 500000 }]);
});

test('neuer Wert in Werthistorie aktualisiert currentValue', async () => {
  const inv = await repo.investments.add({
    name: 'ETF', type: 'etf', currentValue: 100000, valueDate: '2026-01-01', monthlyContribution: 0,
    returns: { pessimistic: 0.02, expected: 0.05, optimistic: 0.07 }, goalAmount: null, goalDate: null,
    history: [{ date: '2026-01-01', value: 100000 }],
  });
  await addValueToHistory(inv.id, '2026-11-28', 123456);
  const after = await repo.investments.get(inv.id);
  expect(after).toMatchObject({ currentValue: 123456, valueDate: '2026-11-28' });
  expect(after?.history).toEqual([{ date: '2026-01-01', value: 100000 }, { date: '2026-11-28', value: 123456 }]);
  // älterer Nachtrag ändert den aktuellen Wert nicht
  await addValueToHistory(inv.id, '2026-06-01', 110000);
  expect((await repo.investments.get(inv.id))?.currentValue).toBe(123456);
  expect((await repo.investments.get(inv.id))?.history.map((h) => h.date)).toEqual(['2026-01-01', '2026-06-01', '2026-11-28']);
});

test('Monat-Helfer', () => expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28'));
