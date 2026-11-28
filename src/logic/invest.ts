import type { Cents, Investment } from '../types';

export type Scenario = 'pessimistic' | 'expected' | 'optimistic';

export const SCENARIO_LABEL: Record<Scenario, string> = {
  pessimistic: 'pessimistisch',
  expected: 'erwartet',
  optimistic: 'optimistisch',
};

/** Monatlicher Zinssatz zu einer Jahresrendite (Zinseszins). */
export function monthlyRate(annual: number): number {
  return annual === 0 ? 0 : (1 + annual) ** (1 / 12) - 1;
}

type Projectable = Pick<Investment, 'currentValue' | 'monthlyContribution' | 'returns'>;

/** Wertentwicklung: Index 0 = Startwert; Sparrate jeweils am Monatsanfang. */
export function projectInvestment(
  inv: Projectable, months: number, s: Scenario, extraMonthly = 0,
): { month: number; value: Cents; contributed: Cents }[] {
  const m = monthlyRate(inv.returns[s]);
  const rate = inv.monthlyContribution + extraMonthly;
  let value = inv.currentValue;
  let contributed = 0;
  const out = [{ month: 0, value: Math.round(value), contributed: 0 }];
  for (let i = 1; i <= months; i++) {
    value = (value + rate) * (1 + m);
    contributed += rate;
    out.push({ month: i, value: Math.round(value), contributed });
  }
  return out;
}

/** Erster Monat, in dem der Zielbetrag erreicht wird (max. 50 Jahre), sonst `null`. */
export function monthsToGoal(inv: Projectable & Pick<Investment, 'goalAmount'>, s: Scenario): number | null {
  if (inv.goalAmount === null) return null;
  const series = projectInvestment(inv, 600, s);
  const hit = series.find((p) => p.value >= inv.goalAmount!);
  return hit ? hit.month : null;
}
