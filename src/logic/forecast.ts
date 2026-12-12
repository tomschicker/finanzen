import { addDays, addMonthsKey, daysInMonth, diffDays, monthKey, monthRange } from './dates';
import { occurrencesBetween, recurringTotal } from './recurrence';
import { avgVariableExpense, budgetStatus, hasFullMonthOfData, totalBalance } from './stats';
import { projectInvestment } from './invest';
import { accountsWithRole, personalRecurrings, personalTxs, recurringsOnRoles } from './accounts';
import type { Account, Budget, Category, Cents, ISODate, Investment, MonthKey, Recurring, Transaction } from '../types';

export interface ForecastInput {
  accounts: Account[];
  txs: Transaction[];
  recurrings: Recurring[];
  budgets: Budget[];
  categories: Category[];
  investments: Investment[];
  today: ISODate;
  avgMonths: number;
}

export interface WhatIf {
  removedRecurringIds: string[];
  incomeDeltaMonthly: Cents;
  contributionDeltaMonthly: Cents;
}

export interface ForecastPoint {
  month: MonthKey;
  balance: Cents;
  netWorth: Cents;
  hasEnoughData: boolean;
}

/** Summe der Fixposten (Einnahmen +, Ausgaben −) mit Termin im Zeitraum. */
function fixedNet(recurrings: Recurring[], from: ISODate, to: ISODate, removed: string[]): Cents {
  let sum = 0;
  for (const r of recurrings) {
    if (r.deletedAt !== null || removed.includes(r.id)) continue;
    const n = occurrencesBetween(r, from, to).filter((d) => !r.skippedDates.includes(d)).length;
    sum += (r.kind === 'income' ? 1 : -1) * n * recurringTotal(r);
  }
  return sum;
}

/** Nur Alltagskonten zählen als „verfügbar“; Geschäftskonten nirgends; Spar-/Investmentkonten nur zum Vermögen. */
function scope(i: ForecastInput) {
  return {
    everyday: accountsWithRole(i.accounts, ['everyday']),
    wealth: accountsWithRole(i.accounts, ['savings', 'investment']),
    txs: personalTxs(i.txs, i.accounts),
    recurrings: personalRecurrings(i.recurrings, i.accounts),
    wealthRecurrings: recurringsOnRoles(i.recurrings, i.accounts, ['savings', 'investment']),
  };
}

function pendingThisMonth(rs: Recurring[], today: ISODate, removed: string[]): Cents {
  const { to } = monthRange(monthKey(today));
  return to > today ? fixedNet(rs, addDays(today, 1), to, removed) : 0;
}

function balanceAtMonthEnd(i: ForecastInput, removed: string[]): Cents {
  const s = scope(i);
  const k = monthKey(i.today);
  const { to } = monthRange(k);
  // Kontostände brauchen alle Buchungen (Umbuchungen aufs Sparkonto mindern das Alltagskonto).
  const balance = totalBalance(s.everyday, i.txs, i.today);
  const pendingFixed = pendingThisMonth(s.recurrings, i.today, removed);
  const restDays = diffDays(i.today, to);
  const avg = avgVariableExpense(s.txs, i.today, i.avgMonths);
  const byAvg = (avg * restDays) / daysInMonth(k);
  const byBudget = budgetStatus(i.budgets, s.txs, i.categories, k).reduce((sum, b) => sum + Math.max(0, b.budget - b.spent), 0);
  return Math.round(balance + pendingFixed - Math.max(byAvg, byBudget));
}

/** Erwarteter Stand der Alltagskonten am Ende des aktuellen Monats. */
export function availableUntilMonthEnd(i: ForecastInput): Cents {
  return balanceAtMonthEnd(i, []);
}

/** Monatliche Prognose von Kontostand und Gesamtvermögen. Eintrag 0 = aktueller Monat. */
export function forecast(i: ForecastInput, months: number, w?: WhatIf): ForecastPoint[] {
  const removed = w?.removedRecurringIds ?? [];
  const incomeDelta = w?.incomeDeltaMonthly ?? 0;
  const contribDelta = w?.contributionDeltaMonthly ?? 0;
  const s = scope(i);
  const enough = hasFullMonthOfData(s.txs, i.today);
  const avg = avgVariableExpense(s.txs, i.today, i.avgMonths);
  const invs = i.investments.filter((x) => x.deletedAt === null);

  const projections = invs.map((inv) => projectInvestment(inv, months, 'expected'));
  const totalValue = invs.reduce((s, x) => s + x.currentValue, 0);
  const avgRate = totalValue > 0 ? invs.reduce((s, x) => s + x.returns.expected * x.currentValue, 0) / totalValue : 0;
  const extraPot = projectInvestment(
    { currentValue: 0, monthlyContribution: contribDelta, returns: { pessimistic: avgRate, expected: avgRate, optimistic: avgRate } },
    months, 'expected',
  );

  const startK = monthKey(i.today);
  let balance = balanceAtMonthEnd(i, removed);
  let wealth = totalBalance(s.wealth, i.txs, i.today) + pendingThisMonth(s.wealthRecurrings, i.today, removed);
  const out: ForecastPoint[] = [];
  for (let n = 0; n < months; n++) {
    const k = addMonthsKey(startK, n);
    if (n > 0) {
      const { from, to } = monthRange(k);
      balance += fixedNet(s.recurrings, from, to, removed) + incomeDelta - avg - contribDelta;
      wealth += fixedNet(s.wealthRecurrings, from, to, removed);
    }
    const invValue = projections.reduce((sum, p) => sum + p[n].value, 0) + extraPot[n].value;
    out.push({ month: k, balance, netWorth: balance + wealth + invValue, hasEnoughData: enough });
  }
  return out;
}
