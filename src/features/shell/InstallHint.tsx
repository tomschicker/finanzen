import { useState } from 'react';
import { Share, X } from 'lucide-react';
import { isIOS, isStandalone } from './platform';

/** Warnt auf dem iPhone, wenn die App im Safari-Tab statt installiert läuft. */
export function InstallHint() {
  const [hidden, setHidden] = useState(false);
  if (hidden || !isIOS() || isStandalone()) return null;
  return (
    <div className="mb-4 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200" role="alert">
      <Share size={20} className="mt-0.5 shrink-0" aria-hidden />
      <p className="flex-1">
        <strong>Für sicheres Speichern:</strong> Tippe auf Teilen und dann „Zum Home-Bildschirm“. Daten im Safari-Tab können von iOS
        gelöscht werden und sind getrennt von der installierten App.
      </p>
      <button type="button" onClick={() => setHidden(true)} aria-label="Hinweis ausblenden" className="self-start p-1">
        <X size={18} />
      </button>
    </div>
  );
}
