import { db } from './db';
import type { DocumentMeta, NewRecord } from '../types';

/** Speichert Metadaten und Datei eines Dokuments in einem Schritt. */
export async function addDocument(meta: NewRecord<DocumentMeta>, data: ArrayBuffer): Promise<DocumentMeta> {
  const now = Date.now();
  const rec: DocumentMeta = { ...meta, size: data.byteLength, id: crypto.randomUUID(), createdAt: now, updatedAt: now, deletedAt: null };
  await db.transaction('rw', db.documents, db.documentFiles, async () => {
    await db.documents.add(rec);
    await db.documentFiles.add({ id: rec.id, data });
  });
  return rec;
}

export async function getDocumentData(id: string): Promise<ArrayBuffer | undefined> {
  return (await db.documentFiles.get(id))?.data;
}

/** Verknüpft ein Dokument mit einer Buchung und/oder einem Fixposten (null löst die Verknüpfung). */
export async function linkDocument(id: string, link: { transactionId?: string | null; recurringId?: string | null }): Promise<void> {
  await db.documents.update(id, { ...link, updatedAt: Date.now() });
}

/** Löscht ein Dokument: Metadaten als gelöscht markiert, die Datei selbst wird entfernt, um Speicher freizugeben. */
export async function removeDocument(id: string): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.documents, db.documentFiles, async () => {
    await db.documents.update(id, { deletedAt: now, updatedAt: now });
    await db.documentFiles.delete(id);
  });
}
