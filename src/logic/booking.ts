import Dexie from 'dexie';
import { db } from '../data/db';
import { occurrencesBetween } from './recurrence';
import { addDays } from './dates';
import type { ISODate, NewRecord, Recurring, Transaction } from '../types';

export function occurrenceKey(recurringId: string, date: ISODate, partIndex: number | null): string {
  return `${recurringId}|${date}|${partIndex ?? 'all'}`;
}

/** Buchungen eines Termins: Teilposten mit eigener Kategorie getrennt, Rest zusammen. */
function bookingsFor(r: Recurring, date: ISODate): NewRecord<Transaction>[] {
  const base = {
    date, kind: r.kind, accountId: r.accountId, toAccountId: null,
    recurringId: r.id, occurrenceDate: date,
  } as const;

  if (r.parts.length === 0) {
    return [{ ...base, amount: r.amount, categoryId: r.categoryId, note: r.name, partIndex: null, occurrenceKey: occurrenceKey(r.id, date, null) }];
  }

  const out: NewRecord<Transaction>[] = [];
  const rest = r.parts.filter((p) => p.categoryId === null).reduce((s, p) => s + p.amount, 0);
  if (rest > 0) {
    out.push({ ...base, amount: rest, categoryId: r.categoryId, note: r.name, partIndex: null, occurrenceKey: occurrenceKey(r.id, date, null) });
  }
  r.parts.forEach((p, i) => {
    if (p.categoryId !== null && p.amount > 0) {
      out.push({ ...base, amount: p.amount, categoryId: p.categoryId, note: `${r.name} – ${p.name}`, partIndex: i, occurrenceKey: occurrenceKey(r.id, date, i) });
    }
  });
  return out;
}

/** Rein: welche Fixbuchungen fehlen bis einschließlich `today`? */
export function planBookings(recurrings: Recurring[], existingKeys: Set<string>, today: ISODate): NewRecord<Transaction>[] {
  const out: NewRecord<Transaction>[] = [];
  for (const r of recurrings) {
    if (!r.autoBook || r.deletedAt !== null) continue;
    // Nach einer Bearbeitung gilt alles bis `bookedThrough` als erledigt – kein Nachbuchen mit dem neuen Plan.
    const from = r.bookedThrough && r.bookedThrough >= r.startDate ? addDays(r.bookedThrough, 1) : r.startDate;
    for (const date of occurrencesBetween(r, from, today)) {
      if (r.skippedDates.includes(date)) continue;
      for (const b of bookingsFor(r, date)) {
        if (!existingKeys.has(b.occurrenceKey!)) out.push(b);
      }
    }
  }
  return out;
}

/** Bucht alle fälligen, noch fehlenden Fixposten. Sicher bei parallelen Aufrufen. Liefert die Anzahl neuer Buchungen. */
export async function materializeRecurring(today: ISODate): Promise<number> {
  return db.transaction('rw', db.transactions, db.recurrings, async () => {
    const recurrings = await db.recurrings.toArray();
    // Auch gelöschte Fixbuchungen zählen als „vorhanden“, damit sie nicht wiederkommen.
    const keys = new Set<string>();
    await db.transactions.where('recurringId').notEqual('').each((t) => {
      if (t.occurrenceKey) keys.add(t.occurrenceKey);
    });
    const planned = planBookings(recurrings, keys, today);
    if (planned.length === 0) return 0;
    const now = Date.now();
    const records: Transaction[] = planned.map((p) => ({ ...p, id: crypto.randomUUID(), createdAt: now, updatedAt: now, deletedAt: null }));
    try {
      await db.transactions.bulkAdd(records);
      return records.length;
    } catch (e) {
      if (e instanceof Dexie.BulkError) return records.length - Object.keys(e.failuresByPos).length;
      throw e;
    }
  });
}

/** Lässt einen Termin aus: merkt das Datum und entfernt vorhandene Buchungen dieses Termins. */
export async function skipOccurrence(recurringId: string, date: ISODate): Promise<void> {
  await db.transaction('rw', db.transactions, db.recurrings, async () => {
    const r = await db.recurrings.get(recurringId);
    if (!r) return;
    const now = Date.now();
    if (!r.skippedDates.includes(date)) {
      await db.recurrings.update(recurringId, { skippedDates: [...r.skippedDates, date].sort(), updatedAt: now });
    }
    const txs = await db.transactions.where('recurringId').equals(recurringId).filter((t) => t.occurrenceDate === date && t.deletedAt === null).toArray();
    for (const t of txs) await db.transactions.update(t.id, { deletedAt: now, updatedAt: now });
  });
}
