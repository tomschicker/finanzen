import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Onboarding } from '../../src/features/settings/Onboarding';
import { CategoriesEditor } from '../../src/features/settings/CategoriesEditor';
import { clearAllData, loadSampleData, ensureSeeded } from '../../src/data/seed';
import { repo, getSettings } from '../../src/data/repo';
import { monthKey, todayISO } from '../../src/logic/dates';
import { renderWithApp } from '../render';

test('Onboarding legt Kontostand, Gehalt und Miete an', async () => {
  await ensureSeeded();
  renderWithApp(<Onboarding />);
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Aktueller Kontostand'), '1.500');
  await user.click(screen.getByRole('button', { name: 'Weiter' }));
  await user.type(screen.getByLabelText('Nettogehalt'), '3000');
  await user.clear(screen.getByLabelText('Tag im Monat'));
  await user.type(screen.getByLabelText('Tag im Monat'), '1');
  await user.click(screen.getByRole('button', { name: 'Weiter' }));
  await user.type(screen.getByLabelText('Warmmiete'), '950');
  await user.click(screen.getByRole('button', { name: 'Fertig' }));
  await waitFor(async () => expect((await getSettings()).onboardingDone).toBe(true));
  const [giro] = await repo.accounts.list();
  expect(giro.openingBalance).toBe(150000);
  expect(giro.openingDate).toBe(todayISO());
  const rs = await repo.recurrings.list();
  expect(rs.map((r) => [r.name, r.kind, r.amount]).sort()).toEqual([['Gehalt', 'income', 300000], ['Miete', 'expense', 95000]]);
  expect(rs.every((r) => r.startDate > todayISO())).toBe(true);
});

test('Onboarding lässt sich überspringen', async () => {
  await ensureSeeded();
  renderWithApp(<Onboarding />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Überspringen' }));
  await waitFor(async () => expect((await getSettings()).onboardingDone).toBe(true));
  expect(await repo.recurrings.list()).toHaveLength(0);
});

test('Kategorie mit Buchungen kann nur archiviert werden', async () => {
  await ensureSeeded();
  const [giro] = await repo.accounts.list();
  const leb = (await repo.categories.list()).find((c) => c.name === 'Lebensmittel')!;
  await repo.transactions.add({ date: todayISO(), amount: 100, kind: 'expense', accountId: giro.id, toAccountId: null, categoryId: leb.id, note: '', recurringId: null, occurrenceDate: null, partIndex: null });
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  renderWithApp(<CategoriesEditor />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Lebensmittel bearbeiten' }));
  expect(await screen.findByText(/1 Buchung nutzt/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Archivieren' }));
  await waitFor(async () => expect(await repo.categories.get(leb.id)).toBeUndefined());
  expect((await repo.transactions.list())[0].categoryId).toBe(leb.id);
  vi.restoreAllMocks();
});

test('clearAllData ohne Bestätigungstext tut nichts', async () => {
  await ensureSeeded();
  await repo.investments.add({ name: 'x', type: 'etf', currentValue: 1, valueDate: '2026-01-01', monthlyContribution: 0, returns: { pessimistic: 0, expected: 0, optimistic: 0 }, goalAmount: null, goalDate: null, history: [] });
  expect(await clearAllData('loeschen')).toBe(false);
  expect(await repo.investments.list()).toHaveLength(1);
  expect(await clearAllData('LÖSCHEN')).toBe(true);
  expect(await repo.investments.list()).toHaveLength(0);
  expect((await repo.categories.list()).length).toBeGreaterThan(10);
});

test('loadSampleData erzeugt Buchungen in 3 Monaten', async () => {
  await ensureSeeded();
  await loadSampleData();
  const txs = await repo.transactions.list();
  const months = new Set(txs.map((t) => monthKey(t.date)));
  expect(months.size).toBeGreaterThanOrEqual(3);
  expect(txs.filter((t) => t.recurringId === null).length).toBeGreaterThan(40);
  expect((await repo.recurrings.list()).some((r) => r.parts.length > 1)).toBe(true);
  expect(await repo.investments.list()).toHaveLength(1);
  expect((await repo.budgets.list()).length).toBeGreaterThan(0);
  expect((await getSettings()).onboardingDone).toBe(true);
});
