import { exportAll, parseBackup, importBackup, transactionsToCSV, BackupError, SCHEMA_VERSION, markBackupDone } from '../../src/logic/backup';
import { db } from '../../src/data/db';
import { repo, getSettings } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { account, category, tx } from '../fixtures';

const t = (date: string, amount: number) => ({
  date, amount, kind: 'expense' as const, accountId: 'a', toAccountId: null, categoryId: null, note: '',
  recurringId: null, occurrenceDate: null, partIndex: null,
});

test('Export → Import replace stellt alles wieder her', async () => {
  await ensureSeeded();
  await repo.transactions.add(t('2026-11-01', 100));
  const del = await repo.transactions.add(t('2026-11-02', 200));
  await repo.transactions.remove(del.id);
  const file = await exportAll();
  expect(file.app).toBe('finanzen');
  expect(file.schemaVersion).toBe(SCHEMA_VERSION);
  expect(file.data.transactions).toHaveLength(2);

  const cats = (await repo.categories.list()).length;
  await db.transactions.clear();
  await db.categories.clear();
  await repo.transactions.add(t('2026-12-24', 999));

  const parsed = parseBackup(JSON.stringify(file));
  await importBackup(parsed, 'replace');
  expect((await repo.transactions.list()).map((x) => x.amount)).toEqual([100]);
  expect(await db.transactions.count()).toBe(2);
  expect((await repo.categories.list()).length).toBe(cats);
});

test('merge: neueres updatedAt gewinnt', async () => {
  const a = await repo.accounts.add({ name: 'Alt', type: 'checking', openingBalance: 0, openingDate: '2026-01-01', archived: false });
  const file = await exportAll();
  await repo.accounts.update(a.id, { name: 'Lokal neuer' });
  const res = await importBackup(file, 'merge');
  expect((await repo.accounts.get(a.id))?.name).toBe('Lokal neuer');
  expect(res.updated).toBe(0);

  const newer = structuredClone(file);
  newer.data.accounts = [{ ...(newer.data.accounts[0] as object), name: 'Backup neuer', updatedAt: Date.now() + 10_000 }];
  const res2 = await importBackup(newer, 'merge');
  expect((await repo.accounts.get(a.id))?.name).toBe('Backup neuer');
  expect(res2.updated).toBe(1);
});

test('merge fügt fehlende Datensätze hinzu', async () => {
  const file = await exportAll();
  file.data.transactions = [{ ...t('2026-11-01', 500), id: 'x1', createdAt: 1, updatedAt: 1, deletedAt: null }];
  const res = await importBackup(file, 'merge');
  expect(res.added).toBe(1);
  expect((await repo.transactions.get('x1'))?.amount).toBe(500);
});

test('ungültige Datei wird abgelehnt, Daten bleiben', async () => {
  await ensureSeeded();
  const before = (await repo.categories.list()).length;
  expect(() => parseBackup('{"foo":1}')).toThrow('kein gültiges Finanzen-Backup');
  expect(() => parseBackup('nicht json')).toThrow(BackupError);
  expect(() => parseBackup(JSON.stringify({ app: 'finanzen', schemaVersion: 1, exportedAt: 0, data: { accounts: [] } }))).toThrow('kein gültiges Finanzen-Backup');
  expect(() => parseBackup(JSON.stringify({ app: 'finanzen', schemaVersion: 99, exportedAt: 0, data: {} }))).toThrow('neueren App-Version');
  expect((await repo.categories.list()).length).toBe(before);
});

test('Import mit kaputtem Datensatz bricht komplett ab', async () => {
  await ensureSeeded();
  const before = await db.categories.count();
  const file = await exportAll();
  file.data.categories = [...file.data.categories, { name: 'ohne id' }];
  await expect(importBackup(file, 'replace')).rejects.toThrow();
  expect(await db.categories.count()).toBe(before);
});

test('CSV', () => {
  const kaffee = tx({ date: '2026-11-28', amount: 350, categoryId: 'cafe', note: 'Latte; to go' });
  const gehalt = tx({ date: '2026-11-01', amount: 300000, kind: 'income', categoryId: null });
  const csv = transactionsToCSV([gehalt, kaffee], [account({ id: 'giro', name: 'Girokonto' })], [category({ id: 'cafe', name: 'Restaurant & Café' })]);
  expect(csv.startsWith('﻿Datum;Art;Betrag;Konto;Kategorie;Notiz\r\n')).toBe(true);
  expect(csv).toContain('28.11.2026;Ausgabe;-3,50;Girokonto;Restaurant & Café;"Latte; to go"');
  expect(csv).toContain('01.11.2026;Einnahme;3000,00;Girokonto;;');
});

test('Review I7: exportAll allein setzt lastBackupAt nicht, markBackupDone schon', async () => {
  await exportAll();
  expect((await getSettings()).lastBackupAt).toBeNull();
  await markBackupDone();
  expect((await getSettings()).lastBackupAt).toBeGreaterThan(0);
});

const fixTx = (id: string, updatedAt: number, amount: number) => ({
  ...t('2026-12-01', amount), id, createdAt: 1, updatedAt, deletedAt: null,
  recurringId: 'gehalt', occurrenceDate: '2026-12-01', occurrenceKey: 'gehalt|2026-12-01|all',
});

test('Review I4: merge gleicht Fixbuchungen über occurrenceKey ab', async () => {
  await db.transactions.add(fixTx('lokal', 100, 300000));
  const file = await exportAll();
  file.data.transactions = [fixTx('fremd', 200, 310000)];
  const res = await importBackup(file, 'merge');
  const all = await repo.transactions.list();
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ id: 'fremd', amount: 310000 });
  expect(res.updated).toBe(1);

  file.data.transactions = [fixTx('alt', 50, 1)];
  await importBackup(file, 'merge');
  expect((await repo.transactions.list()).map((x) => x.id)).toEqual(['fremd']);
});

test('Review I5: Datensätze mit falschen Feldern werden abgelehnt', async () => {
  const file = await exportAll();
  file.data.transactions = [{ ...t('2026-11-01', 100), id: 'x', createdAt: 1, updatedAt: 1, deletedAt: null, amount: '12,50' }];
  await expect(importBackup(file, 'replace')).rejects.toThrow(BackupError);
  file.data.transactions = [{ ...t('2026-11-01', 100), id: 'x', createdAt: 1, updatedAt: 1 }];
  await expect(importBackup(file, 'replace')).rejects.toThrow(BackupError);
  file.data.transactions = [{ ...t('28.11.2026', 100), id: 'x', createdAt: 1, updatedAt: 1, deletedAt: null }];
  await expect(importBackup(file, 'replace')).rejects.toThrow(BackupError);
  expect(await db.transactions.count()).toBe(0);
});
