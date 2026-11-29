import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuickAdd } from '../../src/features/quickadd/QuickAdd';
import { topCategories } from '../../src/features/quickadd/topCategories';
import { repo } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { todayISO } from '../../src/logic/dates';
import { renderWithApp } from '../render';
import { category, tx } from '../fixtures';

test('Betrag + Kategorie speichert Ausgabe', async () => {
  await ensureSeeded();
  const onClose = vi.fn();
  renderWithApp(<QuickAdd open onClose={onClose} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Betrag'), '3,50');
  await user.click(await screen.findByRole('button', { name: 'Restaurant & Café' }));
  await waitFor(async () => expect(await repo.transactions.list()).toHaveLength(1));
  const [t] = await repo.transactions.list();
  const [giro] = await repo.accounts.list();
  expect(t).toMatchObject({ amount: 350, kind: 'expense', date: todayISO(), recurringId: null, accountId: giro.id });
  expect(onClose).toHaveBeenCalled();
});

test('Einnahme umschalten zeigt Einnahme-Kategorien', async () => {
  await ensureSeeded();
  renderWithApp(<QuickAdd open onClose={() => {}} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Betrag'), '50');
  await user.click(screen.getByRole('button', { name: 'Einnahme' }));
  await user.click(await screen.findByRole('button', { name: 'Erstattungen' }));
  await waitFor(async () => expect((await repo.transactions.list())[0]?.kind).toBe('income'));
});

test('ohne Betrag kein Speichern', async () => {
  await ensureSeeded();
  renderWithApp(<QuickAdd open onClose={() => {}} />);
  expect(await screen.findByRole('button', { name: 'Lebensmittel' })).toBeDisabled();
});

test('Rückgängig entfernt Buchung', async () => {
  await ensureSeeded();
  renderWithApp(<QuickAdd open onClose={() => {}} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Betrag'), '12');
  await user.click(await screen.findByRole('button', { name: 'Lebensmittel' }));
  await user.click(await screen.findByRole('button', { name: 'Rückgängig' }));
  await waitFor(async () => expect(await repo.transactions.list()).toHaveLength(0));
});

test('Notiz und Datum werden übernommen', async () => {
  await ensureSeeded();
  renderWithApp(<QuickAdd open onClose={() => {}} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Betrag'), '20');
  await user.click(screen.getByRole('button', { name: /Details/ }));
  await user.type(screen.getByLabelText('Notiz'), 'Wochenmarkt');
  const date = screen.getByLabelText('Datum');
  await user.clear(date);
  await user.type(date, '2026-11-20');
  await user.click(await screen.findByRole('button', { name: 'Lebensmittel' }));
  await waitFor(async () => expect((await repo.transactions.list())[0]).toMatchObject({ note: 'Wochenmarkt', date: '2026-11-20' }));
});

test('topCategories sortiert nach Häufigkeit der letzten 90 Tage', () => {
  const cats = ['a', 'b', 'c', 'd'].map((id, i) => category({ id, name: id, sortOrder: i }));
  const txs = [
    tx({ date: '2026-11-20', amount: 1, categoryId: 'c' }),
    tx({ date: '2026-11-21', amount: 1, categoryId: 'c' }),
    tx({ date: '2026-11-22', amount: 1, categoryId: 'b' }),
    tx({ date: '2026-01-01', amount: 1, categoryId: 'd' }),
    tx({ date: '2026-01-02', amount: 1, categoryId: 'd' }),
    tx({ date: '2026-01-03', amount: 1, categoryId: 'd' }),
  ];
  expect(topCategories(cats, txs, 'expense', '2026-11-28', 3).map((c) => c.id)).toEqual(['c', 'b', 'a']);
});

test('topCategories ignoriert automatisch gebuchte Fixposten', () => {
  const cats = ['a', 'b', 'c'].map((id, i) => category({ id, name: id, sortOrder: i }));
  const txs = [1, 2, 3].map((d) => tx({ date: `2026-11-0${d}`, amount: 1, categoryId: 'c', recurringId: 'abo' }));
  expect(topCategories(cats, txs, 'expense', '2026-11-28', 2).map((c) => c.id)).toEqual(['a', 'b']);
});

test('Review C2: Schnellerfassung nach Mitternacht nimmt das neue Datum', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  try {
    vi.setSystemTime(new Date(2026, 10, 28, 23, 50));
    await ensureSeeded();
    renderWithApp(<QuickAdd open onClose={() => {}} />);
    vi.setSystemTime(new Date(2026, 10, 29, 0, 30));
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Betrag'), '4');
    await user.click(await screen.findByRole('button', { name: 'Lebensmittel' }));
    await waitFor(async () => expect((await repo.transactions.list())[0]?.date).toBe('2026-11-29'));
  } finally {
    vi.useRealTimers();
  }
});
