import { monthlyRate, projectInvestment, monthsToGoal } from '../../src/logic/invest';

const zero = { pessimistic: 0, expected: 0, optimistic: 0 };
const std = { pessimistic: 0.02, expected: 0.05, optimistic: 0.07 };

test('monthlyRate', () => {
  expect((1 + monthlyRate(0.05)) ** 12).toBeCloseTo(1.05, 10);
  expect(monthlyRate(0)).toBe(0);
});

test('Index 0 ist der Startwert', () =>
  expect(projectInvestment({ currentValue: 5000, monthlyContribution: 100, returns: std }, 3, 'expected')[0]).toEqual({ month: 0, value: 5000, contributed: 0 }));

test('ohne Rendite = Summe der Raten', () =>
  expect(projectInvestment({ currentValue: 0, monthlyContribution: 10000, returns: zero }, 12, 'expected')[12])
    .toEqual({ month: 12, value: 120000, contributed: 120000 }));

test('5 % p. a. auf 10.000 € nach 12 Monaten', () => {
  const v = projectInvestment({ currentValue: 1000000, monthlyContribution: 0, returns: std }, 12, 'expected')[12].value;
  expect(Math.abs(v - 1050000)).toBeLessThanOrEqual(1);
});

test('Szenarien geordnet', () => {
  const inv = { currentValue: 100000, monthlyContribution: 10000, returns: std };
  const p = projectInvestment(inv, 120, 'pessimistic')[120].value;
  const e = projectInvestment(inv, 120, 'expected')[120].value;
  const o = projectInvestment(inv, 120, 'optimistic')[120].value;
  expect(p).toBeLessThan(e);
  expect(e).toBeLessThan(o);
});

test('extraMonthly erhöht Rate', () =>
  expect(projectInvestment({ currentValue: 0, monthlyContribution: 10000, returns: zero }, 2, 'expected', 5000)[2].value).toBe(30000));

test('monthsToGoal', () => {
  expect(monthsToGoal({ currentValue: 0, monthlyContribution: 10000, returns: zero, goalAmount: 120000 }, 'expected')).toBe(12);
  expect(monthsToGoal({ currentValue: 200000, monthlyContribution: 0, returns: zero, goalAmount: 120000 }, 'expected')).toBe(0);
  expect(monthsToGoal({ currentValue: 0, monthlyContribution: 0, returns: zero, goalAmount: 120000 }, 'expected')).toBeNull();
  expect(monthsToGoal({ currentValue: 0, monthlyContribution: 100, returns: zero, goalAmount: null }, 'expected')).toBeNull();
});
