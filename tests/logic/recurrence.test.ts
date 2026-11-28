import { occurrencesBetween, recurringTotal, monthlyEquivalent, yearlyEquivalent, nextOccurrence } from '../../src/logic/recurrence';

test('Monatsende bleibt erhalten', () => {
  expect(occurrencesBetween({ interval: 'monthly', startDate: '2026-01-31', endDate: null }, '2026-01-01', '2026-04-30'))
    .toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
});

test('vierteljährlich mit Enddatum', () => {
  expect(occurrencesBetween({ interval: 'quarterly', startDate: '2026-01-15', endDate: '2026-08-01' }, '2026-01-01', '2026-12-31'))
    .toEqual(['2026-01-15', '2026-04-15', '2026-07-15']);
});

test('wöchentlich', () => {
  expect(occurrencesBetween({ interval: 'weekly', startDate: '2026-11-02', endDate: null }, '2026-11-01', '2026-11-20'))
    .toEqual(['2026-11-02', '2026-11-09', '2026-11-16']);
});

test('Zeitraum weit nach dem Start', () => {
  expect(occurrencesBetween({ interval: 'yearly', startDate: '2020-03-10', endDate: null }, '2026-01-01', '2027-12-31'))
    .toEqual(['2026-03-10', '2027-03-10']);
  expect(occurrencesBetween({ interval: 'weekly', startDate: '2020-01-06', endDate: null }, '2026-11-23', '2026-11-30'))
    .toEqual(['2026-11-23', '2026-11-30']);
});

test('vor Start keine Termine', () =>
  expect(occurrencesBetween({ interval: 'monthly', startDate: '2026-12-01', endDate: null }, '2026-11-01', '2026-11-30')).toEqual([]));

test('Teilposten summieren', () =>
  expect(recurringTotal({ amount: 0, parts: [{ name: 'Kalt', amount: 80000, categoryId: null }, { name: 'NK', amount: 15000, categoryId: null }] })).toBe(95000));

test('ohne Teilposten gilt amount', () => expect(recurringTotal({ amount: 1399, parts: [] })).toBe(1399));

test('Umrechnung', () => {
  expect(monthlyEquivalent({ interval: 'yearly', amount: 36000, parts: [] })).toBe(3000);
  expect(monthlyEquivalent({ interval: 'weekly', amount: 1000, parts: [] })).toBe(4333);
  expect(monthlyEquivalent({ interval: 'quarterly', amount: 9000, parts: [] })).toBe(3000);
  expect(yearlyEquivalent({ interval: 'monthly', amount: 1399, parts: [] })).toBe(16788);
  expect(yearlyEquivalent({ interval: 'weekly', amount: 1000, parts: [] })).toBe(52000);
});

test('nextOccurrence', () => {
  expect(nextOccurrence({ interval: 'monthly', startDate: '2026-01-03', endDate: null }, '2026-11-28')).toBe('2026-12-03');
  expect(nextOccurrence({ interval: 'monthly', startDate: '2026-01-03', endDate: '2026-11-30' }, '2026-11-28')).toBeNull();
});
