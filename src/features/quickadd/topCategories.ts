import { addDays } from '../../logic/dates';
import type { Category, ISODate, Kind, Transaction } from '../../types';

/** Die `n` meistgenutzten Kategorien der letzten 90 Tage, aufgefüllt nach Reihenfolge. */
export function topCategories(categories: Category[], txs: Transaction[], kind: Kind, today: ISODate, n = 8): Category[] {
  const since = addDays(today, -90);
  const counts = new Map<string, number>();
  for (const t of txs) {
    if (t.deletedAt === null && t.recurringId === null && t.kind === kind && t.categoryId && t.date >= since && t.date <= today) {
      counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1);
    }
  }
  return categories
    .filter((c) => c.kind === kind && c.deletedAt === null)
    .sort((a, b) =>
      (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) ||
      Number(a.parentId !== null) - Number(b.parentId !== null) ||
      a.sortOrder - b.sortOrder,
    )
    .slice(0, n);
}
