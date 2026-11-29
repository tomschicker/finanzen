import { addMonthsKey, monthKey, monthRange } from './dates';
import type { Account, Budget, Category, Cents, ISODate, MonthKey, Transaction } from '../types';

const alive = (t: { deletedAt: number | null }) => t.deletedAt === null;

export function isFixed(t: Transaction): boolean {
  return t.recurringId !== null;
}

/** Kontostand: Anfangsstand + Bewegungen ab `openingDate` bis inkl. `asOf`. */
export function accountBalance(a: Account, txs: Transaction[], asOf: ISODate): Cents {
  let bal = a.openingBalance;
  for (const t of txs) {
    if (!alive(t) || t.date < a.openingDate || t.date > asOf) continue;
    if (t.kind === 'transfer') {
      if (t.accountId === a.id) bal -= t.amount;
      if (t.toAccountId === a.id) bal += t.amount;
    } else if (t.accountId === a.id) {
      bal += t.kind === 'income' ? t.amount : -t.amount;
    }
  }
  return bal;
}

export function totalBalance(accounts: Account[], txs: Transaction[], asOf: ISODate): Cents {
  return accounts.filter((a) => !a.archived && alive(a)).reduce((s, a) => s + accountBalance(a, txs, asOf), 0);
}

export interface MonthSummary {
  income: Cents;
  fixedIncome: Cents;
  fixedExpense: Cents;
  variableExpense: Cents;
  net: Cents;
}

export function monthSummary(txs: Transaction[], k: MonthKey): MonthSummary {
  const { from, to } = monthRange(k);
  return rangeSummary(txs, from, to);
}

export function rangeSummary(txs: Transaction[], from: ISODate, to: ISODate): MonthSummary {
  const s = { income: 0, fixedIncome: 0, fixedExpense: 0, variableExpense: 0, net: 0 };
  for (const t of txs) {
    if (!alive(t) || t.date < from || t.date > to || t.kind === 'transfer') continue;
    if (t.kind === 'income') {
      s.income += t.amount;
      if (isFixed(t)) s.fixedIncome += t.amount;
    } else if (isFixed(t)) s.fixedExpense += t.amount;
    else s.variableExpense += t.amount;
  }
  s.net = s.income - s.fixedExpense - s.variableExpense;
  return s;
}

function parentOf(categories: Category[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const c of categories) if (c.parentId) m.set(c.id, c.parentId);
  return m;
}

/** Ausgaben je Kategorie im Zeitraum, absteigend. `rollup` fasst Unterkategorien zusammen. */
export function spendingByCategory(
  txs: Transaction[], categories: Category[], from: ISODate, to: ISODate, rollup: boolean, variableOnly = false,
): { categoryId: string | null; amount: Cents }[] {
  const parents = parentOf(categories);
  const sums = new Map<string | null, Cents>();
  for (const t of txs) {
    if (!alive(t) || t.kind !== 'expense' || t.date < from || t.date > to || (variableOnly && isFixed(t))) continue;
    const id = rollup && t.categoryId ? parents.get(t.categoryId) ?? t.categoryId : t.categoryId;
    sums.set(id, (sums.get(id) ?? 0) + t.amount);
  }
  return [...sums].map(([categoryId, amount]) => ({ categoryId, amount })).sort((a, b) => b.amount - a.amount);
}

/** Budget mit dem jüngsten `validFrom ≤ k`. */
export function budgetForMonth(budgets: Budget[], categoryId: string, k: MonthKey): Cents | null {
  let best: Budget | null = null;
  for (const b of budgets) {
    if (!alive(b) || b.categoryId !== categoryId || b.validFrom > k) continue;
    if (!best || b.validFrom > best.validFrom || (b.validFrom === best.validFrom && b.updatedAt > best.updatedAt)) best = b;
  }
  return best ? best.amount : null;
}

export interface BudgetLine {
  categoryId: string;
  budget: Cents;
  spent: Cents;
  ratio: number;
}

/** Budgetstand je Kategorie: nur variable Ausgaben, inkl. Unterkategorien. */
export function budgetStatus(budgets: Budget[], txs: Transaction[], categories: Category[], k: MonthKey): BudgetLine[] {
  const parents = parentOf(categories);
  const ids = [...new Set(budgets.filter(alive).map((b) => b.categoryId))];
  const out: BudgetLine[] = [];
  for (const categoryId of ids) {
    const amount = budgetForMonth(budgets, categoryId, k);
    if (!amount) continue;
    let spent = 0;
    for (const t of txs) {
      if (!alive(t) || t.kind !== 'expense' || isFixed(t) || monthKey(t.date) !== k || !t.categoryId) continue;
      if (t.categoryId === categoryId || parents.get(t.categoryId) === categoryId) spent += t.amount;
    }
    out.push({ categoryId, budget: amount, spent, ratio: spent / amount });
  }
  return out;
}

export interface CashflowMonth {
  month: MonthKey;
  income: Cents;
  fixed: Cents;
  variable: Cents;
  surplus: Cents;
}

export function cashflowByMonth(txs: Transaction[], fromK: MonthKey, toK: MonthKey): CashflowMonth[] {
  const out: CashflowMonth[] = [];
  for (let k = fromK; k <= toK; k = addMonthsKey(k, 1)) {
    const s = monthSummary(txs, k);
    out.push({ month: k, income: s.income, fixed: s.fixedExpense, variable: s.variableExpense, surplus: s.net });
  }
  return out;
}

/** Erster vollständig erfasster Monat: der Monat der ersten Buchung, wenn sie am 1. liegt, sonst der Folgemonat. */
function firstFullMonth(live: Transaction[]): MonthKey | null {
  if (live.length === 0) return null;
  const first = live.reduce((m, t) => (t.date < m ? t.date : m), live[0].date);
  return first.endsWith('-01') ? monthKey(first) : addMonthsKey(monthKey(first), 1);
}

/** Ø variable Ausgaben der letzten `months` vollständigen Monate (angebrochener Startmonat zählt nicht). */
export function avgVariableExpense(txs: Transaction[], today: ISODate, months: number): Cents {
  const live = txs.filter(alive);
  const firstMonth = firstFullMonth(live);
  if (!firstMonth) return 0;
  const current = monthKey(today);
  let sum = 0;
  let count = 0;
  for (let i = 1; i <= months; i++) {
    const k = addMonthsKey(current, -i);
    if (k < firstMonth) break;
    const { from, to } = monthRange(k);
    sum += live.filter((t) => t.kind === 'expense' && !isFixed(t) && t.date >= from && t.date <= to).reduce((s, t) => s + t.amount, 0);
    count++;
  }
  return count === 0 ? 0 : Math.round(sum / count);
}

/** Gibt es mindestens einen vollständig erfassten Monat vor dem aktuellen Monat? */
export function hasFullMonthOfData(txs: Transaction[], today: ISODate): boolean {
  const first = firstFullMonth(txs.filter(alive));
  return first !== null && first < monthKey(today);
}
