import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, ShieldCheck, ShieldAlert, Upload } from 'lucide-react';
import { Card } from '../../ui/common';
import { Sheet } from '../../ui/Sheet';
import { btnPrimary, btnSecondary } from '../../ui/styles';
import { repo, useSettings } from '../../data/repo';
import { exportAll, importBackup, markBackupDone, parseBackup, shareOrDownload, transactionsToCSV, BackupError, type BackupFile } from '../../logic/backup';
import { todayISO } from '../../logic/dates';
import { useToast } from '../shell/context';

const TABLE_LABEL: Record<string, string> = {
  accounts: 'Konten', categories: 'Kategorien', transactions: 'Buchungen', recurrings: 'Fixposten', budgets: 'Budgets', investments: 'Anlagen', documents: 'Dokumente',
};

export function BackupPanel() {
  const settings = useSettings();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [error, setError] = useState('');

  const doExport = async () => {
    const file = await exportAll();
    const done = await shareOrDownload(JSON.stringify(file), `finanzen-backup-${todayISO()}.json`, 'application/json');
    if (!done) return;
    await markBackupDone();
    toast({ message: 'Backup erstellt' });
  };

  const doCsv = async () => {
    const [txs, accounts, categories] = await Promise.all([repo.transactions.list(), repo.accounts.list(), repo.categories.list()]);
    await shareOrDownload(transactionsToCSV(txs, accounts, categories), `finanzen-buchungen-${todayISO()}.csv`, 'text/csv');
  };

  const onFile = async (f: File | undefined) => {
    setError('');
    if (!f) return;
    try {
      setPending(parseBackup(await f.text()));
    } catch (e) {
      setError(e instanceof BackupError ? e.message : 'Die Datei konnte nicht gelesen werden.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const apply = async (mode: 'replace' | 'merge') => {
    if (!pending) return;
    if (mode === 'replace' && !window.confirm('Alle aktuellen Daten werden durch das Backup ersetzt. Fortfahren?')) return;
    try {
      const res = await importBackup(pending, mode);
      toast({ message: mode === 'replace' ? 'Backup wiederhergestellt' : `${res.added} neu, ${res.updated} aktualisiert` });
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Import fehlgeschlagen.');
    }
  };

  const last = settings?.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleDateString('de-DE') : null;

  return (
    <Card title="Backup & Daten" className="scroll-mt-20">
      <div id="backup" />
      <p className="mb-3 text-sm text-slate-500">
        Deine Daten liegen nur auf diesem Gerät. Sichere sie regelmäßig – auf dem iPhone z. B. über „In Dateien sichern“ in iCloud Drive.
        Mit einem Backup kannst du Daten auch auf ein anderes Gerät übertragen.
      </p>
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} onClick={() => void doExport()}><Download size={16} /> Backup erstellen</button>
        <button type="button" className={btnSecondary} onClick={() => fileRef.current?.click()}><Upload size={16} /> Backup wiederherstellen</button>
        <button type="button" className={btnSecondary} onClick={() => void doCsv()}><FileSpreadsheet size={16} /> Buchungen als CSV</button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} aria-label="Backup-Datei" />
      </div>
      {error && <p className="mb-2 text-sm font-medium text-red-600" role="alert">{error}</p>}
      <ul className="grid gap-1 text-sm text-slate-500">
        <li>Letztes Backup: <strong className="text-slate-900 dark:text-slate-100">{last ?? 'noch keins'}</strong></li>
        <li className="flex items-center gap-1">
          {settings?.persistGranted ? <ShieldCheck size={16} className="text-emerald-600" /> : <ShieldAlert size={16} className="text-amber-600" />}
          {settings?.persistGranted ? 'Dauerhafter Speicher ist aktiv.' : 'Dauerhafter Speicher wurde nicht bestätigt – Backups sind besonders wichtig.'}
        </li>
      </ul>

      <Sheet open={pending !== null} onClose={() => setPending(null)} title="Backup wiederherstellen">
        {pending && (
          <div className="grid gap-3">
            <p className="text-sm text-slate-500">Backup vom {new Date(pending.exportedAt).toLocaleString('de-DE')}</p>
            <ul className="grid grid-cols-2 gap-1 text-sm">
              {Object.entries(TABLE_LABEL).map(([k, label]) => (
                <li key={k} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5 dark:bg-slate-800">
                  <span>{label}</span><strong>{(pending.data[k as keyof BackupFile['data']] as { deletedAt?: number | null }[]).filter((r) => !r.deletedAt).length}</strong>
                </li>
              ))}
            </ul>
            <button type="button" className={btnSecondary} onClick={() => void apply('merge')}>Zusammenführen (Neueres gewinnt)</button>
            <button type="button" className={btnPrimary} onClick={() => void apply('replace')}>Alles ersetzen</button>
          </div>
        )}
      </Sheet>
    </Card>
  );
}
