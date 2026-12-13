import { db } from '../data/db';
import { updateSettings } from '../data/repo';
import { formatDateDE } from './dates';
import { fromBase64, toBase64 } from './base64';
import type { Account, Category, Cents, TableName, Transaction } from '../types';

/** 2 = mit Belegen/Dokumenten (documents + documentFiles als Base64). */
export const SCHEMA_VERSION = 2;
const TABLES: TableName[] = ['accounts', 'categories', 'transactions', 'recurrings', 'budgets', 'investments', 'documents'];

export interface BackupFile {
  app: 'finanzen';
  schemaVersion: number;
  exportedAt: number;
  data: Record<TableName | 'settings' | 'documentFiles', unknown[]>;
}

export class BackupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupError';
  }
}

const INVALID = 'Die Datei ist kein gültiges Finanzen-Backup.';

/** Kompletter Datenbestand inkl. gelöschter Datensätze. */
export async function exportAll(): Promise<BackupFile> {
  const data = {} as BackupFile['data'];
  await db.transaction('r', [...TABLES.map((t) => db[t]), db.settings, db.documentFiles], async () => {
    for (const t of TABLES) data[t] = await db[t].toArray();
    data.settings = await db.settings.toArray();
    data.documentFiles = (await db.documentFiles.toArray()).map((f) => ({ id: f.id, data: toBase64(f.data) }));
  });
  return { app: 'finanzen', schemaVersion: SCHEMA_VERSION, exportedAt: Date.now(), data };
}

/** Erst aufrufen, wenn die Backup-Datei wirklich gespeichert bzw. geteilt wurde. */
export async function markBackupDone(): Promise<void> {
  await updateSettings({ lastBackupAt: Date.now() });
}

type Row = Record<string, unknown>;
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isDateOrNull = (v: unknown) => v === null || v === undefined || isDate(v);
const isInt = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v);
const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown) => typeof v === 'string';
const oneOf = (...vals: string[]) => (v: unknown) => typeof v === 'string' && vals.includes(v);

const BASE_CHECK = (r: Row) =>
  isStr(r.id) && isNum(r.createdAt) && isNum(r.updatedAt) && (r.deletedAt === null || isNum(r.deletedAt));

const TABLE_CHECK: Record<TableName, (r: Row) => boolean> = {
  accounts: (r) => isStr(r.name) && isInt(r.openingBalance) && isDate(r.openingDate) && typeof r.archived === 'boolean' &&
    (r.role === undefined || oneOf('everyday', 'savings', 'investment', 'business')(r.role)),
  categories: (r) => isStr(r.name) && oneOf('income', 'expense')(r.kind) && isStr(r.icon) && isStr(r.color) && isNum(r.sortOrder),
  transactions: (r) =>
    isDate(r.date) && isInt(r.amount) && (r.amount as number) > 0 && oneOf('income', 'expense', 'transfer')(r.kind) &&
    isStr(r.accountId) && isStr(r.note),
  recurrings: (r) =>
    isStr(r.name) && oneOf('income', 'expense')(r.kind) && isDate(r.startDate) && isDateOrNull(r.endDate) && isInt(r.amount) &&
    Array.isArray(r.parts) && (r.parts as Row[]).every((p) => isStr(p.name) && isInt(p.amount)) &&
    Array.isArray(r.skippedDates) && typeof r.autoBook === 'boolean' &&
    oneOf('weekly', 'monthly', 'bimonthly', 'quarterly', 'semiannual', 'yearly')(r.interval),
  budgets: (r) => isStr(r.categoryId) && isInt(r.amount) && typeof r.validFrom === 'string' && /^\d{4}-\d{2}$/.test(r.validFrom),
  investments: (r) =>
    isStr(r.name) && isInt(r.currentValue) && isDate(r.valueDate) && isInt(r.monthlyContribution) &&
    typeof r.returns === 'object' && r.returns !== null &&
    ['pessimistic', 'expected', 'optimistic'].every((k) => isNum((r.returns as Row)[k])) && Array.isArray(r.history),
  documents: (r) =>
    isStr(r.name) && oneOf('receipt', 'invoice', 'contract', 'warranty', 'other')(r.kind) && isDate(r.date) && isStr(r.mime) &&
    isInt(r.size) && (r.thumb === null || isStr(r.thumb)) && (r.transactionId === null || isStr(r.transactionId)) &&
    (r.recurringId === null || isStr(r.recurringId)) && isStr(r.note),
};

/** Prüft jeden Datensatz eines Backups; wirft `BackupError`, wenn etwas nicht passt. */
function validate(f: BackupFile): void {
  for (const t of TABLES) {
    for (const r of f.data[t]) {
      if (typeof r !== 'object' || r === null || !BASE_CHECK(r as Row) || !TABLE_CHECK[t](r as Row)) {
        throw new BackupError(INVALID);
      }
    }
  }
  for (const f2 of f.data.documentFiles as Row[]) {
    if (typeof f2 !== 'object' || f2 === null || !isStr(f2.id) || !isStr(f2.data)) throw new BackupError(INVALID);
  }
}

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
  // Backups vor Version 2 haben noch keine Dokumente.
  if (f.data.documents === undefined) f.data.documents = [];
  if (f.data.documentFiles === undefined) f.data.documentFiles = [];
  if (!Array.isArray(f.data.documentFiles)) throw new BackupError(INVALID);
  for (const t of TABLES) if (!Array.isArray(f.data[t])) throw new BackupError(INVALID);
  if (!Array.isArray(f.data.settings)) f.data.settings = [];
  return f as BackupFile;
}

/** Spielt ein Backup ein – alles oder nichts. */
export async function importBackup(f: BackupFile, mode: 'replace' | 'merge'): Promise<{ added: number; updated: number }> {
  validate(f);
  let added = 0;
  let updated = 0;
  type Rec = { id: string; updatedAt: number; occurrenceKey?: string };
  try {
    const files = (f.data.documentFiles as { id: string; data: string }[]).map((x) => {
      try {
        return { id: x.id, data: fromBase64(x.data) };
      } catch {
        throw new BackupError(INVALID);
      }
    });
    await db.transaction('rw', [...TABLES.map((t) => db[t]), db.settings, db.documentFiles], async () => {
      if (mode === 'replace') {
        await db.documentFiles.clear();
        await db.documentFiles.bulkAdd(files);
      } else {
        for (const file of files) if (!(await db.documentFiles.get(file.id))) await db.documentFiles.add(file);
      }
      for (const t of TABLES) {
        const rows = f.data[t] as Rec[];
        const table = db[t] as unknown as import('dexie').Table<Rec, string>;
        if (mode === 'replace') {
          await table.clear();
          await table.bulkAdd(rows);
          added += rows.length;
          continue;
        }
        for (const row of rows) {
          // Fixbuchungen desselben Termins können auf zwei Geräten mit verschiedenen IDs entstanden sein.
          const local = (await table.get(row.id)) ??
            (t === 'transactions' && row.occurrenceKey ? await db.transactions.where('occurrenceKey').equals(row.occurrenceKey).first() : undefined);
          if (!local) {
            await table.add(row);
            added++;
          } else if (row.updatedAt > local.updatedAt) {
            if (local.id !== row.id) await table.delete(local.id);
            await table.put(row);
            updated++;
          }
        }
      }
      if (mode === 'replace' && f.data.settings.length > 0) {
        await db.settings.clear();
        await db.settings.bulkPut(f.data.settings as never[]);
      }
    });
  } catch (e) {
    if (e instanceof BackupError) throw e;
    throw new BackupError('Das Backup konnte nicht eingespielt werden, weil die Daten nicht zusammenpassen. Es wurde nichts verändert.');
  }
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

/** Teilen-Menü (iPhone: „In Dateien sichern“), sonst normaler Download. `false`, wenn abgebrochen. */
export async function shareOrDownload(content: BlobPart, filename: string, mime: string): Promise<boolean> {
  const file = new File([content], filename, { type: mime });
  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return true;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return false;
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
  return true;
}
