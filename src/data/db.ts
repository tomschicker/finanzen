import Dexie, { type Table } from 'dexie';
import type { Account, Budget, Category, DocumentFile, DocumentMeta, Investment, Recurring, Settings, Transaction } from '../types';

export class FinanzenDB extends Dexie {
  accounts!: Table<Account, string>;
  categories!: Table<Category, string>;
  transactions!: Table<Transaction, string>;
  recurrings!: Table<Recurring, string>;
  budgets!: Table<Budget, string>;
  investments!: Table<Investment, string>;
  settings!: Table<Settings, string>;
  documents!: Table<DocumentMeta, string>;
  documentFiles!: Table<DocumentFile, string>;

  constructor() {
    super('finanzen');
    this.version(1).stores({
      accounts: 'id',
      categories: 'id, kind, parentId',
      transactions: 'id, date, accountId, categoryId, recurringId, &occurrenceKey',
      recurrings: 'id',
      budgets: 'id, categoryId',
      investments: 'id',
      settings: 'id',
    });
    // Version 2: Belege und Dokumente (Metadaten und Dateien getrennt, damit Listen schnell bleiben).
    this.version(2).stores({
      documents: 'id, transactionId, recurringId, date',
      documentFiles: 'id',
    });
  }
}

/** Nur über repo.ts und logic/* verwenden – Komponenten importieren db nie direkt. */
export const db = new FinanzenDB();
