import { nextCancellationDeadline, isCancellationSoon } from '../../src/logic/contract';
import type { ContractDetails } from '../../src/types';

const c: ContractDetails = {
  provider: 'X', contractNumber: '', minTermEnd: '2026-12-31',
  notice: { value: 3, unit: 'months' }, renewalMonths: 12, insuranceType: null, note: '',
};

test('verlängert, wenn Frist verpasst', () =>
  expect(nextCancellationDeadline(c, '2026-11-28')).toEqual({ termEnd: '2027-12-31', deadline: '2027-09-30' }));

test('Frist noch offen', () =>
  expect(nextCancellationDeadline(c, '2026-09-01')).toEqual({ termEnd: '2026-12-31', deadline: '2026-09-30' }));

test('Frist genau heute ist noch offen', () =>
  expect(nextCancellationDeadline(c, '2026-09-30')).toEqual({ termEnd: '2026-12-31', deadline: '2026-09-30' }));

test('Tage-Frist', () =>
  expect(nextCancellationDeadline({ ...c, notice: { value: 14, unit: 'days' } }, '2026-11-28')).toEqual({ termEnd: '2026-12-31', deadline: '2026-12-17' }));

test('Wochen-Frist', () =>
  expect(nextCancellationDeadline({ ...c, notice: { value: 4, unit: 'weeks' } }, '2026-11-28')).toEqual({ termEnd: '2026-12-31', deadline: '2026-12-03' }));

test('ohne Verlängerung und verpasst → null', () =>
  expect(nextCancellationDeadline({ ...c, renewalMonths: null }, '2026-11-28')).toBeNull());

test('fehlende Angaben → null', () => {
  expect(nextCancellationDeadline({ ...c, minTermEnd: null }, '2026-11-28')).toBeNull();
  expect(nextCancellationDeadline({ ...c, notice: null }, '2026-11-28')).toBeNull();
});

test('monatliche Verlängerung nach Mindestlaufzeit', () =>
  expect(nextCancellationDeadline({ ...c, minTermEnd: '2025-06-30', renewalMonths: 1, notice: { value: 1, unit: 'months' } }, '2026-11-28'))
    .toEqual({ termEnd: '2026-12-31', deadline: '2026-11-30' }));

test('Laufzeitende am Monatsende bleibt am Monatsende', () =>
  expect(nextCancellationDeadline({ ...c, minTermEnd: '2027-02-28', renewalMonths: 12 }, '2026-11-01'))
    .toEqual({ termEnd: '2027-02-28', deadline: '2026-11-30' }));

test('isCancellationSoon', () => {
  expect(isCancellationSoon('2026-12-20', '2026-11-28')).toBe(true);
  expect(isCancellationSoon('2027-01-15', '2026-11-28')).toBe(false);
  expect(isCancellationSoon('2026-11-27', '2026-11-28')).toBe(false);
});
