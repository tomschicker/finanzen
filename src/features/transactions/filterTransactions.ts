import type { Category, ISODate, Kind, Transaction } from '../../types';

export interface TxFilter {
  from?: ISODate;
  to?: ISODate;
  categoryIds?: string[];
  accountId?: string;
  kind?: Kind | 'transfer';
  text?: string;
}

export function filterTransactions(txs: Transaction[], f: TxFilter, categories: Category[]): Transaction[] {
  const catName = new Map(categories.map((c) => [c.id, c.name.toLocaleLowerCase('de')]));
  const q = f.text?.trim().toLocaleLowerCase('de');
  return txs
    .filter((t) => {
      if (t.deletedAt !== null) return false;
      if (f.from && t.date < f.from) return false;
      if (f.to && t.date > f.to) return false;
      if (f.kind && t.kind !== f.kind) return false;
      if (f.accountId && t.accountId !== f.accountId && t.toAccountId !== f.accountId) return false;
      if (f.categoryIds?.length && !(t.categoryId && f.categoryIds.includes(t.categoryId))) return false;
      if (q) {
        const hay = `${t.note.toLocaleLowerCase('de')} ${catName.get(t.categoryId ?? '') ?? ''}`;
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}
