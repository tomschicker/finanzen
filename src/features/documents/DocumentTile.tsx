import { FileText, Link2 } from 'lucide-react';
import { DOC_KIND_LABEL } from '../../logic/documents';
import { formatDateDE } from '../../logic/dates';
import type { DocumentMeta } from '../../types';

export function DocumentTile({ doc, onOpen, small }: { doc: DocumentMeta; onOpen: () => void; small?: boolean }) {
  return (
    <button type="button" onClick={onOpen}
      className="group flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-left hover:border-brand-600 dark:border-slate-800 dark:bg-slate-900">
      <span className={`flex w-full items-center justify-center bg-slate-100 dark:bg-slate-800 ${small ? 'h-20' : 'h-32'}`}>
        {doc.thumb ? <img src={doc.thumb} alt="" className="h-full w-full object-cover" /> : <FileText size={small ? 24 : 32} className="text-slate-400" />}
      </span>
      <span className="block p-2">
        <span className="block truncate text-sm font-medium">{doc.name}</span>
        {!small && (
          <span className="flex items-center gap-1 text-xs text-slate-500">
            {DOC_KIND_LABEL[doc.kind]} · {formatDateDE(doc.date)}
            {(doc.transactionId || doc.recurringId) && <Link2 size={12} aria-label="verknüpft" />}
          </span>
        )}
      </span>
    </button>
  );
}
