import { useLiveQuery } from 'dexie-react-hooks';
import type { Table } from 'dexie';
import { db } from './db';
import type { Base, ISODate, NewRecord, Settings, TableName, TableTypes, Transaction } from '../types';

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  defaultAccountId: null,
  forecastAvgMonths: 3,
  lastBackupAt: null,
  theme: 'system',
  onboardingDone: false,
  persistGranted: null,
};

const alive = <T extends Base>(r: T) => r.deletedAt === null;

function makeRepo<T extends Base>(table: () => Table<T, string>) {
  return {
    async list(): Promise<T[]> {
      return (await table().toArray()).filter(alive);
    },
    async get(id: string): Promise<T | undefined> {
      const r = await table().get(id);
      return r && alive(r) ? r : undefined;
    },
    async add(data: NewRecord<T>): Promise<T> {
      const now = Date.now();
      const rec = { ...data, id: crypto.randomUUID(), createdAt: now, updatedAt: now, deletedAt: null } as T;
      await table().add(rec);
      return rec;
    },
    async update(id: string, patch: Partial<NewRecord<T>>): Promise<void> {
      // Zeitstempel strikt monoton halten (wichtig für späteren Sync / Merge).
      const prev = await table().get(id);
      const updatedAt = Math.max(Date.now(), (prev?.updatedAt ?? 0) + 1);
      await table().update(id, { ...patch, updatedAt } as never);
    },
    async remove(id: string): Promise<void> {
      const now = Date.now();
      await table().update(id, { deletedAt: now, updatedAt: now } as never);
    },
  };
}

export const repo = {
  accounts: makeRepo(() => db.accounts),
  categories: makeRepo(() => db.categories),
  transactions: {
    ...makeRepo(() => db.transactions),
    async between(from: ISODate, to: ISODate): Promise<Transaction[]> {
      return (await db.transactions.where('date').between(from, to, true, true).toArray()).filter(alive);
    },
  },
  recurrings: makeRepo(() => db.recurrings),
  budgets: makeRepo(() => db.budgets),
  investments: makeRepo(() => db.investments),
  documents: makeRepo(() => db.documents),
};

export async function getSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await db.settings.get('settings')) };
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>): Promise<void> {
  const current = await getSettings();
  await db.settings.put({ ...current, ...patch, id: 'settings' });
}

/** Live-Liste einer Tabelle (ohne gelöschte Datensätze). `undefined` während des Ladens. */
export function useList<K extends TableName>(table: K): TableTypes[K][] | undefined {
  return useLiveQuery(() => repo[table].list() as Promise<TableTypes[K][]>, [table]);
}

export function useSettings(): Settings | undefined {
  return useLiveQuery(() => getSettings(), []);
}
