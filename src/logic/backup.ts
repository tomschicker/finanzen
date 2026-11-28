import { db } from '../data/db';
import { updateSettings } from '../data/repo';
import { formatDateDE } from './dates';
import type { Account, Category, Cents, TableName, Transaction } from '../types';

export const SCHEMA_VERSION = 1;
const TABLES: TableName[] = ['accounts', 'categories', 'transactions', 'recurrings', 'budgets', 'investments'];

export interface BackupFile {
  app: 'finanzen';
  schemaVersion: number;
  exportedAt: number;
  data: Record<TableName | 'settings', unknown[]>;
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

const INVALID = 'Die Datei ist kein gültiges Finanzen-Backup.';

/** Kompletter Datenbestand inkl. gelöschter Datensätze. Setzt danach `lastBackupAt`. */
export async function exportAll(): Promise<BackupFile> {
  const data = {} as BackupFile['data'];
  await db.transaction('r', [...TABLES.map((t) => db[t]), db.settings], async () => {
    for (const t of TABLES) data[t] = await db[t].toArray();
    data.settings = await db.settings.toArray();
  });
  const file: BackupFile = { app: 'finanzen', schemaVersion: SCHEMA_VERSION, exportedAt: Date.now(), data };
  await updateSettings({ lastBackupAt: file.exportedAt });
  return file;
}

const isRecord = (r: unknown): r is { id: string; updatedAt: number } =>
  typeof r === 'object' && r !== null && typeof (r as { id: unknown }).id === 'string' && typeof (r as { updatedAt: unknown }).updatedAt === 'number';

/** Prüft und liest eine Backup-Datei. Wirft `BackupError` mit verständlicher Meldung. */
export function parseBackup(text: string): BackupFile {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new BackupError(INVALID);
  }
  const f = obj as Partial<BackupFile>;
  if (typeof f !== 'object' || f === null || f.app !== 'finanzen' || typeof f.schemaVersion !== 'number') throw new BackupError(INVALID);
  if (f.schemaVersion > SCHEMA_VERSION) throw new BackupError('Dieses Backup stammt aus einer neueren App-Version.');
  if (typeof f.data !== 'object' || f.data === null) throw new BackupError(INVALID);
  for (const t of TABLES) if (!Array.isArray(f.data[t])) throw new BackupError(INVALID);
  if (!Array.isArray(f.data.settings)) f.data.settings = [];
  return f as BackupFile;
}

/** Spielt ein Backup ein – alles oder nichts. */
export async function importBackup(f: BackupFile, mode: 'replace' | 'merge'): Promise<{ added: number; updated: number }> {
  for (const t of TABLES) if (!f.data[t].every(isRecord)) throw new BackupError(INVALID);
  let added = 0;
  let updated = 0;
  await db.transaction('rw', [...TABLES.map((t) => db[t]), db.settings], async () => {
    for (const t of TABLES) {
      const rows = f.data[t] as { id: string; updatedAt: number }[];
      const table = db[t] as unknown as import('dexie').Table<{ id: string; updatedAt: number }, string>;
      if (mode === 'replace') {
        await table.clear();
        await table.bulkAdd(rows);
        added += rows.length;
      } else {
        for (const row of rows) {
          const local = await table.get(row.id);
          if (!local) {
            await table.add(row);
            added++;
          } else if (row.updatedAt > local.updatedAt) {
            await table.put(row);
            updated++;
          }
        }
      }
    }
    if (mode === 'replace' && f.data.settings.length > 0) {
      await db.settings.clear();
      await db.settings.bulkPut(f.data.settings as never[]);
    }
  });
  return { added, updated };
}

const csvField = (s: string) => (/[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const csvAmount = (c: Cents) => (c / 100).toFixed(2).replace('.', ',');
const KIND_LABEL = { income: 'Einnahme', expense: 'Ausgabe', transfer: 'Umbuchung' } as const;

/** CSV für Excel (deutsch): BOM, Semikolon, Ausgaben negativ. */
export function transactionsToCSV(txs: Transaction[], accounts: Account[], categories: Category[]): string {
  const acc = new Map(accounts.map((a) => [a.id, a.name]));
  const cat = new Map(categories.map((c) => [c.id, c.name]));
  const rows = txs
    .filter((t) => t.deletedAt === null)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .map((t) => {
      const amount = t.kind === 'expense' ? -t.amount : t.amount;
      const account = t.kind === 'transfer' ? `${acc.get(t.accountId) ?? ''} → ${acc.get(t.toAccountId ?? '') ?? ''}` : acc.get(t.accountId) ?? '';
      return [formatDateDE(t.date), KIND_LABEL[t.kind], csvAmount(amount), account, cat.get(t.categoryId ?? '') ?? '', t.note]
        .map(csvField)
        .join(';');
    });
  return '﻿' + ['Datum;Art;Betrag;Konto;Kategorie;Notiz', ...rows].join('\r\n') + '\r\n';
}

/** Teilen-Menü (iPhone: „In Dateien sichern“), sonst normaler Download. */
export async function shareOrDownload(content: string, filename: string, mime: string): Promise<void> {
  const file = new File([content], filename, { type: mime });
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
