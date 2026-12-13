import { useEffect, useState } from 'react';
import { Camera, FolderOpen, Search } from 'lucide-react';
import { EmptyState, PageHeader } from '../../ui/common';
import { btnPrimary, input } from '../../ui/styles';
import { useList } from '../../data/repo';
import { DOC_KIND_LABEL, filterDocuments, formatBytes } from '../../logic/documents';
import { DocumentCapture } from './DocumentCapture';
import { DocumentViewer } from './DocumentViewer';
import { DocumentTile } from './DocumentTile';
import type { DocumentKind, DocumentMeta } from '../../types';

export default function DocumentsPage() {
  const docs = useList('documents');
  const [text, setText] = useState('');
  const [kind, setKind] = useState<DocumentKind | ''>('');
  const [capturing, setCapturing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [usage, setUsage] = useState<number | null>(null);

  useEffect(() => {
    void navigator.storage?.estimate?.().then((e) => setUsage(e.usage ?? null)).catch(() => {});
  }, [docs?.length]);

  const list = filterDocuments(docs ?? [], text, kind);
  const open: DocumentMeta | null = openId ? (docs ?? []).find((d) => d.id === openId) ?? null : null;
  const total = (docs ?? []).filter((d) => d.deletedAt === null).reduce((s, d) => s + d.size, 0);

  return (
    <>
      <PageHeader
        title="Dokumente"
        subtitle="Kassenzettel, Rechnungen, Verträge und Garantien"
        actions={<button type="button" className={btnPrimary} onClick={() => setCapturing(true)}><Camera size={18} /> Dokument aufnehmen</button>}
      />

      <div className="mb-4 grid gap-2 md:grid-cols-[1fr_12rem]">
        <label className="relative">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className={`${input} pl-9`} placeholder="Suchen…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Dokumente durchsuchen" />
        </label>
        <select className={input} value={kind} onChange={(e) => setKind(e.target.value as DocumentKind | '')} aria-label="Art filtern">
          <option value="">Alle Arten</option>
          {(Object.keys(DOC_KIND_LABEL) as DocumentKind[]).map((k) => <option key={k} value={k}>{DOC_KIND_LABEL[k]}</option>)}
        </select>
      </div>

      {docs && list.length === 0 && (
        <EmptyState icon={<FolderOpen size={32} />} title={docs.length === 0 ? 'Noch keine Dokumente' : 'Nichts gefunden'}>
          {docs.length === 0 && 'Fotografiere einen Kassenzettel oder wähle eine PDF aus. Belege kannst du auch direkt beim Erfassen einer Ausgabe anhängen.'}
        </EmptyState>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {list.map((d) => <DocumentTile key={d.id} doc={d} onOpen={() => setOpenId(d.id)} />)}
      </div>

      {(docs?.length ?? 0) > 0 && (
        <p className="mt-4 text-xs text-slate-500">
          {list.length} Dokumente · {formatBytes(total)}
          {usage !== null && <> · Die App belegt insgesamt {formatBytes(usage)} auf diesem Gerät</>}. Dokumente sind im Backup enthalten.
        </p>
      )}

      <DocumentCapture open={capturing} onClose={() => setCapturing(false)} />
      <DocumentViewer doc={open} onClose={() => setOpenId(null)} />
    </>
  );
}
