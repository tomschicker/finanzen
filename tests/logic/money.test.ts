import { parseAmount, formatEUR } from '../../src/logic/money';

const n = (s: string) => s.replace(/\u00a0/g, ' ');

test.each([
  ['3,50', 350], ['3.50', 350], ['1.234,56', 123456], ['12', 1200],
  ['0,5', 50], [',99', 99], [' 7,00 ', 700], ['1234.5', 123450], ['1.234', 123400],
  ['1.234.567,89', 123456789], ['1,234.56', 123456],
])('parseAmount(%s) = %i', (input, expected) => expect(parseAmount(input)).toBe(expected));

test.each(['', '0', '0,00', 'abc', '-5', '3,5,0', '3,50 €x', '.', ','])('parseAmount(%s) = null', (input) =>
  expect(parseAmount(input)).toBeNull());

test('formatEUR', () => {
  expect(n(formatEUR(123456))).toBe('1.234,56 €');
  expect(n(formatEUR(0))).toBe('0,00 €');
  expect(n(formatEUR(-350, { signed: true }))).toBe('-3,50 €');
  expect(n(formatEUR(350, { signed: true }))).toBe('+3,50 €');
});
