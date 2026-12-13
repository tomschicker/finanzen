import { useEffect, useState } from 'react';
import { ExternalLink, FileText, Share, Trash2 } from 'lucide-react';
import { Sheet } from '../../ui/Sheet';
import { Field } from '../../ui/common';
import { btnDanger, btnPrimary, btnSecondary, input } from '../../ui/styles';
import { getDocumentData, removeDocument } from '../../data/documents';
import { repo, useList } from '../../data/repo';
import { shareOrDownload } from '../../logic/backup';
import { DOC_KIND_LABEL, exportFileName, formatBytes } from '../../logic/documents';
import { formatDateDE } from '../../logic/dates';
import { formatEUR } from '../../logic/money';
import type { DocumentMeta } from '../../types';

/** Großansicht eines Dokuments mit Teilen/Sichern, Umbenennen und Löschen. */
export function DocumentViewer({ doc, onClose }: { doc: DocumentMeta | null; onClose: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const txs = useList('transactions') ?? [];
  const recurrings = useList('recurrings') ?? [];

  useEffect(() => {
    if (!doc) return;
    setName(doc.name);
    setNote(doc.note);
    let objectUrl: string | null = null;
    let cancelled = false;
    void getDocumentData(doc.id).then((data) => {
      if (cancelled || !data) return;
      const b = new Blob([data], { type: doc.mime });
      objectUrl = URL.createObjectURL(b);
      setBlob(b);
      setUrl(objectUrl);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl(null);
      setBlob(null);
    };
  }, [doc]);

  if (!doc) return null;
  const tx = doc.transactionId ? txs.find((t) => t.id === doc.transactionId) : undefined;
  const rec = doc.recurringId ? recurrings.find((r) => r.id === doc.recurringId) : undefined;
  const changed = name.trim() !== doc.name || note.trim() !== doc.note;

  const remove = async () => {
    if (!window.confirm(`„${doc.name}“ endgültig löschen?`)) return;
    await removeDocument(doc.id);
    onClose();
  };

  return (
    <Sheet open onClose={onClose} title={doc.name}>
      <div className="grid gap-3">
        <div className="flex min-h-[200px] items-center justify-center overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800">
          {doc.mime === 'application/pdf' ? (
            <span className="flex flex-col items-center gap-2 p-6 text-sm text-slate-500">
              <FileText size={40} /> PDF · {formatBytes(doc.size)}
              {url && <a href={url} target="_blank" rel="noreferrer" className={btnSecondary}><ExternalLink size={16} /> PDF öffnen</a>}
            </span>
          ) : url ? (
            <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={doc.name} className="max-h-[60dvh] w-full object-contain" /></a>
          ) : (
            doc.thumb && <img src={doc.thumb} alt="" className="max-h-[60dvh] object-contain blur-[1px]" />
          )}
        </div>
        <p className="text-sm text-slate-500">
          {DOC_KIND_LABEL[doc.kind]} vom {formatDateDE(doc.date)} · {formatBytes(doc.size)}
          {tx && <> · gehört zur Buchung „{tx.note || 'ohne Notiz'}“ ({formatEUR(tx.amount)}, {formatDateDE(tx.date)})</>}
          {rec && <> · gehört zu „{rec.name}“</>}
        </p>
        <Field label="Name"><input className={input} value={name} onChange={(e) => setName(e.target.value)} aria-label="Dokumentname" /></Field>
        <Field label="Notiz"><input className={input} value={note} onChange={(e) => setNote(e.target.value)} aria-label="Dokumentnotiz" /></Field>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnDanger} onClick={() => void remove()} aria-label="Dokument löschen"><Trash2 size={16} /></button>
          <button type="button" className={`${btnSecondary} flex-1`} disabled={!blob} onClick={() => blob && void shareOrDownload(blob, exportFileName(doc), doc.mime)}>
            <Share size={16} /> Teilen / Sichern
          </button>
          {changed && (
            <button type="button" className={btnPrimary} onClick={() => void repo.documents.update(doc.id, { name: name.trim() || doc.name, note: note.trim() })}>
              Änderungen speichern
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
