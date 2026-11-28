import { useEffect } from 'react';
import { ensureSeeded } from '../../data/seed';
import { getSettings, updateSettings, useSettings } from '../../data/repo';
import { materializeRecurring } from '../../logic/booking';
import { todayISO } from '../../logic/dates';

/** Beim Start: Grunddaten anlegen, fällige Fixposten buchen, dauerhaften Speicher anfragen. */
export async function runStartup(): Promise<void> {
  await ensureSeeded();
  await materializeRecurring(todayISO());
  const s = await getSettings();
  if (s.persistGranted === null && navigator.storage?.persist) {
    try {
      const granted = (await navigator.storage.persisted?.()) || (await navigator.storage.persist());
      await updateSettings({ persistGranted: granted });
    } catch {
      /* nicht unterstützt */
    }
  }
}

export function useStartup() {
  useEffect(() => {
    runStartup().catch((e) => console.error('Start fehlgeschlagen', e));
    const onVisible = () => {
      if (document.visibilityState === 'visible') materializeRecurring(todayISO()).catch(console.error);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);
}

/** Setzt `class="dark"` auf <html> passend zur Einstellung bzw. zum System. */
export function useTheme() {
  const settings = useSettings();
  const theme = settings?.theme ?? 'system';
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#020617' : '#0f766e');
    };
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, [theme]);
}
