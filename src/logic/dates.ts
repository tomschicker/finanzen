import type { ISODate, MonthKey } from '../types';

const pad = (n: number, len = 2) => String(n).padStart(len, '0');

function parts(d: ISODate): [number, number, number] {
  const [y, m, day] = d.split('-').map(Number);
  return [y, m, day];
}

function fromUTC(t: number): ISODate {
  const dt = new Date(t);
  return `${pad(dt.getUTCFullYear(), 4)}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Heutiges lokales Datum (nie über UTC). */
export function todayISO(now: Date = new Date()): ISODate {
  return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(d: ISODate, n: number): ISODate {
  const [y, m, day] = parts(d);
  return fromUTC(Date.UTC(y, m - 1, day + n));
}

export function daysInMonth(k: MonthKey): number {
  const [y, m] = k.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Addiert Monate; der Tag wird auf das Monatsende begrenzt (Anker optional). */
export function addMonthsClamped(d: ISODate, n: number, anchorDay?: number): ISODate {
  const [y, m, day] = parts(d);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = total - ny * 12 + 1;
  const key = `${pad(ny, 4)}-${pad(nm)}`;
  const target = Math.min(anchorDay ?? day, daysInMonth(key));
  return `${key}-${pad(target)}`;
}

export function monthKey(d: ISODate): MonthKey {
  return d.slice(0, 7);
}

export function addMonthsKey(k: MonthKey, n: number): MonthKey {
  return monthKey(addMonthsClamped(`${k}-01`, n));
}

export function monthRange(k: MonthKey): { from: ISODate; to: ISODate } {
  return { from: `${k}-01`, to: `${k}-${pad(daysInMonth(k))}` };
}

export function compareISO(a: ISODate, b: ISODate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Anzahl Tage von a nach b (b − a). */
export function diffDays(a: ISODate, b: ISODate): number {
  const [y1, m1, d1] = parts(a);
  const [y2, m2, d2] = parts(b);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

export function formatDateDE(d: ISODate): string {
  const [y, m, day] = parts(d);
  return `${pad(day)}.${pad(m)}.${y}`;
}

const monthFmt = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortMonthFmt = new Intl.DateTimeFormat('de-DE', { month: 'short', timeZone: 'UTC' });

export function formatMonthDE(k: MonthKey): string {
  const [y, m] = k.split('-').map(Number);
  return monthFmt.format(new Date(Date.UTC(y, m - 1, 1)));
}

export function formatMonthShortDE(k: MonthKey): string {
  const [y, m] = k.split('-').map(Number);
  return `${shortMonthFmt.format(new Date(Date.UTC(y, m - 1, 1))).replace('.', '')} ${String(y).slice(2)}`;
}

const weekdayFmt = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });

export function formatDayDE(d: ISODate): string {
  const [y, m, day] = parts(d);
  return weekdayFmt.format(new Date(Date.UTC(y, m - 1, day)));
}
