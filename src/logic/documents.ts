import { formatDateDE } from './dates';
import type { DocumentKind, DocumentMeta, ISODate } from '../types';

export const DOC_KIND_LABEL: Record<DocumentKind, string> = {
  receipt: 'Kassenzettel',
  invoice: 'Rechnung',
  contract: 'Vertrag',
  warranty: 'Garantie',
  other: 'Dokument',
};

export function defaultDocName(kind: DocumentKind, date: ISODate): string {
  return `${DOC_KIND_LABEL[kind]} ${formatDateDE(date)}`;
}

/** Suche in Name und Notiz, optional nach Art; neueste zuerst. */
export function filterDocuments(docs: DocumentMeta[], text: string, kind: DocumentKind | ''): DocumentMeta[] {
  const q = text.trim().toLocaleLowerCase('de');
  return docs
    .filter((d) => d.deletedAt === null && (!kind || d.kind === kind) && (!q || `${d.name} ${d.note}`.toLocaleLowerCase('de').includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

/** Dateiname zum Teilen/Speichern, z. B. „Kassenzettel 13.12.2026.jpg“. */
export function exportFileName(d: Pick<DocumentMeta, 'name' | 'mime'>): string {
  const ext = d.mime === 'application/pdf' ? 'pdf' : d.mime === 'image/png' ? 'png' : 'jpg';
  return `${d.name.replace(/[\\/:*?"<>|]/g, '-')}.${ext}`;
}
