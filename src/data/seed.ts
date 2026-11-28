import { db } from './db';
import { repo, updateSettings } from './repo';
import { todayISO } from '../logic/dates';
import type { Kind } from '../types';

export const PALETTE = [
  '#0d9488', '#2563eb', '#d97706', '#7c3aed', '#db2777', '#059669',
  '#dc2626', '#0891b2', '#65a30d', '#9333ea', '#ea580c', '#475569',
];

// Reihenfolge = Startreihenfolge der Schnellerfassung: Alltagsausgaben zuerst, typische Fixkosten danach.
const DEFAULT_CATEGORIES: [string, Kind, string][] = [
  ['Lebensmittel', 'expense', 'shopping-cart'],
  ['Restaurant & Café', 'expense', 'coffee'],
  ['Mobilität', 'expense', 'car'],
  ['Freizeit', 'expense', 'ticket'],
  ['Kleidung', 'expense', 'shirt'],
  ['Gesundheit', 'expense', 'heart-pulse'],
  ['Geschenke', 'expense', 'gift'],
  ['Sonstiges', 'expense', 'circle-ellipsis'],
  ['Wohnen', 'expense', 'home'],
  ['Versicherungen', 'expense', 'shield'],
  ['Abos & Medien', 'expense', 'tv'],
  ['Bildung', 'expense', 'graduation-cap'],
  ['Sparen & Anlage', 'expense', 'piggy-bank'],
  ['Gehalt', 'income', 'briefcase'],
  ['Nebeneinkünfte', 'income', 'hand-coins'],
  ['Erstattungen', 'income', 'undo-2'],
  ['Zinsen & Dividenden', 'income', 'trending-up'],
  ['Sonstige Einnahmen', 'income', 'circle-plus'],
];

let seeding: Promise<void> | null = null;

/** Legt beim ersten Start Kategorien, ein Girokonto und Einstellungen an. Idempotent. */
export function ensureSeeded(): Promise<void> {
  seeding ??= doSeed().finally(() => {
    seeding = null;
  });
  return seeding;
}

async function doSeed() {
  await db.transaction('rw', db.categories, db.accounts, db.settings, async () => {
    if ((await db.categories.count()) === 0) {
      for (const [i, [name, kind, icon]] of DEFAULT_CATEGORIES.entries()) {
        await repo.categories.add({ name, kind, icon, color: PALETTE[i % PALETTE.length], parentId: null, sortOrder: i });
      }
    }
    if ((await db.accounts.count()) === 0) {
      const a = await repo.accounts.add({
        name: 'Girokonto', type: 'checking', openingBalance: 0, openingDate: todayISO(), archived: false,
      });
      await updateSettings({ defaultAccountId: a.id });
    } else if (!(await db.settings.get('settings'))) {
      await updateSettings({});
    }
  });
}
