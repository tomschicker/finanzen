import { repo } from '../../data/repo';
import type { Cents, ISODate } from '../../types';

/** Trägt einen Wert in die Historie ein. Ist es der neueste Eintrag, wird er zum aktuellen Wert. */
export async function addValueToHistory(id: string, date: ISODate, value: Cents): Promise<void> {
  const inv = await repo.investments.get(id);
  if (!inv) return;
  const history = [...inv.history.filter((h) => h.date !== date), { date, value }].sort((a, b) => a.date.localeCompare(b.date));
  const latest = history[history.length - 1];
  await repo.investments.update(id, { history, currentValue: latest.value, valueDate: latest.date });
}
