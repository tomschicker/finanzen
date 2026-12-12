import { accountRole, accountsWithRole, personalTxs, personalRecurrings } from '../../src/logic/accounts';
import { availableUntilMonthEnd, forecast, type ForecastInput } from '../../src/logic/forecast';
import { account, recurring, tx } from '../fixtures';

const giro = account({ id: 'giro', openingBalance: 200000, openingDate: '2026-11-28' });
const spar = account({ id: 'spar', role: 'savings', openingBalance: 1000000, openingDate: '2026-11-28' });
const tr = account({ id: 'tr', type: 'broker', role: 'investment', openingBalance: 50000, openingDate: '2026-11-28' });
const biz = account({ id: 'biz', role: 'business', openingBalance: 700000, openingDate: '2026-11-28' });

test('accountRole leitet alte Konten aus der Art ab', () => {
  expect(accountRole(account({ id: 'a' }))).toBe('everyday');
  expect(accountRole(account({ id: 'b', type: 'savings' }))).toBe('savings');
  expect(accountRole(account({ id: 'c', type: 'broker' }))).toBe('investment');
  expect(accountRole(biz)).toBe('business');
});

test('accountsWithRole', () =>
  expect(accountsWithRole([giro, spar, tr, biz], ['savings', 'investment']).map((a) => a.id)).toEqual(['spar', 'tr']));

test('personalTxs behält nur Buchungen von Alltagskonten', () => {
  const txs = [
    tx({ date: '2026-11-29', amount: 100, accountId: 'giro' }),
    tx({ date: '2026-11-29', amount: 200, accountId: 'biz' }),
    tx({ date: '2026-11-29', amount: 300, accountId: 'spar', kind: 'income' }),
    tx({ date: '2026-11-29', amount: 400, accountId: 'unbekannt' }),
  ];
  expect(personalTxs(txs, [giro, spar, biz]).map((t) => t.amount)).toEqual([100, 400]);
});

test('personalRecurrings ohne Geschäfts-, Spar- und Investmentkonten', () => {
  const rs = [recurring({ id: 'a', amount: 1, startDate: '2026-01-01' }), recurring({ id: 'b', amount: 1, startDate: '2026-01-01', accountId: 'biz' })];
  expect(personalRecurrings(rs, [giro, biz]).map((r) => r.id)).toEqual(['a']);
});

const base: ForecastInput = {
  accounts: [giro, spar, tr, biz],
  txs: [
    tx({ date: '2026-10-01', amount: 60000, accountId: 'giro' }),
    tx({ date: '2026-10-05', amount: 999999, accountId: 'biz' }),
  ],
  recurrings: [
    recurring({ id: 'gehalt', kind: 'income', amount: 300000, startDate: '2026-01-01' }),
    recurring({ id: 'kunde', kind: 'income', amount: 500000, startDate: '2026-01-30', accountId: 'biz' }),
    recurring({ id: 'zins', kind: 'income', amount: 1000, startDate: '2026-01-01', accountId: 'spar' }),
  ],
  budgets: [], categories: [], investments: [], today: '2026-11-28', avgMonths: 3,
};

test('Verfügbar zählt nur Alltagskonten und deren Fixposten', () => {
  // 2.000 € Giro, Ø variabel nur Giro (600 €) × 2/30 = 40 €; Geschäftseinnahme am 30.11. zählt nicht
  expect(availableUntilMonthEnd(base)).toBe(200000 - 4000);
});

test('Prognose: Kontostand nur Alltag, Vermögen mit Spar- und Investmentkonto, ohne Geschäftskonto', () => {
  const f = forecast(base, 2);
  expect(f[0].balance).toBe(196000);
  expect(f[0].netWorth).toBe(196000 + 1000000 + 50000);
  expect(f[1].balance - f[0].balance).toBe(300000 - 60000);
  expect(f[1].netWorth - f[0].netWorth).toBe(300000 - 60000 + 1000);
});
