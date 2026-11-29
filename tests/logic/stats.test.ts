import {
  isFixed, hasFullMonthOfData, rangeSummary, accountBalance, totalBalance, monthSummary, spendingByCategory, budgetForMonth, budgetStatus, cashflowByMonth, avgVariableExpense,
} from '../../src/logic/stats';
import { tx, account, category, budget } from '../fixtures';

const giro = account({ id: 'giro', openingBalance: 100000, openingDate: '2026-11-01' });
const tagesgeld = account({ id: 'tg', type: 'savings' });
const archiv = account({ id: 'alt', openingBalance: 99999, archived: true });

const lebensmittel = category({ id: 'leb', name: 'Lebensmittel' });
const bio = category({ id: 'bio', name: 'Bio-Markt', parentId: 'leb' });
const wohnen = category({ id: 'wohn', name: 'Wohnen' });
const cafe = category({ id: 'cafe', name: 'Café' });
const cats = [lebensmittel, bio, wohnen, cafe];

const txs = [
  tx({ date: '2026-11-01', amount: 300000, kind: 'income', recurringId: 'gehalt' }),
  tx({ date: '2026-11-01', amount: 95000, categoryId: 'wohn', recurringId: 'miete' }),
  tx({ date: '2026-11-03', amount: 350, categoryId: 'cafe' }),
  tx({ date: '2026-11-04', amount: 50000, kind: 'transfer', toAccountId: 'tg' }),
  tx({ date: '2026-11-05', amount: 8000, categoryId: 'leb' }),
  tx({ date: '2026-11-06', amount: 4000, categoryId: 'bio' }),
  tx({ date: '2026-11-07', amount: 2000, categoryId: 'leb', recurringId: 'lieferabo' }),
  tx({ date: '2026-11-08', amount: 77777, categoryId: 'leb', deletedAt: 1 }),
  tx({ date: '2026-12-01', amount: 1000, categoryId: 'leb' }),
];

test('isFixed', () => {
  expect(isFixed(txs[1])).toBe(true);
  expect(isFixed(txs[2])).toBe(false);
});

test('accountBalance mit Umbuchung', () => {
  expect(accountBalance(giro, txs, '2026-11-30')).toBe(100000 + 300000 - 95000 - 350 - 50000 - 8000 - 4000 - 2000);
  expect(accountBalance(tagesgeld, txs, '2026-11-30')).toBe(50000);
});

test('accountBalance bis Stichtag und ab Anfangsdatum', () => {
  expect(accountBalance(giro, txs, '2026-11-02')).toBe(100000 + 300000 - 95000);
  const vorher = [tx({ date: '2026-10-15', amount: 5000 })];
  expect(accountBalance(giro, vorher, '2026-11-30')).toBe(100000);
});

test('totalBalance ignoriert archivierte Konten', () => {
  expect(totalBalance([giro, tagesgeld, archiv], txs, '2026-11-30')).toBe(
    accountBalance(giro, txs, '2026-11-30') + 50000,
  );
});

test('monthSummary trennt fix/variabel', () =>
  expect(monthSummary(txs, '2026-11')).toEqual({
    income: 300000, fixedIncome: 300000, fixedExpense: 97000, variableExpense: 12350, net: 300000 - 97000 - 12350,
  }));

test('rangeSummary über mehrere Monate', () =>
  expect(rangeSummary(txs, '2026-11-01', '2026-12-31')).toEqual({
    income: 300000, fixedIncome: 300000, fixedExpense: 97000, variableExpense: 13350, net: 300000 - 97000 - 13350,
  }));

test('spendingByCategory nur variabel', () =>
  expect(spendingByCategory(txs, cats, '2026-11-01', '2026-11-30', true, true)).toEqual([
    { categoryId: 'leb', amount: 12000 },
    { categoryId: 'cafe', amount: 350 },
  ]));

test('spendingByCategory mit und ohne Rollup', () => {
  expect(spendingByCategory(txs, cats, '2026-11-01', '2026-11-30', false)).toEqual([
    { categoryId: 'wohn', amount: 95000 },
    { categoryId: 'leb', amount: 10000 },
    { categoryId: 'bio', amount: 4000 },
    { categoryId: 'cafe', amount: 350 },
  ]);
  expect(spendingByCategory(txs, cats, '2026-11-01', '2026-11-30', true)).toEqual([
    { categoryId: 'wohn', amount: 95000 },
    { categoryId: 'leb', amount: 14000 },
    { categoryId: 'cafe', amount: 350 },
  ]);
});

test('budgetForMonth nimmt jüngstes gültiges', () => {
  const bs = [budget({ categoryId: 'c', validFrom: '2026-01', amount: 30000 }), budget({ categoryId: 'c', validFrom: '2026-10', amount: 40000 })];
  expect(budgetForMonth(bs, 'c', '2026-09')).toBe(30000);
  expect(budgetForMonth(bs, 'c', '2026-11')).toBe(40000);
  expect(budgetForMonth(bs, 'c', '2025-12')).toBeNull();
});

test('Budget ignoriert Fixbuchungen und zählt Unterkategorien', () => {
  const s = budgetStatus([budget({ categoryId: 'leb', amount: 40000, validFrom: '2026-01' })], txs, cats, '2026-11');
  expect(s).toEqual([{ categoryId: 'leb', budget: 40000, spent: 12000, ratio: 0.3 }]);
});

test('Budget mit Betrag 0 wird nicht angezeigt', () => {
  expect(budgetStatus([budget({ categoryId: 'leb', amount: 0, validFrom: '2026-01' })], txs, cats, '2026-11')).toEqual([]);
});

test('cashflowByMonth', () => {
  expect(cashflowByMonth(txs, '2026-11', '2026-12')).toEqual([
    { month: '2026-11', income: 300000, fixed: 97000, variable: 12350, surplus: 300000 - 97000 - 12350 },
    { month: '2026-12', income: 0, fixed: 0, variable: 1000, surplus: -1000 },
  ]);
});

test('Review I6: angebrochener erster Monat zählt nicht', () => {
  const txs2 = [
    tx({ date: '2026-10-05', amount: 60000 }),
    tx({ date: '2026-11-05', amount: 99999 }),
  ];
  expect(avgVariableExpense(txs2, '2026-11-28', 3)).toBe(0);
  expect(avgVariableExpense(txs2, '2026-12-03', 3)).toBe(99999);
  expect(hasFullMonthOfData(txs2, '2026-11-28')).toBe(false);
  expect(hasFullMonthOfData(txs2, '2026-12-03')).toBe(true);
  expect(avgVariableExpense([tx({ date: '2026-10-01', amount: 60000 })], '2026-11-28', 3)).toBe(60000);
  expect(avgVariableExpense([], '2026-11-28', 3)).toBe(0);
});

test('avgVariableExpense über mehrere Monate', () => {
  const txs3 = [
    tx({ date: '2026-08-01', amount: 30000 }),
    tx({ date: '2026-09-05', amount: 50000 }),
    tx({ date: '2026-10-05', amount: 70000 }),
    tx({ date: '2026-10-06', amount: 5000, recurringId: 'x' }),
  ];
  expect(avgVariableExpense(txs3, '2026-11-28', 3)).toBe(50000);
  expect(avgVariableExpense(txs3, '2026-11-28', 2)).toBe(60000);
});
