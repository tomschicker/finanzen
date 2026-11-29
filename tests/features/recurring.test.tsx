import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { groupRecurring } from '../../src/features/recurring/groupRecurring';
import { RecurringForm } from '../../src/features/recurring/RecurringForm';
import RecurringDetail from '../../src/features/recurring/RecurringDetail';
import RecurringPage from '../../src/features/recurring/RecurringPage';
import { repo } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { addDays, addMonthsClamped, formatDateDE, todayISO } from '../../src/logic/dates';
import { nextCancellationDeadline } from '../../src/logic/contract';
import { renderWithApp } from '../render';
import { recurring } from '../fixtures';
import type { ContractDetails, NewRecord, Recurring } from '../../src/types';

const n = (s: string | null) => (s ?? '').replace(/ /g, ' ');

test('groupRecurring rechnet auf Monat und Jahr um', () => {
  const groups = groupRecurring([
    recurring({ id: 'haft', type: 'insurance', interval: 'yearly', amount: 36000, startDate: '2026-01-01' }),
    recurring({ id: 'hausrat', type: 'insurance', amount: 1000, startDate: '2026-01-01' }),
    recurring({ id: 'netflix', type: 'subscription', amount: 1399, startDate: '2026-01-03' }),
    recurring({ id: 'gehalt', type: 'salary', kind: 'income', amount: 300000, startDate: '2026-01-01' }),
    recurring({ id: 'weg', type: 'insurance', amount: 999, startDate: '2026-01-01', deletedAt: 1 }),
  ]);
  expect(groups.map((g) => g.title)).toEqual(['Versicherungen', 'Abos', 'Einnahmen']);
  expect(groups[0]).toMatchObject({ monthly: 4000, yearly: 48000 });
  expect(groups[0].items.map((r) => r.id)).toEqual(['haft', 'hausrat']);
  expect(groups[2]).toMatchObject({ monthly: 300000 });
});

async function seeded() {
  await ensureSeeded();
  const [giro] = await repo.accounts.list();
  const cats = await repo.categories.list();
  return { giro, wohnen: cats.find((c) => c.name === 'Wohnen')! };
}

test('Formular mit drei Teilposten speichert Aufschlüsselung', async () => {
  await seeded();
  const onDone = vi.fn();
  renderWithApp(<RecurringForm onDone={onDone} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Name'), 'Wohnung');
  await user.click(screen.getByLabelText('In Teilposten aufschlüsseln'));
  const parts: [string, string][] = [['Kaltmiete', '800'], ['Nebenkosten', '150'], ['Strom', '60']];
  for (const [i, [name, amount]] of parts.entries()) {
    if (i > 0) await user.click(screen.getByRole('button', { name: 'Teilposten hinzufügen' }));
    await user.type(screen.getByLabelText(`Teilposten ${i + 1} Name`), name);
    await user.type(screen.getByLabelText(`Teilposten ${i + 1} Betrag`), amount);
  }
  expect(n(screen.getByTestId('parts-sum').textContent)).toBe('Summe: 1.010,00 €');
  await user.click(screen.getByRole('button', { name: 'Speichern' }));
  await waitFor(async () => expect(await repo.recurrings.list()).toHaveLength(1));
  const [r] = await repo.recurrings.list();
  expect(r.parts.map((p) => [p.name, p.amount])).toEqual([['Kaltmiete', 80000], ['Nebenkosten', 15000], ['Strom', 6000]]);
  expect(onDone).toHaveBeenCalledWith(r.id);
});

test('Speichern mit Start in der Vergangenheit bucht nach', async () => {
  await seeded();
  renderWithApp(<RecurringForm onDone={() => {}} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Name'), 'Miete');
  await user.type(screen.getByLabelText('Betrag'), '950');
  const start = screen.getByLabelText('Erster Termin');
  await user.clear(start);
  await user.type(start, addMonthsClamped(todayISO(), -2));
  expect(await screen.findByText('Es werden 3 vergangene Termine nachgebucht.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Speichern' }));
  await waitFor(async () => expect(await repo.transactions.list()).toHaveLength(3));
});

test('Pflichtangaben werden geprüft', async () => {
  await seeded();
  renderWithApp(<RecurringForm onDone={() => {}} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Speichern' }));
  expect(await screen.findByText('Bitte einen Namen eingeben.')).toBeInTheDocument();
  expect(await repo.recurrings.list()).toHaveLength(0);
});

const contract: ContractDetails = {
  provider: 'Telko', contractNumber: '123', minTermEnd: '2026-12-31', notice: { value: 3, unit: 'months' },
  renewalMonths: 12, insuranceType: null, note: '',
};

async function addHandy(): Promise<Recurring> {
  const { giro } = await seeded();
  const data: NewRecord<Recurring> = {
    name: 'Handyvertrag', kind: 'expense', type: 'contract', accountId: giro.id, categoryId: null, interval: 'monthly',
    startDate: '2026-01-15', endDate: null, amount: 2999, parts: [], contract, autoBook: false, skippedDates: [],
  };
  return repo.recurrings.add(data);
}

test('Detail zeigt Kündigungsfrist und Kosten', async () => {
  const r = await addHandy();
  renderWithApp(<Routes><Route path="/vertraege/:id" element={<RecurringDetail />} /></Routes>, { route: `/vertraege/${r.id}` });
  const dl = nextCancellationDeadline(contract, todayISO())!;
  expect(await screen.findByText(`bis ${formatDateDE(dl.deadline)} kündbar`)).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Handyvertrag' })).toBeInTheDocument();
  expect(n(screen.getByTestId('yearly').textContent)).toContain('359,88 €');
});

test('Termin auslassen merkt Datum', async () => {
  const r = await addHandy();
  renderWithApp(<Routes><Route path="/vertraege/:id" element={<RecurringDetail />} /></Routes>, { route: `/vertraege/${r.id}` });
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /Nächsten Termin auslassen/ }));
  await waitFor(async () => expect((await repo.recurrings.get(r.id))?.skippedDates).toHaveLength(1));
});

test('Übersicht zeigt Gruppen und Summen', async () => {
  await addHandy();
  renderWithApp(<RecurringPage />);
  expect(await screen.findByText('Handyvertrag')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Verträge & Fixkosten' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'Verträge' })).toBeInTheDocument();
  expect(n(screen.getByTestId('fixed-monthly').textContent)).toContain('29,99 €');
});

test('Review C3: Termin verschieben bucht Vergangenes nicht doppelt', async () => {
  const { giro } = await seeded();
  const start = addMonthsClamped(todayISO(), -3);
  const r = await repo.recurrings.add({
    name: 'Netflix', kind: 'expense', type: 'subscription', accountId: giro.id, categoryId: null, interval: 'monthly',
    startDate: start, endDate: null, amount: 1399, parts: [], contract: null, autoBook: true, skippedDates: [],
  });
  const { materializeRecurring } = await import('../../src/logic/booking');
  await materializeRecurring(todayISO());
  const before = (await repo.transactions.list()).length;
  renderWithApp(<RecurringForm initial={r} onDone={() => {}} />);
  const user = userEvent.setup();
  const startInput = screen.getByLabelText('Erster Termin');
  await user.clear(startInput);
  await user.type(startInput, addDays(start, 2));
  expect(screen.getByText(/Bereits gebuchte Termine bleiben unverändert/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Speichern' }));
  await waitFor(async () => expect((await repo.recurrings.get(r.id))?.startDate).toBe(addDays(start, 2)));
  expect((await repo.transactions.list()).length).toBe(before);
});
