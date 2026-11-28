import { Link } from 'react-router-dom';
import { HardDriveDownload } from 'lucide-react';
import { useList, useSettings } from '../../data/repo';

export const BACKUP_REMINDER_DAYS = 14;

export function needsBackupReminder(lastBackupAt: number | null, hasData: boolean, now: number): boolean {
  if (!hasData) return false;
  if (lastBackupAt === null) return true;
  return now - lastBackupAt > BACKUP_REMINDER_DAYS * 86_400_000;
}

export function BackupReminder() {
  const settings = useSettings();
  const txs = useList('transactions');
  if (!settings || !txs || !needsBackupReminder(settings.lastBackupAt, txs.length > 0, Date.now())) return null;
  return (
    <Link
      to="/einstellungen#backup"
      className="mb-4 flex items-center gap-3 rounded-2xl border border-sky-300 bg-sky-50 p-3 text-sm text-sky-900 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200"
    >
      <HardDriveDownload size={20} className="shrink-0" aria-hidden />
      <span className="flex-1">
        {settings.lastBackupAt === null ? 'Du hast noch kein Backup erstellt.' : `Dein letztes Backup ist über ${BACKUP_REMINDER_DAYS} Tage alt.`}{' '}
        <strong>Jetzt sichern</strong>
      </span>
    </Link>
  );
}
