import { useState } from 'react';
import { Paperclip } from 'lucide-react';
import { btnSecondary } from '../../ui/styles';
import { useList } from '../../data/repo';
import { DocumentCapture } from './DocumentCapture';
import { DocumentViewer } from './DocumentViewer';
import { DocumentTile } from './DocumentTile';
import type { DocumentKind, DocumentMeta } from '../../types';

/** Belege zu einer Buchung oder einem Fixposten, mit Knopf zum Hinzufügen. */
export function AttachmentList({ transactionId, recurringId, defaultKind = 'receipt', label = 'Beleg hinzufügen' }: {
  transactionId?: string;
  recurringId?: string;
  defaultKind?: DocumentKind;
  label?: string;
}) {
  const docs = (useList('documents') ?? []).filter((d) =>
    (transactionId && d.transactionId === transactionId) || (recurringId && d.recurringId === recurringId));
  const [capturing, setCapturing] = useState(false);
  const [open, setOpen] = useState<DocumentMeta | null>(null);
  const current = open ? docs.find((d) => d.id === open.id) ?? null : null;
  return (
    <div className="grid gap-2" data-testid="attachments">
      {docs.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {docs.map((d) => <DocumentTile key={d.id} doc={d} small onOpen={() => setOpen(d)} />)}
        </div>
      )}
      <button type="button" className={btnSecondary} onClick={() => setCapturing(true)}>
        <Paperclip size={16} /> {label}
      </button>
      <DocumentCapture open={capturing} onClose={() => setCapturing(false)} link={{ transactionId, recurringId }} defaultKind={defaultKind} />
      <DocumentViewer doc={current} onClose={() => setOpen(null)} />
    </div>
  );
}
