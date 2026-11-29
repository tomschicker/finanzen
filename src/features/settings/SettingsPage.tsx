import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sparkles, Trash2 } from 'lucide-react';
import { Card, Field, PageHeader } from '../../ui/common';
import { btnDanger, btnSecondary, input, segment, segmentWrap } from '../../ui/styles';
import { updateSettings, useList, useSettings } from '../../data/repo';
import { CONFIRM_WORD, clearAllData, loadSampleData } from '../../data/seed';
import { useToast } from '../shell/context';
import { AccountsEditor } from './AccountsEditor';
import { CategoriesEditor } from './CategoriesEditor';
import { BackupPanel } from './BackupPanel';
import type { Settings } from '../../types';

export default function SettingsPage() {
  const settings = useSettings();
  const txs = useList('transactions');
  const toast = useToast();
  const { hash } = useLocation();
  const [confirm, setConfirm] = useState('');

  useEffect(() => {
    if (hash === '#backup') document.getElementById('backup')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [hash]);

  if (!settings) return null;

  return (
    <>
      <PageHeader title="Einstellungen" />
      <div className="grid gap-4 md:grid-cols-2">
        <AccountsEditor />
        <BackupPanel />
        <CategoriesEditor />
        <div className="grid content-start gap-4">
          <Card title="Prognose & Darstellung">
            <div className="grid gap-4">
              <Field label="Durchschnitt der variablen Ausgaben über" hint="Grundlage für „Verfügbar bis Monatsende“ und die Prognose.">
                <select className={input} value={settings.forecastAvgMonths} aria-label="Prognose-Monate"
                  onChange={(e) => void updateSettings({ forecastAvgMonths: Number(e.target.value) })}>
                  {[1, 2, 3, 4, 6, 9, 12].map((m) => <option key={m} value={m}>{m} {m === 1 ? 'Monat' : 'Monate'}</option>)}
                </select>
              </Field>
              <div>
                <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">Design</span>
                <div className={segmentWrap}>
                  {([['system', 'System'], ['light', 'Hell'], ['dark', 'Dunkel']] as [Settings['theme'], string][]).map(([v, l]) => (
                    <button key={v} type="button" className={segment(settings.theme === v)} aria-pressed={settings.theme === v} onClick={() => void updateSettings({ theme: v })}>{l}</button>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          {txs && txs.length === 0 && (
            <Card title="Ausprobieren">
              <p className="mb-3 text-sm text-slate-500">Lade fiktive Beispieldaten für drei Monate, um alle Funktionen kennenzulernen. Du kannst sie später wieder löschen.</p>
              <button type="button" className={btnSecondary} onClick={() => void loadSampleData().then(() => toast({ message: 'Beispieldaten geladen' }))}>
                <Sparkles size={16} /> Beispieldaten laden
              </button>
            </Card>
          )}

          <Card title="Alle Daten löschen">
            <p className="mb-3 text-sm text-slate-500">Löscht alle Buchungen, Fixposten, Budgets, Anlagen und Einstellungen auf diesem Gerät. Erstelle vorher ein Backup. Zum Bestätigen tippe <strong>{CONFIRM_WORD}</strong>.</p>
            <div className="flex gap-2">
              <input className={input} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder={CONFIRM_WORD} aria-label="Bestätigung" />
              <button type="button" className={btnDanger} disabled={confirm.trim() !== CONFIRM_WORD}
                onClick={() => void clearAllData(confirm).then((ok) => { if (ok) { setConfirm(''); toast({ message: 'Alle Daten gelöscht' }); } })}>
                <Trash2 size={16} /> Löschen
              </button>
            </div>
          </Card>

          <p className="px-1 text-xs text-slate-400">
            Finanzen · Version {__APP_VERSION__} · Alle Daten bleiben auf diesem Gerät. Es werden keine Daten an Server übertragen.
          </p>
        </div>
      </div>
    </>
  );
}
