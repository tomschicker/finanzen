import { addDays, addMonthsClamped, daysInMonth, diffDays, monthKey } from './dates';
import type { ContractDetails, ISODate } from '../types';

const isMonthEnd = (d: ISODate) => Number(d.slice(8, 10)) === daysInMonth(monthKey(d));

function shiftMonths(d: ISODate, n: number, monthEnd: boolean): ISODate {
  return addMonthsClamped(d, n, monthEnd ? 31 : undefined);
}

function deadlineFor(termEnd: ISODate, notice: NonNullable<ContractDetails['notice']>): ISODate {
  switch (notice.unit) {
    case 'days': return addDays(termEnd, -notice.value);
    case 'weeks': return addDays(termEnd, -7 * notice.value);
    case 'months': return shiftMonths(termEnd, -notice.value, isMonthEnd(termEnd));
  }
}

/** Nächstes Laufzeitende, zu dem noch gekündigt werden kann, und der letzte Kündigungstag dafür. */
export function nextCancellationDeadline(c: ContractDetails, today: ISODate): { termEnd: ISODate; deadline: ISODate } | null {
  if (!c.minTermEnd || !c.notice) return null;
  const monthEnd = isMonthEnd(c.minTermEnd);
  for (let k = 0; k < 1200; k++) {
    if (k > 0 && !c.renewalMonths) return null;
    const termEnd = k === 0 ? c.minTermEnd : shiftMonths(c.minTermEnd, k * c.renewalMonths!, monthEnd);
    const deadline = deadlineFor(termEnd, c.notice);
    if (deadline >= today) return { termEnd, deadline };
  }
  return null;
}

/** Liegt die Kündigungsfrist innerhalb der nächsten `days` Tage (heute eingeschlossen)? */
export function isCancellationSoon(deadline: ISODate, today: ISODate, days = 30): boolean {
  const d = diffDays(today, deadline);
  return d >= 0 && d <= days;
}
