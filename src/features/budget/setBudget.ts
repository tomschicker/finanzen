import { repo } from '../../data/repo';
import type { Cents, MonthKey } from '../../types';

/** Setzt das Budget einer Kategorie ab Monat `k`. Frühere Monate bleiben unverändert. */
export async function setBudget(categoryId: string, amount: Cents, k: MonthKey): Promise<void> {
  const existing = (await repo.budgets.list()).find((b) => b.categoryId === categoryId && b.validFrom === k);
  if (existing) await repo.budgets.update(existing.id, { amount });
  else await repo.budgets.add({ categoryId, amount, validFrom: k });
}
