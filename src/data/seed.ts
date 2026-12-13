import { db } from './db';
import { repo, updateSettings, getSettings } from './repo';
import { addDays, addMonthsClamped, addMonthsKey, monthKey, todayISO } from '../logic/dates';
import { materializeRecurring } from '../logic/booking';
import type { Kind, NewRecord, Recurring } from '../types';

export const PALETTE = [
  '#0d9488', '#2563eb', '#d97706', '#7c3aed', '#db2777', '#059669',
  '#dc2626', '#0891b2', '#65a30d', '#9333ea', '#ea580c', '#475569',
  '#ca8a04', '#4f46e5', '#be185d', '#15803d', '#0369a1', '#a16207',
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

/** Fiktive Beispieldaten über drei Monate zum Ausprobieren. Nur sinnvoll, solange keine Buchungen existieren. */
export async function loadSampleData(): Promise<void> {
  await ensureSeeded();
  if ((await repo.transactions.list()).length > 0) return;
  const today = todayISO();
  const firstMonth = addMonthsKey(monthKey(today), -2);
  const start = `${firstMonth}-01`;
  const cats = await repo.categories.list();
  const cat = (name: string) => cats.find((c) => c.name === name)?.id ?? null;
  const settings = await getSettings();
  const giroId = settings.defaultAccountId ?? (await repo.accounts.list())[0].id;
  await repo.accounts.update(giroId, { openingBalance: 185000, openingDate: start });
  const tg = await repo.accounts.add({ name: 'Tagesgeld', type: 'savings', openingBalance: 450000, openingDate: start, archived: false });

  const fixed = (p: Partial<NewRecord<Recurring>> & Pick<Recurring, 'name' | 'amount' | 'startDate'>): NewRecord<Recurring> => ({
    kind: 'expense', type: 'other', accountId: giroId, categoryId: null, interval: 'monthly', endDate: null,
    parts: [], contract: null, autoBook: true, skippedDates: [], ...p,
  });
  const recurrings: NewRecord<Recurring>[] = [
    fixed({ name: 'Gehalt', kind: 'income', type: 'salary', amount: 320000, startDate: start, categoryId: cat('Gehalt') }),
    fixed({
      name: 'Wohnung', type: 'rent', amount: 0, startDate: addDays(start, 2), categoryId: cat('Wohnen'),
      parts: [
        { name: 'Kaltmiete', amount: 78000, categoryId: null },
        { name: 'Nebenkosten', amount: 16000, categoryId: null },
        { name: 'Strom', amount: 6500, categoryId: null },
        { name: 'Internet', amount: 3999, categoryId: cat('Abos & Medien') },
      ],
      contract: { provider: 'Vermieter', contractNumber: '', minTermEnd: null, notice: { value: 3, unit: 'months' }, renewalMonths: null, insuranceType: null, note: 'Kaution 2.340 €' },
    }),
    fixed({ name: 'Streaming', type: 'subscription', amount: 1399, startDate: addDays(start, 4), categoryId: cat('Abos & Medien') }),
    fixed({ name: 'Musik-Abo', type: 'subscription', amount: 1099, startDate: addDays(start, 14), categoryId: cat('Abos & Medien') }),
    fixed({
      name: 'Fitnessstudio', type: 'contract', amount: 2990, startDate: addDays(start, 9), categoryId: cat('Freizeit'),
      contract: { provider: 'Studio', contractNumber: 'F-1029', minTermEnd: addDays(addMonthsClamped(today, 1), 10), notice: { value: 1, unit: 'months' }, renewalMonths: 12, insuranceType: null, note: '' },
    }),
    fixed({
      name: 'Privathaftpflicht', type: 'insurance', interval: 'yearly', amount: 6500, startDate: addDays(start, 19), categoryId: cat('Versicherungen'),
      contract: { provider: 'Versicherer A', contractNumber: 'PH-55', minTermEnd: addMonthsClamped(start, 12), notice: { value: 3, unit: 'months' }, renewalMonths: 12, insuranceType: 'liability', note: '' },
    }),
    fixed({
      name: 'Hausrat', type: 'insurance', amount: 850, startDate: addDays(start, 19), categoryId: cat('Versicherungen'),
      contract: { provider: 'Versicherer B', contractNumber: 'HR-12', minTermEnd: addMonthsClamped(start, 10), notice: { value: 1, unit: 'months' }, renewalMonths: 12, insuranceType: 'household', note: '' },
    }),
    fixed({ name: 'ETF-Sparplan', type: 'other', amount: 20000, startDate: addDays(start, 1), categoryId: cat('Sparen & Anlage') }),
  ];
  for (const r of recurrings) await repo.recurrings.add(r);

  // Deterministische „Zufallswerte“, damit Beispieldaten reproduzierbar sind.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pattern: [string, string, number, number, number][] = [
    // Kategorie, Notiz, min €, max €, Anzahl pro Monat
    ['Lebensmittel', 'Supermarkt', 15, 85, 8],
    ['Restaurant & Café', 'Café', 3, 6, 5],
    ['Restaurant & Café', 'Essen gehen', 18, 45, 2],
    ['Mobilität', 'Tanken', 45, 70, 2],
    ['Freizeit', 'Kino', 12, 25, 1],
    ['Kleidung', '', 25, 90, 1],
    ['Gesundheit', 'Apotheke', 6, 25, 1],
  ];
  for (let m = 0; m < 3; m++) {
    const k = addMonthsKey(firstMonth, m);
    for (const [name, note, min, max, count] of pattern) {
      for (let i = 0; i < count; i++) {
        const day = 1 + Math.floor(rnd() * 28);
        const date = `${k}-${String(day).padStart(2, '0')}`;
        if (date > today && m === 2) continue;
        const amount = Math.round((min + rnd() * (max - min)) * 100);
        await repo.transactions.add({
          date: m === 2 && date > today ? today : date, amount, kind: 'expense', accountId: giroId, toAccountId: null,
          categoryId: cat(name), note, recurringId: null, occurrenceDate: null, partIndex: null,
        });
      }
    }
  }
  await repo.transactions.add({
    date: addDays(start, 20), amount: 30000, kind: 'transfer', accountId: giroId, toAccountId: tg.id, categoryId: null,
    note: 'Notgroschen', recurringId: null, occurrenceDate: null, partIndex: null,
  });
  for (const [name, amount] of [['Lebensmittel', 40000], ['Restaurant & Café', 12000], ['Freizeit', 15000], ['Kleidung', 8000]] as const) {
    const id = cat(name);
    if (id) await repo.budgets.add({ categoryId: id, amount, validFrom: firstMonth });
  }
  await repo.investments.add({
    name: 'ETF Welt', type: 'etf', currentValue: 820000, valueDate: today, monthlyContribution: 20000,
    returns: { pessimistic: 0.02, expected: 0.05, optimistic: 0.07 }, goalAmount: 2500000, goalDate: null,
    history: [{ date: start, value: 760000 }, { date: today, value: 820000 }],
  });
  await materializeRecurring(today);
  await updateSettings({ onboardingDone: true });
}

export const CONFIRM_WORD = 'LÖSCHEN';

/** Löscht alle Daten (nach Eingabe des Bestätigungsworts) und legt die Grunddaten neu an. */
export async function clearAllData(confirmText: string): Promise<boolean> {
  if (confirmText.trim() !== CONFIRM_WORD) return false;
  await db.transaction('rw', [db.accounts, db.categories, db.transactions, db.recurrings, db.budgets, db.investments, db.settings, db.documents, db.documentFiles], async () => {
    await Promise.all([db.accounts, db.categories, db.transactions, db.recurrings, db.budgets, db.investments, db.settings, db.documents, db.documentFiles].map((t) => t.clear()));
  });
  await ensureSeeded();
  return true;
}
