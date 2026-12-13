import { addDocument, getDocumentData, removeDocument, linkDocument } from '../../src/data/documents';
import { repo } from '../../src/data/repo';
import { db } from '../../src/data/db';
import { defaultDocName, DOC_KIND_LABEL } from '../../src/logic/documents';
import { toBase64, fromBase64 } from '../../src/logic/base64';
import { exportAll, importBackup, parseBackup, BackupError, SCHEMA_VERSION } from '../../src/logic/backup';
import type { DocumentMeta, NewRecord } from '../../src/types';

const bytes = (...n: number[]) => new Uint8Array(n).buffer;
const meta = (p: Partial<NewRecord<DocumentMeta>> = {}): NewRecord<DocumentMeta> => ({
  name: 'Kassenzettel 13.12.2026', kind: 'receipt', date: '2026-12-13', mime: 'image/jpeg', size: 3,
  thumb: null, transactionId: null, recurringId: null, note: '', ...p,
});

test('defaultDocName', () => {
  expect(defaultDocName('receipt', '2026-12-13')).toBe('Kassenzettel 13.12.2026');
  expect(defaultDocName('invoice', '2026-01-02')).toBe('Rechnung 02.01.2026');
  expect(DOC_KIND_LABEL.warranty).toBe('Garantie');
});

test('base64 hin und zurück', () => {
  const buf = bytes(0, 1, 2, 250, 255);
  expect(toBase64(buf)).toBe('AAEC+v8=');
  expect([...new Uint8Array(fromBase64(toBase64(buf)))]).toEqual([0, 1, 2, 250, 255]);
});

test('Dokument speichern, Datei lesen, verknüpfen, löschen', async () => {
  const d = await addDocument(meta(), bytes(1, 2, 3));
  expect((await repo.documents.list()).map((x) => x.name)).toEqual(['Kassenzettel 13.12.2026']);
  expect([...new Uint8Array((await getDocumentData(d.id))!)]).toEqual([1, 2, 3]);
  await linkDocument(d.id, { transactionId: 't1' });
  expect((await repo.documents.get(d.id))?.transactionId).toBe('t1');
  await removeDocument(d.id);
  expect(await repo.documents.list()).toHaveLength(0);
  expect(await getDocumentData(d.id)).toBeUndefined();
});

test('Backup enthält Dokumente samt Datei und stellt sie wieder her', async () => {
  const d = await addDocument(meta(), bytes(9, 8, 7));
  const file = parseBackup(JSON.stringify(await exportAll()));
  expect(file.schemaVersion).toBe(SCHEMA_VERSION);
  await db.documents.clear();
  await db.documentFiles.clear();
  await importBackup(file, 'replace');
  expect((await repo.documents.get(d.id))?.name).toBe('Kassenzettel 13.12.2026');
  expect([...new Uint8Array((await getDocumentData(d.id))!)]).toEqual([9, 8, 7]);
});

test('Backup merge fügt fehlende Dokumente hinzu', async () => {
  const d = await addDocument(meta(), bytes(5));
  const file = await exportAll();
  await db.documents.clear();
  await db.documentFiles.clear();
  await importBackup(parseBackup(JSON.stringify(file)), 'merge');
  expect([...new Uint8Array((await getDocumentData(d.id))!)]).toEqual([5]);
});

test('Altes Backup (Version 1) ohne Dokumente lässt sich weiter einspielen', async () => {
  const v1 = { app: 'finanzen', schemaVersion: 1, exportedAt: 1, data: { accounts: [], categories: [], transactions: [], recurrings: [], budgets: [], investments: [], settings: [] } };
  const f = parseBackup(JSON.stringify(v1));
  await expect(importBackup(f, 'merge')).resolves.toEqual({ added: 0, updated: 0 });
});

test('Kaputte Dokumentdaten werden abgelehnt', async () => {
  await addDocument(meta(), bytes(1));
  const file = await exportAll();
  (file.data.documentFiles as { id: string; data: unknown }[])[0].data = 42;
  await expect(importBackup(parseBackup(JSON.stringify(file)), 'replace')).rejects.toThrow(BackupError);
});
