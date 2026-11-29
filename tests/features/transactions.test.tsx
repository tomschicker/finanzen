import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { filterTransactions } from '../../src/features/transactions/filterTransactions';
import { TransactionForm } from '../../src/features/transactions/TransactionForm';
import TransactionsPage from '../../src/features/transactions/TransactionsPage';
import { repo } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { renderWithApp } from '../render';
import { category, tx } from '../fixtures';
import { formatDayDE, todayISO } from '../../src/logic/dates';

const cats = [category({ id: 'leb', name: 'Lebensmittel' }), category({ id: 'cafe', name: 'Café' })];
const a = tx({ date: '2026-11-03', amount: 350, categoryId: 'cafe', note: 'Latte' });
const b = tx({ date: '2026-11-05', amount: 2000, categoryId: 'leb', note: 'Wochenmarkt' });
const c = tx({ date: '2026-11-05', amount: 999, categoryId: 'leb', note: '' });
const d = tx({ date: '2026-10-20', amount: 100000, kind: 'income', categoryId: null, note: 'Gehalt' });
const all = [a, b, c, d];

test('filterTransactions sortiert absteigend nach Datum, dann Erfassung', () =>
  expect(filterTransactions(all, {}, cats).map((t) => t.id)).toEqual([c.id, b.id, a.id, d.id]));

test('filterTransactions nach Zeitraum', () =>
  expect(filterTransactions(all, { from: '2026-11-01', to: '2026-11-04' }, cats)).toEqual([a]));

test('filterTransactions Text in Notiz und Kategorie', () => {
  expect(filterTransactions(all, { text: 'markt' }, cats)).toEqual([b]);
  expect(filterTransactions(all, { text: 'café' }, cats)).toEqual([a]);
});

test('filterTransactions nach Art, Kategorie und ohne gelöschte', () => {
  expect(filterTransactions(all, { kind: 'income' }, cats)).toEqual([d]);
  expect(filterTransactions(all, { categoryIds: ['leb'] }, cats).map((t) => t.id)).toEqual([c.id, b.id]);
  expect(filterTransactions([{ ...a, deletedAt: 1 }], {}, cats)).toEqual([]);
});

async function setup() {
  await ensureSeeded();
  const giro = (await repo.accounts.list())[0];
  const tg = await repo.accounts.add({ name: 'Tagesgeld', type: 'savings', openingBalance: 0, openingDate: '2026-01-01', archived: false });
  return { giro, tg };
}

test('Umbuchung ohne Gegenkonto wird nicht gespeichert', async () => {
  await setup();
  const onDone = vi.fn();
  renderWithApp(<TransactionForm onDone={onDone} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Umbuchung' }));
  await user.type(screen.getByLabelText('Betrag'), '500');
  await user.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(await screen.findByText('Bitte ein anderes Gegenkonto wählen.')).toBeInTheDocument();
  expect(await repo.transactions.list()).toHaveLength(0);
  expect(onDone).not.toHaveBeenCalled();
});

test('Umbuchung mit Gegenkonto', async () => {
  const { tg } = await setup();
  renderWithApp(<TransactionForm onDone={() => {}} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Umbuchung' }));
  await user.type(screen.getByLabelText('Betrag'), '500');
  await user.selectOptions(await screen.findByLabelText('Auf Konto'), tg.id);
  await user.click(screen.getByRole('button', { name: 'Speichern' }));
  await waitFor(async () => expect((await repo.transactions.list())[0]).toMatchObject({ kind: 'transfer', toAccountId: tg.id, amount: 50000, categoryId: null }));
});

test('Bearbeiten ändert Betrag, Löschen ist Soft-Delete', async () => {
  const { giro } = await setup();
  const t = await repo.transactions.add({
    date: '2026-11-05', amount: 2000, kind: 'expense', accountId: giro.id, toAccountId: null, categoryId: null, note: 'x',
    recurringId: null, occurrenceDate: null, partIndex: null,
  });
  const onDone = vi.fn();
  const { unmount } = renderWithApp(<TransactionForm initial={t} onDone={onDone} />);
  const user = userEvent.setup();
  const amount = screen.getByLabelText('Betrag');
  await user.clear(amount);
  await user.type(amount, '25,50');
  await user.click(screen.getByRole('button', { name: 'Speichern' }));
  await waitFor(async () => expect((await repo.transactions.get(t.id))?.amount).toBe(2550));
  unmount();

  renderWithApp(<TransactionForm initial={(await repo.transactions.get(t.id))!} onDone={onDone} />);
  await user.click(screen.getByRole('button', { name: 'Löschen' }));
  await waitFor(async () => expect(await repo.transactions.get(t.id)).toBeUndefined());
});

test('Liste zeigt Buchungen gruppiert nach Tag', async () => {
  const { giro } = await setup();
  const base = { kind: 'expense' as const, accountId: giro.id, toAccountId: null, categoryId: null, recurringId: null, occurrenceDate: null, partIndex: null };
  const today = todayISO();
  await repo.transactions.add({ ...base, date: today, amount: 2000, note: 'Wochenmarkt' });
  await repo.transactions.add({ ...base, date: today, amount: 350, note: 'Latte' });
  renderWithApp(<TransactionsPage />);
  expect(await screen.findByText('Wochenmarkt')).toBeInTheDocument();
  expect(screen.getByText('Latte')).toBeInTheDocument();
  expect(screen.getByText(formatDayDE(today))).toBeInTheDocument();
  expect(formatDayDE('2026-11-05')).toBe('Do., 05.11.');
});
