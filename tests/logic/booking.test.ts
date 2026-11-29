import { planBookings, materializeRecurring, skipOccurrence, occurrenceKey } from '../../src/logic/booking';
import { repo } from '../../src/data/repo';
import type { NewRecord, Recurring } from '../../src/types';

const mieteData: NewRecord<Recurring> = {
  name: 'Miete', kind: 'expense', type: 'rent', accountId: 'a1', categoryId: 'wohnen',
  interval: 'monthly', startDate: '2026-09-01', endDate: null, amount: 95000, parts: [],
  contract: null, autoBook: true, skippedDates: [],
};
const miete: Recurring = { ...mieteData, id: 'r1', createdAt: 0, updatedAt: 0, deletedAt: null };

test('occurrenceKey', () => expect(occurrenceKey('r1', '2026-11-01', null)).toBe('r1|2026-11-01|all'));

test('holt verpasste Termine nach', () =>
  expect(planBookings([miete], new Set(), '2026-11-28').map((b) => b.date)).toEqual(['2026-09-01', '2026-10-01', '2026-11-01']));

test('Buchung trägt Fixposten-Felder', () => {
  const [b] = planBookings([miete], new Set(), '2026-09-01');
  expect(b).toMatchObject({
    amount: 95000, kind: 'expense', accountId: 'a1', categoryId: 'wohnen', note: 'Miete',
    recurringId: 'r1', occurrenceDate: '2026-09-01', partIndex: null, occurrenceKey: 'r1|2026-09-01|all', toAccountId: null,
  });
});

test('überspringt vorhandene und ausgelassene', () => {
  const r = { ...miete, skippedDates: ['2026-10-01'] };
  expect(planBookings([r], new Set(['r1|2026-09-01|all']), '2026-11-28').map((b) => b.date)).toEqual(['2026-11-01']);
});

test('Enddatum und gelöschte Posten', () => {
  expect(planBookings([{ ...miete, endDate: '2026-10-15' }], new Set(), '2026-11-28')).toHaveLength(2);
  expect(planBookings([{ ...miete, deletedAt: 1 }], new Set(), '2026-11-28')).toHaveLength(0);
});

test('Teilposten mit eigener Kategorie werden getrennt gebucht', () => {
  const r = {
    ...miete, startDate: '2026-11-01', parts: [
      { name: 'Kalt', amount: 80000, categoryId: null },
      { name: 'Strom', amount: 6000, categoryId: 'energie' },
      { name: 'NK', amount: 15000, categoryId: null },
    ],
  };
  const b = planBookings([r], new Set(), '2026-11-28');
  expect(b.map((x) => [x.amount, x.categoryId, x.partIndex, x.note])).toEqual([
    [95000, 'wohnen', null, 'Miete'],
    [6000, 'energie', 1, 'Miete – Strom'],
  ]);
  expect(b[1].occurrenceKey).toBe('r1|2026-11-01|1');
});

test('autoBook=false bucht nichts', () =>
  expect(planBookings([{ ...miete, autoBook: false }], new Set(), '2026-11-28')).toEqual([]));

test('parallele Nachbuchung erzeugt keine Duplikate', async () => {
  await repo.recurrings.add(mieteData);
  const counts = await Promise.all([materializeRecurring('2026-11-28'), materializeRecurring('2026-11-28')]);
  expect(await repo.transactions.list()).toHaveLength(3);
  expect(counts[0] + counts[1]).toBe(3);
});

test('Betragsänderung wirkt nur auf neue Termine', async () => {
  const r = await repo.recurrings.add(mieteData);
  await materializeRecurring('2026-11-28');
  await repo.recurrings.update(r.id, { amount: 99000 });
  await materializeRecurring('2026-12-05');
  const amounts = (await repo.transactions.list()).sort((a, b) => a.date.localeCompare(b.date)).map((t) => t.amount);
  expect(amounts).toEqual([95000, 95000, 95000, 99000]);
});

test('skipOccurrence entfernt Buchung und verhindert Neubuchung', async () => {
  const r = await repo.recurrings.add(mieteData);
  await materializeRecurring('2026-11-28');
  await skipOccurrence(r.id, '2026-11-01');
  await materializeRecurring('2026-11-28');
  expect((await repo.transactions.list()).map((t) => t.date).sort()).toEqual(['2026-09-01', '2026-10-01']);
  expect((await repo.recurrings.get(r.id))?.skippedDates).toEqual(['2026-11-01']);
});

test('gelöschte Fixbuchung wird nicht erneut gebucht', async () => {
  await repo.recurrings.add(mieteData);
  await materializeRecurring('2026-11-28');
  const [first] = await repo.transactions.list();
  await repo.transactions.remove(first.id);
  await materializeRecurring('2026-11-28');
  expect(await repo.transactions.list()).toHaveLength(2);
});

test('Review C1: Teilposten mit eigener Kategorie an Index 0 kollidiert nicht mit dem Rest', () => {
  const r = {
    ...miete, startDate: '2026-11-01', parts: [
      { name: 'Internet', amount: 3999, categoryId: 'abos' },
      { name: 'Kalt', amount: 78000, categoryId: null },
    ],
  };
  const b = planBookings([r], new Set(), '2026-11-28');
  expect(b).toHaveLength(2);
  expect(new Set(b.map((x) => x.occurrenceKey)).size).toBe(2);
});

test('Review C1: beide Buchungen landen in der Datenbank', async () => {
  await repo.recurrings.add({ ...mieteData, startDate: '2026-11-01', parts: [
    { name: 'Internet', amount: 3999, categoryId: 'abos' },
    { name: 'Kalt', amount: 78000, categoryId: null },
  ] });
  expect(await materializeRecurring('2026-11-28')).toBe(2);
  expect((await repo.transactions.list()).map((t) => t.amount).sort()).toEqual([3999, 78000]);
});

test('Review C3: bookedThrough verhindert Nachbuchen nach Bearbeitung', () => {
  const r = { ...miete, startDate: '2026-01-17', bookedThrough: '2026-11-28' };
  expect(planBookings([r], new Set(), '2026-11-28')).toEqual([]);
  expect(planBookings([r], new Set(), '2026-12-17').map((b) => b.date)).toEqual(['2026-12-17']);
});
