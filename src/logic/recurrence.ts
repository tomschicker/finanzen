import { addDays, addMonthsClamped, diffDays } from './dates';
import type { Cents, ISODate, Interval, Recurring } from '../types';

export const INTERVAL_MONTHS: Record<Exclude<Interval, 'weekly'>, number> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
};

export const INTERVAL_LABEL: Record<Interval, string> = {
  weekly: 'wöchentlich',
  monthly: 'monatlich',
  bimonthly: 'alle 2 Monate',
  quarterly: 'vierteljährlich',
  semiannual: 'halbjährlich',
  yearly: 'jährlich',
};

type Schedule = Pick<Recurring, 'interval' | 'startDate' | 'endDate'>;

function nth(r: Schedule, n: number): ISODate {
  if (r.interval === 'weekly') return addDays(r.startDate, 7 * n);
  const anchorDay = Number(r.startDate.slice(8, 10));
  return addMonthsClamped(r.startDate, n * INTERVAL_MONTHS[r.interval], anchorDay);
}

function firstIndexNear(r: Schedule, from: ISODate): number {
  if (from <= r.startDate) return 0;
  if (r.interval === 'weekly') return Math.max(0, Math.floor(diffDays(r.startDate, from) / 7) - 1);
  const [y1, m1] = r.startDate.split('-').map(Number);
  const [y2, m2] = from.split('-').map(Number);
  const months = (y2 - y1) * 12 + (m2 - m1);
  return Math.max(0, Math.floor(months / INTERVAL_MONTHS[r.interval]) - 1);
}

/** Alle Fälligkeitstermine im Zeitraum [from, to], immer vom Anker (startDate) aus berechnet. */
export function occurrencesBetween(r: Schedule, from: ISODate, to: ISODate): ISODate[] {
  const end = r.endDate && r.endDate < to ? r.endDate : to;
  const out: ISODate[] = [];
  for (let n = firstIndexNear(r, from); ; n++) {
    const d = nth(r, n);
    if (d > end) break;
    if (d >= from && d >= r.startDate) out.push(d);
  }
  return out;
}

/** Nächster Termin nach `after` (exklusiv) oder `null`, wenn der Posten vorher endet. */
export function nextOccurrence(r: Schedule, after: ISODate): ISODate | null {
  for (let n = firstIndexNear(r, after); n < firstIndexNear(r, after) + 60; n++) {
    const d = nth(r, n);
    if (r.endDate && d > r.endDate) return null;
    if (d > after) return d;
  }
  return null;
}

/** Gesamtbetrag pro Termin: Summe der Teilposten oder `amount`. */
export function recurringTotal(r: Pick<Recurring, 'amount' | 'parts'>): Cents {
  return r.parts.length > 0 ? r.parts.reduce((s, p) => s + p.amount, 0) : r.amount;
}

type Amounted = Pick<Recurring, 'interval' | 'amount' | 'parts'>;

export function monthlyEquivalent(r: Amounted): Cents {
  const total = recurringTotal(r);
  if (r.interval === 'weekly') return Math.round((total * 52) / 12);
  return Math.round(total / INTERVAL_MONTHS[r.interval]);
}

export function yearlyEquivalent(r: Amounted): Cents {
  const total = recurringTotal(r);
  if (r.interval === 'weekly') return total * 52;
  return Math.round((total * 12) / INTERVAL_MONTHS[r.interval]);
}
