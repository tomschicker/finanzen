import type { Account, Budget, Category, Recurring, Transaction } from '../src/types';

let seq = 0;
const base = () => ({ id: `id${++seq}`, createdAt: seq, updatedAt: seq, deletedAt: null });

export function tx(p: Partial<Transaction> & Pick<Transaction, 'date' | 'amount'>): Transaction {
  return {
    ...base(), kind: 'expense', accountId: 'giro', toAccountId: null, categoryId: null, note: '',
    recurringId: null, occurrenceDate: null, partIndex: null, ...p,
  };
}

export function account(p: Partial<Account> & Pick<Account, 'id'>): Account {
  return { ...base(), name: p.id, type: 'checking', openingBalance: 0, openingDate: '2026-01-01', archived: false, ...p };
}

export function category(p: Partial<Category> & Pick<Category, 'id' | 'name'>): Category {
  return { ...base(), kind: 'expense', icon: 'circle', color: '#000', parentId: null, sortOrder: 0, ...p };
}

export function budget(p: Partial<Budget> & Pick<Budget, 'categoryId' | 'amount' | 'validFrom'>): Budget {
  return { ...base(), ...p };
}

export function recurring(p: Partial<Recurring> & Pick<Recurring, 'id' | 'amount' | 'startDate'>): Recurring {
  return {
    ...base(), name: p.id, kind: 'expense', type: 'other', accountId: 'giro', categoryId: null,
    interval: 'monthly', endDate: null, parts: [], contract: null, autoBook: true, skippedDates: [], ...p,
  };
}
