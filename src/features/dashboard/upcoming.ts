import { addDays } from '../../logic/dates';
import { occurrencesBetween, recurringTotal } from '../../logic/recurrence';
import type { Cents, ISODate, Recurring } from '../../types';

export interface Upcoming {
  date: ISODate;
  recurring: Recurring;
  amount: Cents;
}

/** Fixposten mit Termin von morgen bis `days` Tage in die Zukunft, aufsteigend. */
export function upcoming(recurrings: Recurring[], today: ISODate, days = 14): Upcoming[] {
  const from = addDays(today, 1);
  const to = addDays(today, days);
  const out: Upcoming[] = [];
  for (const r of recurrings) {
    if (r.deletedAt !== null) continue;
    for (const date of occurrencesBetween(r, from, to)) {
      if (!r.skippedDates.includes(date)) out.push({ date, recurring: r, amount: recurringTotal(r) });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
}
