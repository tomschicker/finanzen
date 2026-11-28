import { availableUntilMonthEnd, forecast, type ForecastInput } from '../../src/logic/forecast';
import { account, budget, category, recurring, tx } from '../fixtures';
import type { Investment } from '../../src/types';

// Giro 2.000 € am 28.11., Gehalt 3.000 € am 1., Miete 950 € am 1., Netflix 13,99 € am 3., Ø variabel 600 €/Monat
const base: ForecastInput = {
  accounts: [account({ id: 'giro', openingBalance: 200000, openingDate: '2026-11-28' })],
  txs: [
    tx({ date: '2026-08-10', amount: 60000 }),
    tx({ date: '2026-09-10', amount: 60000 }),
    tx({ date: '2026-10-10', amount: 60000 }),
  ],
  recurrings: [
    recurring({ id: 'gehalt', kind: 'income', amount: 300000, startDate: '2026-01-01' }),
    recurring({ id: 'miete', amount: 95000, startDate: '2026-01-01' }),
    recurring({ id: 'netflix', amount: 1399, startDate: '2026-01-03' }),
  ],
  budgets: [],
  categories: [],
  investments: [],
  today: '2026-11-28',
  avgMonths: 3,
};
const noWhatIf = { removedRecurringIds: [], incomeDeltaMonthly: 0, contributionDeltaMonthly: 0 };

test('verfügbar bis Monatsende', () => {
  // Netflix am 03.12. liegt nach Monatsende; Restanteil variabel = 600 € × 2/30 = 40 €
  expect(availableUntilMonthEnd(base)).toBe(200000 - 4000);
});

test('ausstehende Fixposten im Monat werden berücksichtigt', () => {
  const i = { ...base, recurrings: [...base.recurrings, recurring({ id: 'strom', amount: 6000, startDate: '2026-01-30' }), recurring({ id: 'bonus', kind: 'income', amount: 10000, startDate: '2026-01-29', skippedDates: [] })] };
  expect(availableUntilMonthEnd(i)).toBe(200000 - 6000 + 10000 - 4000);
});

test('ausgelassene Termine zählen nicht', () => {
  const i = { ...base, recurrings: [recurring({ id: 'strom', amount: 6000, startDate: '2026-01-30', skippedDates: ['2026-11-30'] })] };
  expect(availableUntilMonthEnd(i)).toBe(200000 - 4000);
});

test('Restbudget als Untergrenze der erwarteten Ausgaben', () => {
  const i = { ...base, categories: [category({ id: 'leb', name: 'Lebensmittel' })], budgets: [budget({ categoryId: 'leb', amount: 40000, validFrom: '2026-01' })] };
  // Budget 400 € im November, noch nichts ausgegeben → 400 € statt 40 €
  expect(availableUntilMonthEnd(i)).toBe(200000 - 40000);
});

test('12-Monats-Prognose wächst um Monatsüberschuss', () => {
  const f = forecast(base, 12);
  expect(f).toHaveLength(12);
  expect(f[0]).toMatchObject({ month: '2026-11', balance: 196000 });
  expect(f[1].month).toBe('2026-12');
  expect(f[1].balance - f[0].balance).toBe(300000 - 95000 - 1399 - 60000);
});

test('Was-wäre-wenn: Netflix kündigen', () => {
  const a = forecast(base, 12);
  const b = forecast(base, 12, { ...noWhatIf, removedRecurringIds: ['netflix'] });
  expect(b[11].balance - a[11].balance).toBe(11 * 1399);
});

test('Was-wäre-wenn: Einkommen und Sparrate', () => {
  const a = forecast(base, 3);
  const b = forecast(base, 3, { ...noWhatIf, incomeDeltaMonthly: 10000, contributionDeltaMonthly: 5000 });
  expect(b[2].balance - a[2].balance).toBe(2 * (10000 - 5000));
  expect(b[2].netWorth - a[2].netWorth).toBe(2 * 10000);
});

test('Enddatum eines Kredits wird beachtet', () => {
  const kredit = recurring({ id: 'kredit', amount: 20000, startDate: '2026-01-15', endDate: '2027-02-01' });
  const a = forecast(base, 5);
  const b = forecast({ ...base, recurrings: [...base.recurrings, kredit] }, 5);
  expect(a.map((x, i) => x.balance - b[i].balance)).toEqual([0, 20000, 40000, 40000, 40000]);
});

test('Gesamtvermögen enthält Anlagen', () => {
  const inv = { id: 'etf', currentValue: 1000000, monthlyContribution: 0, returns: { pessimistic: 0, expected: 0, optimistic: 0 } } as Investment;
  const f = forecast({ ...base, investments: [{ ...inv, deletedAt: null }] }, 2);
  expect(f[1].netWorth - f[1].balance).toBe(1000000);
});

test('ohne Daten hasEnoughData = false', () => {
  expect(forecast({ ...base, txs: [] }, 3)[0].hasEnoughData).toBe(false);
  expect(forecast(base, 3)[0].hasEnoughData).toBe(true);
});
