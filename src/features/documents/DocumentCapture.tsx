import { useRef, useState } from 'react';
import { Camera, FileText, ImagePlus, Loader2 } from 'lucide-react';
import { Sheet } from '../../ui/Sheet';
import { Field } from '../../ui/common';
import { btnPrimary, btnSecondary, input } from '../../ui/styles';
import { addDocument } from '../../data/documents';
import { prepareFile, type PreparedFile } from '../../logic/image';
import { DOC_KIND_LABEL, defaultDocName, formatBytes } from '../../logic/documents';
import { todayISO } from '../../logic/dates';
import type { DocumentKind, DocumentMeta } from '../../types';

/** Versteckte Datei-Eingaben: Kamera direkt (iPhone öffnet die Kamera) oder Foto/PDF auswählen. */
export function FilePickers({ onFile, cameraLabel = 'Kamera', compact }: { onFile: (f: File) => void; cameraLabel?: string; compact?: boolean }) {
  const camera = useRef<HTMLInputElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const take = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) onFile(f);
  };
  return (
    <div className={compact ? 'flex gap-2' : 'grid grid-cols-2 gap-2'}>
      <button type="button" className={compact ? btnSecondary : `${btnPrimary} min-h-[88px] flex-col`} onClick={() => camera.current?.click()}>
        <Camera size={compact ? 18 : 28} /> Foto aufnehmen
      </button>
      <button type="button" className={compact ? btnSecondary : `${btnSecondary} min-h-[88px] flex-col`} onClick={() => pick.current?.click()}>
        <ImagePlus size={compact ? 18 : 28} /> Foto oder PDF wählen
      </button>
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={take} aria-label={cameraLabel} />
      <input ref={pick} type="file" accept="image/*,application/pdf" className="hidden" onChange={take} aria-label="Datei auswählen" />
    </div>
  );
}

interface Props {
  open: boolean;
  onClose: () => void;
  link?: { transactionId?: string | null; recurringId?: string | null };
  defaultKind?: DocumentKind;
  onSaved?: (d: DocumentMeta) => void;
}

/** Beleg/Dokument aufnehmen: Foto oder Datei → Vorschau mit Name, Art, Datum → speichern. */
export function DocumentCapture({ open, onClose, link, defaultKind = 'receipt', onSaved }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [prepared, setPrepared] = useState<PreparedFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [documentMode, setDocumentMode] = useState(true);
  const [kind, setKind] = useState<DocumentKind>(defaultKind);
  const [date, setDate] = useState(todayISO());
  const [name, setName] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const reset = () => {
    setFile(null);
    setPrepared(null);
    setDocumentMode(true);
    setKind(defaultKind);
    setDate(todayISO());
    setName('');
    setNameTouched(false);
    setNote('');
    setError('');
  };
  const close = () => {
    reset();
    onClose();
  };

  const process = async (f: File, docMode: boolean) => {
    setBusy(true);
    setError('');
    try {
      setPrepared(await prepareFile(f, { documentMode: docMode }));
    } catch {
      setError('Das Bild konnte nicht gelesen werden. Versuch es bitte mit einem anderen Foto oder einer PDF.');
      setPrepared(null);
    } finally {
      setBusy(false);
    }
  };

  const onFile = (f: File) => {
    setFile(f);
    if (!nameTouched) setName(defaultDocName(kind, date));
    void process(f, documentMode);
  };

  const save = async () => {
    if (!prepared) return;
    const d = await addDocument({
      name: name.trim() || defaultDocName(kind, date), kind, date, mime: prepared.mime, size: prepared.data.byteLength,
      thumb: prepared.thumb, transactionId: link?.transactionId ?? null, recurringId: link?.recurringId ?? null, note: note.trim(),
    }, prepared.data);
    onSaved?.(d);
    close();
  };

  const isPdf = prepared?.mime === 'application/pdf';

  return (
    <Sheet open={open} onClose={close} title="Beleg / Dokument">
      {!file ? (
        <div className="grid gap-3">
          <FilePickers onFile={onFile} />
          <p className="text-xs text-slate-500">
            Tipp für mehrseitige Dokumente: In der Dateien-App „Dokumente scannen“ nutzen und hier die PDF auswählen.
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          <div className="flex min-h-[160px] items-center justify-center overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-800">
            {busy ? (
              <Loader2 className="animate-spin text-slate-400" size={28} aria-label="Wird verarbeitet" />
            ) : isPdf ? (
              <span className="flex flex-col items-center gap-1 text-sm text-slate-500"><FileText size={36} /> PDF · {formatBytes(prepared!.data.byteLength)}</span>
            ) : prepared?.thumb ? (
              <img src={prepared.thumb} alt="Vorschau" className="max-h-64 object-contain" />
            ) : null}
          </div>
          {!isPdf && (
            <label className="flex min-h-[44px] items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-brand-700" checked={documentMode}
                onChange={(e) => { setDocumentMode(e.target.checked); void process(file, e.target.checked); }} />
              Dokumentmodus (schwarz-weiß und kontrastreich, gut für Kassenzettel)
            </label>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="Art">
              <select className={input} value={kind} aria-label="Art" onChange={(e) => {
                const k = e.target.value as DocumentKind;
                setKind(k);
                if (!nameTouched) setName(defaultDocName(k, date));
              }}>
                {(Object.keys(DOC_KIND_LABEL) as DocumentKind[]).map((k) => <option key={k} value={k}>{DOC_KIND_LABEL[k]}</option>)}
              </select>
            </Field>
            <Field label="Datum">
              <input type="date" className={input} value={date} aria-label="Belegdatum" onChange={(e) => {
                setDate(e.target.value);
                if (!nameTouched && e.target.value) setName(defaultDocName(kind, e.target.value));
              }} />
            </Field>
          </div>
          <Field label="Name"><input className={input} value={name} aria-label="Name" onChange={(e) => { setName(e.target.value); setNameTouched(true); }} /></Field>
          <Field label="Notiz (optional)"><input className={input} value={note} aria-label="Notiz zum Dokument" onChange={(e) => setNote(e.target.value)} placeholder="z. B. Garantie bis 2028" /></Field>
          {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className={btnSecondary} onClick={reset}>Anderes Foto</button>
            <button type="button" className={`${btnPrimary} flex-1`} disabled={!prepared || busy} onClick={() => void save()}>Dokument speichern</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
