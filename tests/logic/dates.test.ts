import {
  todayISO, addDays, addMonthsClamped, monthKey, addMonthsKey, monthRange, formatDateDE, formatMonthDE, daysInMonth, compareISO,
} from '../../src/logic/dates';

test('todayISO nutzt lokales Datum um 00:30', () => {
  expect(todayISO(new Date(2026, 10, 28, 0, 30))).toBe('2026-11-28');
});
test('todayISO kurz vor Mitternacht', () => {
  expect(todayISO(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
});
test('addDays über Monats- und Jahresgrenze', () => {
  expect(addDays('2026-11-28', 7)).toBe('2026-12-05');
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
});
test('addMonthsClamped', () => {
  expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
  expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29');
  expect(addMonthsClamped('2026-02-28', 1, 31)).toBe('2026-03-31');
  expect(addMonthsClamped('2026-12-31', -3)).toBe('2026-09-30');
  expect(addMonthsClamped('2026-11-15', 14)).toBe('2028-01-15');
});
test('monthKey / addMonthsKey', () => {
  expect(monthKey('2026-11-28')).toBe('2026-11');
  expect(addMonthsKey('2026-11', 2)).toBe('2027-01');
  expect(addMonthsKey('2026-01', -1)).toBe('2025-12');
});
test('monthRange', () => {
  expect(monthRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  expect(daysInMonth('2028-02')).toBe(29);
});
test('Formatierung', () => {
  expect(formatDateDE('2026-11-28')).toBe('28.11.2026');
  expect(formatMonthDE('2026-11')).toBe('November 2026');
});
test('compareISO', () => {
  expect(compareISO('2026-01-02', '2026-01-10')).toBeLessThan(0);
});
