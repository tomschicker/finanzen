import { addDays, addMonthsKey, daysInMonth, diffDays, monthKey, monthRange } from './dates';
import { occurrencesBetween, recurringTotal } from './recurrence';
import { avgVariableExpense, budgetStatus, hasFullMonthOfData, totalBalance } from './stats';
import { projectInvestment } from './invest';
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

function balanceAtMonthEnd(i: ForecastInput, removed: string[]): Cents {
  const k = monthKey(i.today);
  const { to } = monthRange(k);
  const balance = totalBalance(i.accounts, i.txs, i.today);
  const pendingFixed = to > i.today ? fixedNet(i.recurrings, addDays(i.today, 1), to, removed) : 0;
  const restDays = diffDays(i.today, to);
  const avg = avgVariableExpense(i.txs, i.today, i.avgMonths);
  const byAvg = (avg * restDays) / daysInMonth(k);
  const byBudget = budgetStatus(i.budgets, i.txs, i.categories, k).reduce((s, b) => s + Math.max(0, b.budget - b.spent), 0);
  return Math.round(balance + pendingFixed - Math.max(byAvg, byBudget));
}

/** Erwarteter Kontostand (alle aktiven Konten) am Ende des aktuellen Monats. */
export function availableUntilMonthEnd(i: ForecastInput): Cents {
  return balanceAtMonthEnd(i, []);
}

/** Monatliche Prognose von Kontostand und Gesamtvermögen. Eintrag 0 = aktueller Monat. */
export function forecast(i: ForecastInput, months: number, w?: WhatIf): ForecastPoint[] {
  const removed = w?.removedRecurringIds ?? [];
  const incomeDelta = w?.incomeDeltaMonthly ?? 0;
  const contribDelta = w?.contributionDeltaMonthly ?? 0;
  const enough = hasFullMonthOfData(i.txs, i.today);
  const avg = avgVariableExpense(i.txs, i.today, i.avgMonths);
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
  const out: ForecastPoint[] = [];
  for (let n = 0; n < months; n++) {
    const k = addMonthsKey(startK, n);
    if (n > 0) {
      const { from, to } = monthRange(k);
      balance += fixedNet(i.recurrings, from, to, removed) + incomeDelta - avg - contribDelta;
    }
    const invValue = projections.reduce((s, p) => s + p[n].value, 0) + extraPot[n].value;
    out.push({ month: k, balance, netWorth: balance + invValue, hasEnoughData: enough });
  }
  return out;
}
