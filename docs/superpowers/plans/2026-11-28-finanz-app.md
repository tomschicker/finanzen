# Persönliche Finanz-App – Implementierungsplan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eine lokal speichernde, installierbare Finanz-Web-App (PWA) für eine Person – Schnellerfassung, Fixkosten/Verträge mit Aufschlüsselung, Budget, Auswertung, Cashflow, Prognose, Anlageplanung – gehostet auf GitHub Pages, optimiert fürs iPhone.

**Architecture:** React-SPA ohne Server. Daten in IndexedDB über Dexie, Zugriff ausschließlich über eine Repository-Schicht (`src/data/repo.ts`), damit später Sync nachrüstbar ist. Sämtliche Rechenlogik liegt als reine Funktionen in `src/logic/` und wird mit Vitest getestet; UI-Komponenten lesen Daten per `useLiveQuery` und rufen nur Repository- und Logikfunktionen auf.

**Tech Stack:** Vite 5, React 18.3, TypeScript 5, Tailwind CSS 3.4, Dexie 4 + dexie-react-hooks, react-router-dom 6 (`HashRouter`), Recharts 2, date-fns 3 (`de`), lucide-react, vite-plugin-pwa 0.20; Tests: Vitest 2, jsdom, @testing-library/react + user-event, fake-indexeddb.

**Spec:** `docs/superpowers/specs/2026-11-28-finanz-app-design.md`

## Global Constraints

- UI-Sprache Deutsch; Zahlen/Daten im Format `de-DE` (`1.234,56 €`, `TT.MM.JJJJ`).
- Nur Euro. Geldbeträge **immer ganze Cent (`number`, Integer)**, niemals Kommazahlen speichern oder addieren.
- Datumsangaben als lokale Strings `YYYY-MM-DD` (`ISODate`), Monate als `YYYY-MM` (`MonthKey`). Nie `toISOString()` für Kalenderdaten verwenden (UTC-Versatz).
- Jeder gespeicherte Datensatz hat `id` (via `crypto.randomUUID()`), `createdAt`, `updatedAt` (ms), `deletedAt: number | null` (Soft-Delete). Listen filtern `deletedAt === null`.
- Komponenten importieren nie `db` direkt – nur `src/data/repo.ts` und `src/logic/*`.
- Abgeleitete Werte (Summen, Prognosen, Salden) werden nie gespeichert.
- Keine Netzwerkaufrufe mit Daten, keine Analytics, keine externen Fonts/CDNs zur Laufzeit. Voll offline-fähig.
- Repository öffentlich (GitHub Pages kostenlos) → **keine echten Finanzdaten, keine Backups im Repo**.
- Repo-Name `finanzen` → Vite `base: '/finanzen/'`, Manifest `scope`/`start_url` `'/finanzen/'`. Routing per `HashRouter` (kein 404 auf Pages).
- Touch-Ziele ≥ 44 px, Safe-Area-Insets (`env(safe-area-inset-*)`), Betragsfelder `inputmode="decimal"`.
- Backup-Erinnerung nach **14 Tagen**, Kündigungshinweis **30 Tage** vorher, Prognose-Durchschnitt Standard **3 Monate** (einstellbar 1–12), Prognose-Horizont **12 Monate bis 5 Jahre**.
- Commits mit Abschluss-Zeile `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Deutsche Betragseingabe** – `3,50`, `3.50`, `1.234,56`, `12`, `0,5`, `,99` müssen korrekt geparst werden; leer, `0`, Buchstaben, negative Zahlen werden abgelehnt (kein Speichern von `NaN`). → Tests in Task 2.
2. **Monatsende-Termine** – Ein monatlicher Posten mit Start am 31. muss im Februar am 28./29. und im März wieder am 31. fällig sein; kein Monat darf ausfallen. → Tests in Task 4.
3. **App wochenlang nicht geöffnet / doppelt gestartet** – Beim Öffnen werden alle verpassten Fixkosten genau einmal nachgebucht, auch wenn die Nachbuchung zweimal gleichzeitig läuft (React StrictMode führt Effekte doppelt aus). → Test in Task 5.
4. **Zeitzone/Mitternacht** – Eine um 00:30 Uhr erfasste Ausgabe gehört zum heutigen lokalen Datum, nicht zum Vortag. → Test in Task 2.
5. **Kaputtes oder fremdes Backup importieren** – Eine ungültige oder neuere Schema-Version wird mit verständlicher Meldung abgelehnt; der bestehende Datenbestand bleibt unverändert. → Test in Task 10.

---

## Dateistruktur

```
index.html
vite.config.ts                 # base, PWA-Plugin, Vitest-Konfig
tailwind.config.ts, postcss.config.js
.github/workflows/deploy.yml
public/icons/                  # PWA-/Apple-Touch-Icons (192, 512, 180)
src/
  main.tsx, App.tsx, index.css
  types.ts                     # alle Datentypen
  data/db.ts                   # Dexie-Schema
  data/repo.ts                 # Repository-Schicht (einziger DB-Zugang)
  data/seed.ts                 # Standardkategorien, Settings, Beispieldaten
  logic/money.ts               # parseAmount, formatEUR
  logic/dates.ts               # todayISO, addMonthsClamped, monthKey …
  logic/recurrence.ts          # occurrencesBetween, monthlyEquivalent …
  logic/booking.ts             # planBookings (rein) + materializeRecurring (DB)
  logic/contract.ts            # nextCancellationDeadline
  logic/stats.ts               # Salden, Monatsübersicht, Budget, Cashflow
  logic/forecast.ts            # availableUntilMonthEnd, forecast
  logic/invest.ts              # projectInvestment
  logic/backup.ts              # Export/Import/CSV
  ui/                          # wiederverwendbare Bausteine (Sheet, AmountInput, CategoryIcon, Card, ProgressBar, EmptyState)
  features/shell/              # Layout, Navigation, FAB, InstallHint, BackupReminder
  features/quickadd/           # QuickAdd
  features/transactions/       # Liste, Formular, Filter
  features/recurring/          # Liste, Formular inkl. Teilposten, Detail
  features/budget/
  features/dashboard/
  features/analysis/
  features/planning/           # Prognose, Was-wäre-wenn, Anlagen
  features/settings/           # Konten, Kategorien, Backup, Onboarding
tests/                         # spiegelt src/ (z. B. tests/logic/money.test.ts)
tests/setup.ts                 # fake-indexeddb/auto, jest-dom, DB-Reset vor jedem Test
```

---

### Task 1: Projektgerüst, PWA-Grundlage, Testumgebung

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tailwind.config.ts`, `postcss.config.js`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css`, `tests/setup.ts`, `tests/app.test.tsx`, `.gitignore`, `public/icons/*`

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test` (= `vitest run`), `npm run typecheck` (= `tsc --noEmit`). `App` als Default-Export von `src/App.tsx`.

- [ ] **Step 1:** `git init`, Vite-React-TS-Projekt anlegen, Abhängigkeiten aus dem Tech Stack installieren (exakte Major-Versionen wie oben).
- [ ] **Step 2:** `vite.config.ts`: `base: '/finanzen/'`; `VitePWA({ registerType: 'autoUpdate', manifest: { name: 'Finanzen', short_name: 'Finanzen', lang: 'de', start_url: '/finanzen/', scope: '/finanzen/', display: 'standalone', theme_color, background_color, icons: [192, 512 (maskable)] } })`; `test: { environment: 'jsdom', setupFiles: 'tests/setup.ts' }`. `index.html`: `lang="de"`, `viewport-fit=cover`, `apple-touch-icon` (180 px), `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`.
- [ ] **Step 3: Failing test** `tests/app.test.tsx`:
```tsx
test('App rendert ohne Fehler', () => {
  render(<App />);
  expect(document.body).toBeInTheDocument();
});
```
- [ ] **Step 4:** `npm test` → PASS; `npm run build` → erzeugt `dist/` mit `manifest.webmanifest` und `sw.js`.
- [ ] **Step 5: Commit** `chore: Projektgerüst mit Vite, Tailwind, PWA und Vitest`

---

### Task 2: Geld- und Datumshilfen

**Files:**
- Create: `src/logic/money.ts`, `src/logic/dates.ts`
- Test: `tests/logic/money.test.ts`, `tests/logic/dates.test.ts`

**Interfaces:**
- Produces:
  - `type Cents = number; type ISODate = string; type MonthKey = string;` (in `src/types.ts`, in Task 3 erweitert)
  - `parseAmount(input: string): Cents | null` – nur positive Beträge > 0, sonst `null`
  - `formatEUR(c: Cents, opts?: { signed?: boolean }): string` – `Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })`
  - `todayISO(now?: Date): ISODate` – lokales Datum
  - `addDays(d: ISODate, n: number): ISODate`
  - `addMonthsClamped(d: ISODate, n: number, anchorDay?: number): ISODate` – Tag = `min(anchorDay ?? Tag(d), Tage im Zielmonat)`
  - `monthKey(d: ISODate): MonthKey`, `addMonthsKey(k: MonthKey, n: number): MonthKey`
  - `monthRange(k: MonthKey): { from: ISODate; to: ISODate }`
  - `formatDateDE(d: ISODate): string` → `TT.MM.JJJJ`; `formatMonthDE(k): string` → `November 2026`

- [ ] **Step 1: Failing tests**
```ts
test.each([
  ['3,50', 350], ['3.50', 350], ['1.234,56', 123456], ['12', 1200],
  ['0,5', 50], [',99', 99], [' 7,00 ', 700], ['1234.5', 123450], ['1.234', 123400],
])('parseAmount(%s) = %i', (i, e) => expect(parseAmount(i)).toBe(e));
test.each(['', '0', '0,00', 'abc', '-5', '3,5,0'])('parseAmount(%s) = null', i =>
  expect(parseAmount(i)).toBeNull());
test('formatEUR', () => {
  expect(formatEUR(123456)).toBe('1.234,56 €');
  expect(formatEUR(-350, { signed: true })).toBe('-3,50 €');
  expect(formatEUR(350, { signed: true })).toBe('+3,50 €');
});
test('todayISO nutzt lokales Datum um 00:30', () => {
  expect(todayISO(new Date(2026, 10, 28, 0, 30))).toBe('2026-11-28');
});
test('addMonthsClamped', () => {
  expect(addMonthsClamped('2026-01-31', 1)).toBe('2026-02-28');
  expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29');
  expect(addMonthsClamped('2026-02-28', 1, 31)).toBe('2026-03-31');
  expect(addMonthsClamped('2026-12-31', -3)).toBe('2026-09-30');
});
test('monthRange', () => expect(monthRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' }));
```
Hinweis: `Intl` liefert ein schmales Leerzeichen (U+00A0) vor `€` – im Test mit `.replace(/ /g, ' ')` normalisieren.
- [ ] **Step 2:** Tests laufen → FAIL.
- [ ] **Step 3:** Implementieren. `parseAmount`-Regel: Trimmen; nur Ziffern, `.` und `,` erlaubt. Das **letzte** `.`/`,` ist Dezimaltrenner, wenn danach 1–2 Ziffern folgen – kommt dieses Zeichen dann mehr als einmal vor → `null`; alle anderen Trenner sind Tausenderpunkte und werden entfernt. Folgen auf das letzte Trennzeichen 3 Ziffern, sind alle Trenner Tausenderpunkte (`'1.234'` → 123400). Euro- und Centteil per Integer-Arithmetik zu Cent (nicht `Math.round(parseFloat*100)`); Ergebnis ≤ 0 → `null`.
- [ ] **Step 4:** Tests → PASS.
- [ ] **Step 5: Commit** `feat: Geld- und Datumshilfen`

---

### Task 3: Datenmodell, Dexie-Schema, Repository, Seed

**Files:**
- Create: `src/types.ts`, `src/data/db.ts`, `src/data/repo.ts`, `src/data/seed.ts`
- Test: `tests/data/repo.test.ts`

**Interfaces:**
- Produces – Typen (`src/types.ts`):
```ts
export interface Base { id: string; createdAt: number; updatedAt: number; deletedAt: number | null }
export type Kind = 'income' | 'expense';
export interface Account extends Base { name: string; type: 'checking'|'cash'|'savings'|'credit'|'other'; openingBalance: Cents; openingDate: ISODate; archived: boolean }
export interface Category extends Base { name: string; kind: Kind; icon: string; color: string; parentId: string | null; sortOrder: number }
export interface Transaction extends Base {
  date: ISODate; amount: Cents /* immer > 0 */; kind: Kind | 'transfer';
  accountId: string; toAccountId: string | null; categoryId: string | null; note: string;
  recurringId: string | null; occurrenceDate: ISODate | null; partIndex: number | null;
  occurrenceKey?: string /* `${recurringId}|${occurrenceDate}|${partIndex ?? 0}`, nur bei Fixbuchungen gesetzt */;
}
export type Interval = 'weekly'|'monthly'|'bimonthly'|'quarterly'|'semiannual'|'yearly';
export type RecurringType = 'contract'|'subscription'|'insurance'|'loan'|'salary'|'rent'|'other';
export type InsuranceType = 'liability'|'household'|'car'|'disability'|'health'|'life'|'legal'|'other';
export interface RecurringPart { name: string; amount: Cents; categoryId: string | null }
export interface ContractDetails {
  provider: string; contractNumber: string; minTermEnd: ISODate | null;
  notice: { value: number; unit: 'days'|'weeks'|'months' } | null;
  renewalMonths: number | null; insuranceType: InsuranceType | null; note: string;
}
export interface Recurring extends Base {
  name: string; kind: Kind; type: RecurringType; accountId: string; categoryId: string | null;
  interval: Interval; startDate: ISODate /* Anker für Fälligkeitstag */; endDate: ISODate | null;
  amount: Cents /* gilt nur wenn parts leer */; parts: RecurringPart[];
  contract: ContractDetails | null; autoBook: boolean; skippedDates: ISODate[];
}
export interface Budget extends Base { categoryId: string; amount: Cents; validFrom: MonthKey }
export interface Investment extends Base {
  name: string; type: 'etf'|'savings'|'fixed'|'stocks'|'building'|'pension'|'other';
  currentValue: Cents; valueDate: ISODate; monthlyContribution: Cents;
  returns: { pessimistic: number; expected: number; optimistic: number } /* p. a. als Dezimal, z. B. 0.05 */;
  goalAmount: Cents | null; goalDate: ISODate | null; history: { date: ISODate; value: Cents }[];
}
export interface Settings { id: 'settings'; defaultAccountId: string | null; forecastAvgMonths: number; lastBackupAt: number | null; theme: 'system'|'light'|'dark'; onboardingDone: boolean; persistGranted: boolean | null }
```
- Produces – DB (`src/data/db.ts`): `export const db` (Dexie `'finanzen'`, Version 1) mit Tabellen
  `accounts: 'id'`, `categories: 'id, kind, parentId'`, `transactions: 'id, date, accountId, categoryId, recurringId, &occurrenceKey'`, `recurrings: 'id'`, `budgets: 'id, categoryId'`, `investments: 'id'`, `settings: 'id'`.
- Produces – Repository (`src/data/repo.ts`):
  - `type TableName = 'accounts'|'categories'|'transactions'|'recurrings'|'budgets'|'investments'`
  - `repo.<table>.list(): Promise<T[]>` (ohne gelöschte), `get(id)`, `add(data: Omit<T, keyof Base>): Promise<T>`, `update(id, patch: Partial<T>): Promise<void>` (setzt `updatedAt`), `remove(id): Promise<void>` (Soft-Delete)
  - `repo.transactions.between(from: ISODate, to: ISODate): Promise<Transaction[]>`
  - `getSettings(): Promise<Settings>`, `updateSettings(patch: Partial<Settings>): Promise<void>`
  - `useList<T>(table: TableName): T[] | undefined` und `useSettings(): Settings | undefined` (Wrapper um `useLiveQuery`)
- Produces – Seed (`src/data/seed.ts`): `ensureSeeded(): Promise<void>` – legt beim allerersten Start Standardkategorien (Liste laut Spec 6.3, Icons = lucide-Namen, Farben aus einer festen Palette), ein Konto „Girokonto“ (Anfangsstand 0, Datum heute) und Settings (`forecastAvgMonths: 3`, `theme: 'system'`) an; idempotent.

- [ ] **Step 1: Failing tests** (`tests/setup.ts` importiert `fake-indexeddb/auto` und löscht vor jedem Test die DB):
```ts
test('add setzt Base-Felder', async () => {
  const a = await repo.accounts.add({ name: 'Giro', type: 'checking', openingBalance: 0, openingDate: '2026-11-01', archived: false });
  expect(a.id).toMatch(/[0-9a-f-]{36}/); expect(a.deletedAt).toBeNull();
});
test('remove ist Soft-Delete', async () => {
  const a = await repo.accounts.add({ /* … */ });
  await repo.accounts.remove(a.id);
  expect(await repo.accounts.list()).toHaveLength(0);
  expect((await db.accounts.get(a.id))?.deletedAt).not.toBeNull();
});
test('update setzt updatedAt neu', async () => { /* updatedAt nach update > vorher */ });
test('ensureSeeded ist idempotent', async () => {
  await ensureSeeded(); await ensureSeeded();
  const cats = await repo.categories.list();
  expect(cats.filter(c => c.name === 'Lebensmittel')).toHaveLength(1);
  expect((await repo.accounts.list())).toHaveLength(1);
});
test('occurrenceKey ist eindeutig', async () => {
  const t = { /* Fixbuchung mit occurrenceKey 'r1|2026-11-01|0' */ };
  await repo.transactions.add(t);
  await expect(repo.transactions.add(t)).rejects.toThrow();
});
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Datenmodell, Dexie-Schema und Repository`

---

### Task 4: Wiederholungslogik

**Files:**
- Create: `src/logic/recurrence.ts`
- Test: `tests/logic/recurrence.test.ts`

**Interfaces:**
- Consumes: `addMonthsClamped`, `addDays` (Task 2), `Recurring` (Task 3)
- Produces:
  - `INTERVAL_MONTHS: Record<Exclude<Interval,'weekly'>, number>` = `{ monthly: 1, bimonthly: 2, quarterly: 3, semiannual: 6, yearly: 12 }`
  - `occurrencesBetween(r: Pick<Recurring,'interval'|'startDate'|'endDate'>, from: ISODate, to: ISODate): ISODate[]` – inklusive Grenzen, ab `startDate`, bis `endDate`; Termin n = `addMonthsClamped(startDate, n*k)` (immer vom Anker aus, nie verkettet); wöchentlich = `startDate + 7n`
  - `recurringTotal(r: Pick<Recurring,'amount'|'parts'>): Cents` – Summe der Teilposten, sonst `amount`
  - `monthlyEquivalent(r): Cents` – wöchentlich `round(total*52/12)`, sonst `round(total / months)`
  - `yearlyEquivalent(r): Cents` – wöchentlich `total*52`, sonst `total * 12 / months`

- [ ] **Step 1: Failing tests**
```ts
test('Monatsende bleibt erhalten', () => {
  expect(occurrencesBetween({ interval: 'monthly', startDate: '2026-01-31', endDate: null }, '2026-01-01', '2026-04-30'))
    .toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
});
test('vierteljährlich mit Enddatum', () => {
  expect(occurrencesBetween({ interval: 'quarterly', startDate: '2026-01-15', endDate: '2026-08-01' }, '2026-01-01', '2026-12-31'))
    .toEqual(['2026-01-15', '2026-04-15', '2026-07-15']);
});
test('wöchentlich', () => {
  expect(occurrencesBetween({ interval: 'weekly', startDate: '2026-11-02', endDate: null }, '2026-11-01', '2026-11-20'))
    .toEqual(['2026-11-02', '2026-11-09', '2026-11-16']);
});
test('vor Start keine Termine', () =>
  expect(occurrencesBetween({ interval: 'monthly', startDate: '2026-12-01', endDate: null }, '2026-11-01', '2026-11-30')).toEqual([]));
test('Teilposten summieren', () =>
  expect(recurringTotal({ amount: 0, parts: [{ name: 'Kalt', amount: 80000, categoryId: null }, { name: 'NK', amount: 15000, categoryId: null }] })).toBe(95000));
test('Umrechnung', () => {
  expect(monthlyEquivalent({ interval: 'yearly', amount: 36000, parts: [] })).toBe(3000);
  expect(monthlyEquivalent({ interval: 'weekly', amount: 1000, parts: [] })).toBe(4333);
  expect(yearlyEquivalent({ interval: 'monthly', amount: 1399, parts: [] })).toBe(16788);
});
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Wiederholungslogik für Fixposten`

---

### Task 5: Automatische Fixbuchungen

**Files:**
- Create: `src/logic/booking.ts`
- Test: `tests/logic/booking.test.ts`

**Interfaces:**
- Consumes: `occurrencesBetween`, `recurringTotal` (Task 4); `repo`, `db` (Task 3)
- Produces:
  - `occurrenceKey(recurringId: string, date: ISODate, partIndex: number | null): string`
  - `planBookings(recurrings: Recurring[], existingKeys: Set<string>, today: ISODate): Omit<Transaction, keyof Base>[]` – rein; nur `autoBook && deletedAt === null`; Termine von `startDate` bis `min(today, endDate)`; ohne `skippedDates`; ohne vorhandene Keys. Teilposten **mit** eigener `categoryId` → je eine Buchung (`partIndex` = Index); alle übrigen Teilposten zusammen eine Buchung mit `r.categoryId` (`partIndex: null`). Notiz = Name des Postens (bzw. `Name – Teilposten`).
  - `materializeRecurring(today: ISODate): Promise<number>` – in **einer** Dexie-`rw`-Transaktion über `transactions` + `recurrings`: vorhandene Keys lesen, `planBookings`, `bulkAdd`; `ConstraintError` einzelner Einträge ignorieren (Dexie `BulkError` → Anzahl erfolgreicher zurückgeben). Wird in `App` beim Start und bei `visibilitychange → visible` aufgerufen (Task 11).
  - `skipOccurrence(recurringId: string, date: ISODate): Promise<void>` – Datum in `skippedDates` aufnehmen und ggf. vorhandene Buchung(en) dieses Termins soft-löschen.

- [ ] **Step 1: Failing tests**
```ts
const miete = { id: 'r1', interval: 'monthly', startDate: '2026-09-01', endDate: null, amount: 95000, parts: [], autoBook: true, skippedDates: [], deletedAt: null, categoryId: 'wohnen', kind: 'expense', accountId: 'a1', name: 'Miete' /* … */ };
test('holt verpasste Termine nach', () =>
  expect(planBookings([miete], new Set(), '2026-11-28').map(b => b.date)).toEqual(['2026-09-01', '2026-10-01', '2026-11-01']));
test('überspringt vorhandene und ausgelassene', () => {
  const r = { ...miete, skippedDates: ['2026-10-01'] };
  expect(planBookings([r], new Set(['r1|2026-09-01|0']), '2026-11-28').map(b => b.date)).toEqual(['2026-11-01']);
});
test('Teilposten mit eigener Kategorie werden getrennt gebucht', () => {
  const r = { ...miete, startDate: '2026-11-01', parts: [
    { name: 'Kalt', amount: 80000, categoryId: null },
    { name: 'Strom', amount: 6000, categoryId: 'energie' },
    { name: 'NK', amount: 15000, categoryId: null } ] };
  const b = planBookings([r], new Set(), '2026-11-28');
  expect(b.map(x => [x.amount, x.categoryId, x.partIndex])).toEqual([[95000, 'wohnen', null], [6000, 'energie', 1]]);
});
test('autoBook=false bucht nichts', () => expect(planBookings([{ ...miete, autoBook: false }], new Set(), '2026-11-28')).toEqual([]));
test('parallele Nachbuchung erzeugt keine Duplikate', async () => {
  await repo.recurrings.add(miete /* ohne Base */);
  await Promise.all([materializeRecurring('2026-11-28'), materializeRecurring('2026-11-28')]);
  expect(await repo.transactions.list()).toHaveLength(3);
});
test('Betragsänderung wirkt nur auf neue Termine', async () => {
  const r = await repo.recurrings.add(miete);
  await materializeRecurring('2026-11-28');
  await repo.recurrings.update(r.id, { amount: 99000 });
  await materializeRecurring('2026-12-05');
  const amounts = (await repo.transactions.list()).sort((a, b) => a.date.localeCompare(b.date)).map(t => t.amount);
  expect(amounts).toEqual([95000, 95000, 95000, 99000]);
});
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: automatische Buchung fälliger Fixposten`

---

### Task 6: Kündigungstermine

**Files:**
- Create: `src/logic/contract.ts`
- Test: `tests/logic/contract.test.ts`

**Interfaces:**
- Consumes: `addMonthsClamped`, `addDays` (Task 2)
- Produces:
  - `nextCancellationDeadline(c: ContractDetails, today: ISODate): { termEnd: ISODate; deadline: ISODate } | null` – `null`, wenn `minTermEnd` oder `notice` fehlt, oder wenn die Frist verstrichen ist und `renewalMonths` null ist. Sonst `termEnd` ab `minTermEnd` so lange um `renewalMonths` verlängern, bis `deadline = termEnd − notice ≥ today`. Monate über `addMonthsClamped(termEnd, -n)`.
  - `isCancellationSoon(deadline: ISODate, today: ISODate, days = 30): boolean`

- [ ] **Step 1: Failing tests**
```ts
const c = { provider: 'X', contractNumber: '', minTermEnd: '2026-12-31', notice: { value: 3, unit: 'months' }, renewalMonths: 12, insuranceType: null, note: '' };
test('verlängert, wenn Frist verpasst', () =>
  expect(nextCancellationDeadline(c, '2026-11-28')).toEqual({ termEnd: '2027-12-31', deadline: '2027-09-30' }));
test('Frist noch offen', () =>
  expect(nextCancellationDeadline(c, '2026-09-01')).toEqual({ termEnd: '2026-12-31', deadline: '2026-09-30' }));
test('Tage-Frist', () =>
  expect(nextCancellationDeadline({ ...c, notice: { value: 14, unit: 'days' } }, '2026-11-28')).toEqual({ termEnd: '2026-12-31', deadline: '2026-12-17' }));
test('ohne Verlängerung und verpasst → null', () =>
  expect(nextCancellationDeadline({ ...c, renewalMonths: null }, '2026-11-28')).toBeNull());
test('isCancellationSoon', () => {
  expect(isCancellationSoon('2026-12-20', '2026-11-28')).toBe(true);
  expect(isCancellationSoon('2027-01-15', '2026-11-28')).toBe(false);
});
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Berechnung von Kündigungsfristen`

---

### Task 7: Salden, Monatsübersicht, Budget, Cashflow

**Files:**
- Create: `src/logic/stats.ts`
- Test: `tests/logic/stats.test.ts`

**Interfaces:**
- Consumes: Typen (Task 3), `monthRange`, `addMonthsKey`, `monthKey` (Task 2)
- Produces (alle rein, ignorieren `deletedAt !== null`):
  - `isFixed(t: Transaction): boolean` → `t.recurringId !== null`
  - `accountBalance(a: Account, txs: Transaction[], asOf: ISODate): Cents` – Anfangsstand + Einnahmen − Ausgaben ± Umbuchungen (ab `openingDate` bis inkl. `asOf`)
  - `totalBalance(accounts: Account[], txs: Transaction[], asOf: ISODate): Cents` – nur nicht archivierte
  - `monthSummary(txs, k: MonthKey): { income: Cents; fixedIncome: Cents; fixedExpense: Cents; variableExpense: Cents; net: Cents }` – Umbuchungen zählen nicht
  - `spendingByCategory(txs, categories: Category[], from: ISODate, to: ISODate, rollup: boolean): { categoryId: string | null; amount: Cents }[]` – absteigend; `rollup` fasst Unterkategorien in die Oberkategorie
  - `budgetForMonth(budgets: Budget[], categoryId: string, k: MonthKey): Cents | null` – Budget mit größtem `validFrom ≤ k`
  - `budgetStatus(budgets, txs, categories, k): { categoryId: string; budget: Cents; spent: Cents; ratio: number }[]` – `spent` = nur **variable** Ausgaben der Kategorie inkl. Unterkategorien
  - `cashflowByMonth(txs, fromK: MonthKey, toK: MonthKey): { month: MonthKey; income: Cents; fixed: Cents; variable: Cents; surplus: Cents }[]`
  - `avgVariableExpense(txs, today: ISODate, months: number): Cents` – Durchschnitt der letzten `months` **vollständigen** Monate vor dem aktuellen Monat; Monate vor der ersten Buchung überhaupt zählen nicht mit; ohne Daten 0

- [ ] **Step 1: Failing tests** (kleiner Fixture-Builder `tx({...})` im Test)
```ts
test('accountBalance mit Umbuchung', () => {
  // Giro Anfang 1000 €, Gehalt +3000 €, Kaffee −3,50 €, Umbuchung 500 € Giro→Tagesgeld
  expect(accountBalance(giro, txs, '2026-11-30')).toBe(100000 + 300000 - 350 - 50000);
  expect(accountBalance(tagesgeld, txs, '2026-11-30')).toBe(50000);
});
test('monthSummary trennt fix/variabel', () =>
  expect(monthSummary(txs, '2026-11')).toEqual({ income: 300000, fixedIncome: 300000, fixedExpense: 95000, variableExpense: 350, net: 300000 - 95000 - 350 }));
test('Budget ignoriert Fixbuchungen und zählt Unterkategorien', () => {
  const s = budgetStatus([budgetLebensmittel40000], txs, cats, '2026-11');
  expect(s[0]).toMatchObject({ budget: 40000, spent: 12000, ratio: 0.3 });
});
test('budgetForMonth nimmt jüngstes gültiges', () => {
  expect(budgetForMonth([{ validFrom: '2026-01', amount: 30000 }, { validFrom: '2026-10', amount: 40000 }] as Budget[], 'c', '2026-09')).toBe(30000);
});
test('avgVariableExpense zählt nur vollständige Monate mit Daten', () => {
  // erste Buchung im Oktober: Okt 600 €, Nov (laufend) ignoriert → 600 €
  expect(avgVariableExpense(txs2, '2026-11-28', 3)).toBe(60000);
});
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Salden, Monatsübersicht, Budget und Cashflow`

---

### Task 8: Prognose

**Files:**
- Create: `src/logic/forecast.ts`
- Test: `tests/logic/forecast.test.ts`

**Interfaces:**
- Consumes: Task 4 (`occurrencesBetween`, `recurringTotal`), Task 7 (`totalBalance`, `avgVariableExpense`, `budgetStatus`), Task 9 (`monthlyRate`)
- Produces:
  - `interface ForecastInput { accounts: Account[]; txs: Transaction[]; recurrings: Recurring[]; budgets: Budget[]; categories: Category[]; investments: Investment[]; today: ISODate; avgMonths: number }`
  - `availableUntilMonthEnd(i: ForecastInput): Cents` – `totalBalance(heute)` − ausstehende Fix-Ausgaben (Termine von morgen bis Monatsende, auch `autoBook=false`, ohne `skippedDates`) + ausstehende Fix-Einnahmen − `max(avgVariableExpense × restTage / TageImMonat, Summe(max(0, budget − spent)))`, wobei `restTage` = Tage nach heute bis Monatsende (28.11. → 2); gerundet auf Cent
  - `interface WhatIf { removedRecurringIds: string[]; incomeDeltaMonthly: Cents; contributionDeltaMonthly: Cents }`
  - `forecast(i: ForecastInput, months: number, w?: WhatIf): { month: MonthKey; balance: Cents; netWorth: Cents; hasEnoughData: boolean }[]` – Eintrag 0 = aktueller Monat mit `balance = availableUntilMonthEnd(i)` (entfernte Posten dabei weggelassen). Jeder Folgemonat: `balance += Fix-Einnahmen − Fix-Ausgaben` (echte Termine im Monat, Enddaten beachtet, `removedRecurringIds` weggelassen) `+ incomeDeltaMonthly − avgVariableExpense − contributionDeltaMonthly`. Sparraten der Anlagen sind bereits als Fixposten erfasst, sofern der Nutzer sie so angelegt hat – `forecast` zieht sie nicht zusätzlich ab. `netWorth = balance + Σ projectInvestment(inv, n, 'expected').value` + ein Extra-Topf aus `contributionDeltaMonthly` mit der nach Wert gewichteten Durchschnittsrendite der Anlagen (ohne Anlagen 0 %). `hasEnoughData` = mindestens ein vollständiger Monat mit Buchungen.

- [ ] **Step 1: Failing tests**
```ts
// Basis: Giro 2000 € heute (28.11.), Gehalt 3000 € am 1., Miete 950 € am 1., Netflix 13,99 € am 3., Ø variabel 600 €/Monat, keine Anlagen
test('verfügbar bis Monatsende', () => {
  // Netflix am 03.12. liegt nach Monatsende → nicht abgezogen; Restanteil variabel = 600 € × 2/30 = 40 €
  expect(availableUntilMonthEnd(base)).toBe(200000 - 4000);
});
test('12-Monats-Prognose wächst um Monatsüberschuss', () => {
  const f = forecast(base, 12);
  expect(f).toHaveLength(12);
  expect(f[1].balance - f[0].balance).toBe(300000 - 95000 - 1399 - 60000);
});
test('Was-wäre-wenn: Netflix kündigen', () => {
  const a = forecast(base, 12), b = forecast(base, 12, { removedRecurringIds: ['netflix'], incomeDeltaMonthly: 0, contributionDeltaMonthly: 0 });
  expect(b[11].balance - a[11].balance).toBe(11 * 1399);
});
test('Enddatum eines Kredits wird beachtet', () => { /* Kredit 200 €/Monat bis 2027-02-01 → ab März kein Abzug */ });
test('ohne Daten hasEnoughData = false', () => expect(forecast({ ...base, txs: [] }, 3)[0].hasEnoughData).toBe(false));
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Monatsend- und Zukunftsprognose mit Was-wäre-wenn`

> Reihenfolge: Task 9 vor Task 8 umsetzen (Task 8 nutzt `monthlyRate`/`projectInvestment`).

---

### Task 9: Anlage-Projektion (Zinseszins)

**Files:**
- Create: `src/logic/invest.ts`
- Test: `tests/logic/invest.test.ts`

**Interfaces:**
- Produces:
  - `type Scenario = 'pessimistic' | 'expected' | 'optimistic'`
  - `monthlyRate(annual: number): number` → `(1 + annual) ** (1/12) − 1`
  - `projectInvestment(inv: Pick<Investment,'currentValue'|'monthlyContribution'|'returns'>, months: number, s: Scenario, extraMonthly = 0): { month: number; value: Cents; contributed: Cents }[]` – Index 0 = Startwert; je Monat `value = (value + rate) × (1 + m)`, auf Cent gerundet erst bei der Ausgabe (intern Float)
  - `monthsToGoal(inv, s): number | null` – erster Monat mit `value ≥ goalAmount`, max. 600, sonst `null`

- [ ] **Step 1: Failing tests**
```ts
test('ohne Rendite = Summe der Raten', () =>
  expect(projectInvestment({ currentValue: 0, monthlyContribution: 10000, returns: { pessimistic: 0, expected: 0, optimistic: 0 } }, 12, 'expected')[12]).toEqual({ month: 12, value: 120000, contributed: 120000 }));
test('5 % p. a. auf 10.000 € nach 12 Monaten', () =>
  expect(projectInvestment({ currentValue: 1000000, monthlyContribution: 0, returns: { pessimistic: 0.02, expected: 0.05, optimistic: 0.07 } }, 12, 'expected')[12].value).toBeCloseTo(1050000, -1));
test('Szenarien geordnet', () => { /* pess < erw < opt nach 120 Monaten */ });
test('monthsToGoal', () => { /* 0 €, 100 €/Monat, 0 %, Ziel 1.200 € → 12 */ });
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Zinseszins-Projektion für Anlagen`

---

### Task 10: Backup – Export, Import, CSV

**Files:**
- Create: `src/logic/backup.ts`
- Test: `tests/logic/backup.test.ts`

**Interfaces:**
- Consumes: `db`, `repo`, `updateSettings` (Task 3)
- Produces:
  - `SCHEMA_VERSION = 1`
  - `interface BackupFile { app: 'finanzen'; schemaVersion: number; exportedAt: number; data: Record<TableName | 'settings', unknown[]> }` – enthält auch soft-gelöschte Datensätze
  - `exportAll(): Promise<BackupFile>` – setzt danach `lastBackupAt`
  - `class BackupError extends Error`
  - `parseBackup(text: string): BackupFile` – wirft `BackupError` mit deutscher Meldung: `'Die Datei ist kein gültiges Finanzen-Backup.'` (kein JSON / falsches `app` / fehlende Tabellen) bzw. `'Dieses Backup stammt aus einer neueren App-Version.'` (`schemaVersion > SCHEMA_VERSION`)
  - `importBackup(f: BackupFile, mode: 'replace' | 'merge'): Promise<{ added: number; updated: number }>` – eine `rw`-Transaktion über alle Tabellen; `merge`: pro `id` gewinnt höheres `updatedAt`
  - `transactionsToCSV(txs, accounts, categories): string` – BOM `﻿`, Trenner `;`, Kopf `Datum;Art;Betrag;Konto;Kategorie;Notiz`, Datum `TT.MM.JJJJ`, Betrag `-3,50` (Ausgaben negativ), Felder mit `;`/`"`/Zeilenumbruch in Anführungszeichen
  - `shareOrDownload(content: string, filename: string, mime: string): Promise<void>` – `navigator.canShare({ files })` → `navigator.share`, sonst `<a download>`; Dateiname `finanzen-backup-YYYY-MM-DD.json`

- [ ] **Step 1: Failing tests**
```ts
test('Export → Import replace stellt alles wieder her', async () => { /* seed + 2 Buchungen, export, DB leeren, import, Anzahl gleich */ });
test('merge: neueres updatedAt gewinnt', async () => { /* lokaler Datensatz neuer → bleibt; Backup neuer → überschreibt */ });
test('ungültige Datei wird abgelehnt, Daten bleiben', async () => {
  await ensureSeeded(); const before = (await repo.categories.list()).length;
  expect(() => parseBackup('{"foo":1}')).toThrow('kein gültiges Finanzen-Backup');
  expect(() => parseBackup('nicht json')).toThrow(BackupError);
  expect(() => parseBackup(JSON.stringify({ app: 'finanzen', schemaVersion: 99, exportedAt: 0, data: {} }))).toThrow('neueren App-Version');
  expect((await repo.categories.list()).length).toBe(before);
});
test('CSV', () => {
  const csv = transactionsToCSV([kaffee], [giro], [cafe]);
  expect(csv.startsWith('﻿Datum;Art;Betrag;Konto;Kategorie;Notiz')).toBe(true);
  expect(csv).toContain('28.11.2026;Ausgabe;-3,50;Girokonto;Restaurant & Café;"Latte; to go"');
});
test('exportAll setzt lastBackupAt', async () => { /* … */ });
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Backup-Export/-Import und CSV-Export`

---

### Task 11: App-Shell – Navigation, Theme, iPhone-Hinweise, Start-Logik

**Files:**
- Create: `src/features/shell/Layout.tsx`, `NavBar.tsx` (unten, < 768 px), `SideBar.tsx` (≥ 768 px), `Fab.tsx`, `InstallHint.tsx`, `BackupReminder.tsx`, `src/features/shell/startup.ts`, `src/ui/*` (Sheet, Card, AmountInput, CategoryIcon, ProgressBar, EmptyState)
- Modify: `src/App.tsx`
- Test: `tests/features/shell.test.tsx`

**Interfaces:**
- Consumes: `ensureSeeded`, `useSettings`, `updateSettings` (Task 3), `materializeRecurring` (Task 5), `todayISO` (Task 2)
- Produces:
  - Routen (`HashRouter`): `/` Übersicht, `/buchungen`, `/vertraege`, `/vertraege/:id`, `/budget`, `/auswertung`, `/planung`, `/einstellungen`. Nav-Einträge mobil: Übersicht, Buchungen, Verträge, Auswertung, Mehr (→ Budget, Planung, Einstellungen).
  - `runStartup(): Promise<void>` – `ensureSeeded()`, `materializeRecurring(todayISO())`, einmalig `navigator.storage?.persist()` → `persistGranted` speichern. In `App` per `useEffect` + bei `visibilitychange` (sichtbar) erneut `materializeRecurring`.
  - `isStandalone(): boolean` – `matchMedia('(display-mode: standalone)').matches || navigator.standalone === true`
  - `isIOS(): boolean`
  - `useQuickAdd(): { open: () => void }` (Context) – Fab und Tastenkürzel `n` am Desktop öffnen die Schnellerfassung (Task 12).
  - `<AmountInput value onChange />` – `inputmode="decimal"`, zeigt Euro-Format, liefert Cents via `parseAmount`.
  - Theme: `class="dark"` auf `<html>` nach `settings.theme` bzw. `prefers-color-scheme`.

- [ ] **Step 1: Failing tests**
```tsx
test('InstallHint erscheint auf iOS im Safari-Tab', () => {
  mockUA('iPhone'); mockStandalone(false);
  render(<InstallHint />);
  expect(screen.getByText(/Zum Home-Bildschirm/)).toBeInTheDocument();
});
test('InstallHint fehlt in installierter App', () => { mockUA('iPhone'); mockStandalone(true); /* queryByText → null */ });
test('BackupReminder nach 14 Tagen', () => { /* lastBackupAt = jetzt − 15 Tage → Hinweis; − 13 Tage → kein Hinweis; null + vorhandene Buchungen → Hinweis */ });
test('Navigation wechselt Ansicht', async () => { /* render(<App/>), Klick „Buchungen“ → Überschrift „Buchungen“ */ });
```
`InstallHint`-Text: „Für sicheres Speichern: Tippe auf Teilen und dann ‚Zum Home-Bildschirm‘. Daten im Safari-Tab können von iOS gelöscht werden und sind getrennt von der installierten App.“
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS; `npm run dev` manuell: Layout mobil (375 px) und Desktop prüfen.
- [ ] **Step 5: Commit** `feat: App-Shell mit Navigation, Theme und iPhone-Hinweisen`

---

### Task 12: Schnellerfassung

**Files:**
- Create: `src/features/quickadd/QuickAdd.tsx`, `src/features/quickadd/topCategories.ts`
- Test: `tests/features/quickadd.test.tsx`

**Interfaces:**
- Consumes: `useQuickAdd`, `Sheet`, `AmountInput` (Task 11); `repo`, `useList`, `useSettings` (Task 3); `parseAmount`, `todayISO` (Task 2)
- Produces:
  - `topCategories(categories: Category[], txs: Transaction[], kind: Kind, n = 8): Category[]` – nach Häufigkeit der letzten 90 Tage, aufgefüllt mit `sortOrder`
  - `<QuickAdd />` – Sheet; Betragsfeld autofokussiert; Umschalter Ausgabe/Einnahme; Raster der Top-8-Kategorien + „…“ (alle); **Tippen auf eine Kategorie speichert sofort** (Datum heute, Standardkonto) und schließt das Sheet; optional Datum, Konto, Notiz vor dem Tippen änderbar; ohne gültigen Betrag sind die Kategorie-Knöpfe deaktiviert. Danach kurzer Toast „3,50 € gespeichert · Rückgängig“ (5 s, Rückgängig = Soft-Delete).

- [ ] **Step 1: Failing tests**
```tsx
test('Betrag + Kategorie speichert Ausgabe', async () => {
  await ensureSeeded(); renderWithApp(<QuickAdd />, { open: true });
  await user.type(screen.getByLabelText('Betrag'), '3,50');
  await user.click(screen.getByRole('button', { name: 'Restaurant & Café' }));
  const [t] = await repo.transactions.list();
  expect(t).toMatchObject({ amount: 350, kind: 'expense', date: todayISO(), recurringId: null });
});
test('ohne Betrag kein Speichern', async () => { /* Kategorie-Button disabled */ });
test('Rückgängig entfernt Buchung', async () => { /* Toast-Button → list() leer */ });
test('topCategories sortiert nach Häufigkeit', () => { /* … */ });
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Schnellerfassung`

---

### Task 13: Buchungen – Liste, Filter, Bearbeiten, Umbuchung

**Files:**
- Create: `src/features/transactions/TransactionsPage.tsx`, `TransactionForm.tsx`, `filterTransactions.ts`
- Test: `tests/features/transactions.test.tsx`

**Interfaces:**
- Produces:
  - `interface TxFilter { from?: ISODate; to?: ISODate; categoryIds?: string[]; accountId?: string; kind?: Kind | 'transfer'; text?: string }`
  - `filterTransactions(txs: Transaction[], f: TxFilter, categories: Category[]): Transaction[]` – Text sucht in Notiz und Kategoriename (case-insensitive); Ergebnis absteigend nach Datum, dann `createdAt`
  - `<TransactionForm initial? onSaved />` – alle Felder; bei `kind: 'transfer'` Gegenkonto statt Kategorie (Pflicht, ≠ Konto). Fixbuchungen zeigen einen Hinweis „Aus Fixposten ‚Miete‘“ mit Link.
  - Liste gruppiert nach Tag mit Tagessumme; Beträge Ausgaben rot/negativ, Einnahmen grün/positiv, Umbuchungen neutral.

- [ ] **Step 1: Failing tests:** `filterTransactions` (Zeitraum, Text in Notiz, Text in Kategorie, Sortierung); Formular: Umbuchung ohne Gegenkonto → Fehlermeldung, kein Speichern; Bearbeiten ändert Betrag; Löschen = Soft-Delete.
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Buchungsliste mit Filter und Bearbeitung`

---

### Task 14: Verträge & Fixkosten

**Files:**
- Create: `src/features/recurring/RecurringPage.tsx`, `RecurringForm.tsx`, `PartsEditor.tsx`, `RecurringDetail.tsx`, `groupRecurring.ts`
- Test: `tests/features/recurring.test.tsx`

**Interfaces:**
- Consumes: Task 4 (`monthlyEquivalent`, `yearlyEquivalent`, `recurringTotal`, `occurrencesBetween`), Task 5 (`materializeRecurring`, `skipOccurrence`), Task 6 (`nextCancellationDeadline`, `isCancellationSoon`), Task 7 (`monthSummary` für Anteil am Einkommen)
- Produces:
  - `GROUP_ORDER: RecurringType[]` und Gruppentitel: Versicherungen, Abos, Verträge, Wohnen (`rent`), Kredite, Einnahmen (alle `kind: 'income'`), Sonstiges
  - `groupRecurring(rs: Recurring[]): { title: string; items: Recurring[]; monthly: Cents; yearly: Cents }[]`
  - Kopfbereich: Fixkosten/Monat, Fixkosten/Jahr, Anteil am Ø-Nettoeinkommen (Fix-Einnahmen/Monat).
  - `<RecurringForm>`: Grunddaten; Intervall + erster Fälligkeitstermin (= `startDate`); Enddatum; Schalter „In Teilposten aufschlüsseln“ → `<PartsEditor>` (Zeilen Name/Betrag/Kategorie optional, Summe live); aufklappbar „Vertragsdetails“ (Anbieter, Nummer, Mindestlaufzeit bis, Kündigungsfrist Wert+Einheit, Verlängerung um Monate, bei Typ Versicherung zusätzlich Versicherungsart); „Automatisch buchen“ (Standard an). Nach dem Speichern `materializeRecurring(todayISO())`.
  - Hinweis im Formular, wenn `startDate` in der Vergangenheit und autoBook: „Es werden N vergangene Termine nachgebucht.“
  - `<RecurringDetail>`: Aufschlüsselung als Liste + Mini-Donut, Monats-/Jahreskosten, nächste 3 Termine, Kündigungsfrist mit Hinweis „bis TT.MM.JJJJ kündbar“ (orange, wenn `isCancellationSoon`), Buchungshistorie, „Diesen Termin auslassen“ für den nächsten Termin.

- [ ] **Step 1: Failing tests:** `groupRecurring` Summen (Jahresbeitrag 360 € → 30 €/Monat in Gruppe Versicherungen); Formular mit drei Teilposten speichert `parts` und zeigt Summe `1.010,00 €`; Detail zeigt „bis 30.09.2027 kündbar“ für das Beispiel aus Task 6; Speichern mit Start 01.09.2026 erzeugt 3 Buchungen (heute 28.11.2026, `vi.setSystemTime`).
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Verträge und Fixkosten mit Aufschlüsselung und Kündigungsfristen`

---

### Task 15: Budget

**Files:**
- Create: `src/features/budget/BudgetPage.tsx`, `BudgetEditor.tsx`
- Test: `tests/features/budget.test.tsx`

**Interfaces:**
- Consumes: `budgetStatus`, `budgetForMonth`, `monthSummary` (Task 7)
- Produces: Monatsnavigation (◀ November 2026 ▶); Gesamtbudget oben (Summe Budgets vs. Summe `spent`); pro Kategorie `ProgressBar` (grün < 80 %, orange 80–100 %, rot > 100 %) mit „noch X € übrig“ bzw. „X € drüber“; darunter Abschnitt „Fixkosten diesen Monat“ (nur Info, nicht im Budget). `BudgetEditor`: Betrag je Ausgabekategorie setzen → legt neuen `Budget` mit `validFrom` = angezeigter Monat an (überschreibt nur, wenn für genau diesen Monat schon einer existiert).

- [ ] **Step 1: Failing tests:** Ampelfarben bei 79/80/101 %; Budget ab Dezember ändern lässt November unverändert; Fixbuchung in Kategorie Lebensmittel erhöht `spent` nicht.
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Monatsbudgets`

---

### Task 16: Übersicht (Dashboard)

**Files:**
- Create: `src/features/dashboard/DashboardPage.tsx`, `upcoming.ts`
- Test: `tests/features/dashboard.test.tsx`

**Interfaces:**
- Consumes: `availableUntilMonthEnd` (Task 8), `monthSummary`, `budgetStatus`, `totalBalance` (Task 7), `occurrencesBetween`, `recurringTotal` (Task 4), `nextCancellationDeadline`, `isCancellationSoon` (Task 6), `BackupReminder`, `InstallHint` (Task 11)
- Produces:
  - `upcoming(recurrings: Recurring[], today: ISODate, days = 14): { date: ISODate; recurring: Recurring; amount: Cents }[]` – aufsteigend, ohne `skippedDates`
  - Layout laut Spec-Skizze: Monat, großer Wert „Verfügbar bis Monatsende“, Ein/Aus des Monats, Top-4-Budgets (höchste Ratio zuerst), „Demnächst fällig“ (14 Tage), Kündigungshinweise (≤ 30 Tage), Mini-Linie Kontostand der letzten 90 Tage (Recharts `LineChart`, ohne Achsen). Leerzustand ohne Buchungen: Onboarding-Karte „Leg los: Gehalt und Miete eintragen“ → Links.

- [ ] **Step 1: Failing tests:** `upcoming` (Netflix am 03.12. erscheint am 28.11., Jahresposten im März nicht); Dashboard zeigt `Verfügbar bis Monatsende` mit dem Wert aus `availableUntilMonthEnd`; Kündigungshinweis erscheint bei Frist in 20 Tagen.
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Übersicht mit Monatsend-Prognose und Fälligkeiten`

---

### Task 17: Auswertung und Cashflow

**Files:**
- Create: `src/features/analysis/AnalysisPage.tsx`, `PeriodPicker.tsx`, `CategoryDonut.tsx`, `IncomeExpenseBars.tsx`, `CashflowWaterfall.tsx`, `CategoryTrend.tsx`, `waterfall.ts`
- Test: `tests/features/analysis.test.tsx`

**Interfaces:**
- Consumes: `spendingByCategory`, `cashflowByMonth`, `monthSummary` (Task 7)
- Produces:
  - `type Period = { kind: 'month'|'quarter'|'year'|'custom'; from: ISODate; to: ISODate }`
  - `waterfallSteps(s: ReturnType<typeof monthSummary>, byCat: { categoryId: string|null; amount: Cents }[], categories: Category[], topN = 5): { label: string; start: Cents; end: Cents; type: 'income'|'expense'|'total' }[]` – Einnahmen → Fixkosten → Top-5 variable Kategorien → „Sonstige“ → Überschuss
  - Donut mit Drill-down (Klick auf Oberkategorie zeigt Unterkategorien, „Zurück“), Legende mit Betrag und Prozent; Balken Einnahmen vs. Ausgaben der letzten 12 Monate + Sparquote-Linie (`(income − expenses)/income`); Kategorie-Trend mit Vergleich zum Vormonat und Ø 3 Monate. Farben aus `Category.color`; alle Achsen/Tooltips in `de-DE`.

- [ ] **Step 1: Failing tests:** `waterfallSteps` (Start/Ende verketten sich, letzter Schritt `end === net`); `PeriodPicker` „Quartal“ für 28.11.2026 → `2026-10-01`–`2026-12-31`; Seite rendert ohne Daten einen Leerzustand statt leerer Diagramme.
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Auswertung mit Kategorien, Trends und Cashflow`

---

### Task 18: Planung – Prognose, Was-wäre-wenn, Anlagen

**Files:**
- Create: `src/features/planning/PlanningPage.tsx`, `ForecastChart.tsx`, `WhatIfPanel.tsx`, `InvestmentsList.tsx`, `InvestmentForm.tsx`, `InvestmentFan.tsx`
- Test: `tests/features/planning.test.tsx`

**Interfaces:**
- Consumes: `forecast`, `WhatIf` (Task 8), `projectInvestment`, `monthsToGoal` (Task 9)
- Produces:
  - Horizont-Umschalter 12 Monate / 2 / 3 / 5 Jahre; Linien Kontostand und Gesamtvermögen; gestrichelte Vergleichslinie, sobald ein Was-wäre-wenn aktiv ist; Hinweis „Noch zu wenig Daten – die Prognose wird mit der Zeit genauer“, wenn `hasEnoughData === false`.
  - `WhatIfPanel`: Checkbox-Liste der Ausgabe-Fixposten (abwählen = kündigen), Regler „Mehr/weniger Einkommen pro Monat“ (−1.000 € bis +1.000 €, 50-€-Schritte), Regler „Sparrate ändern“; Anzeige „Unterschied nach X: +Y €“. Wird nichts gespeichert; „Zurücksetzen“-Knopf.
  - Anlagen: Gesamtvermögen, Liste mit aktuellem Wert und Sparrate; Formular inkl. drei Renditen (Vorbelegung 2 % / 5 % / 7 %) und optionalem Ziel; Detail mit Fächerdiagramm (Recharts `AreaChart`, Band pess–opt, Linie erwartet, Linie eingezahlt), Werthistorie mit „Aktuellen Wert eintragen“ (fügt `history`-Eintrag hinzu und setzt `currentValue`/`valueDate`), „Ziel erreicht in ca. N Jahren M Monaten“.

- [ ] **Step 1: Failing tests:** Abwählen von Netflix zeigt „+153,89 €“ nach 12 Monaten (11 × 13,99 €); neuer Wert in Werthistorie aktualisiert `currentValue`; Hinweis bei zu wenig Daten.
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Prognose, Was-wäre-wenn und Anlageplanung`

---

### Task 19: Einstellungen, Onboarding, Beispieldaten

**Files:**
- Create: `src/features/settings/SettingsPage.tsx`, `AccountsEditor.tsx`, `CategoriesEditor.tsx`, `BackupPanel.tsx`, `Onboarding.tsx`; Modify: `src/data/seed.ts` (`loadSampleData`, `clearAllData`)
- Test: `tests/features/settings.test.tsx`

**Interfaces:**
- Consumes: Task 3, Task 10
- Produces:
  - Konten anlegen/bearbeiten/archivieren (nicht löschen, wenn Buchungen existieren), Standardkonto wählen. Kategorien: Name, Icon, Farbe, Oberkategorie, Reihenfolge; Löschen nur ohne Buchungen, sonst „Archivieren“ = Soft-Delete mit Hinweis, dass alte Buchungen sichtbar bleiben (Anzeige „Gelöschte Kategorie“).
  - `BackupPanel`: „Backup erstellen“ (`exportAll` → `shareOrDownload`), „Backup wiederherstellen“ (Datei wählen → `parseBackup` → Vorschau mit Anzahl je Tabelle → Ersetzen/Zusammenführen → Bestätigung), „Buchungen als CSV“, Anzeige letztes Backup und ob dauerhafter Speicher gewährt ist.
  - Prognose: `forecastAvgMonths` (1–12). Design: System/Hell/Dunkel.
  - `loadSampleData(): Promise<void>` – fiktive Beispieldaten (3 Monate: Gehalt, Miete mit Teilposten, 3 Abos, 2 Versicherungen mit Vertragsdetails, ~60 variable Ausgaben, 1 ETF-Sparplan, Budgets); nur angeboten, solange keine Buchungen existieren. `clearAllData()` – nach doppelter Bestätigung („Tippe LÖSCHEN“) alle Tabellen leeren und neu seeden.
  - `Onboarding` (wenn `!onboardingDone`): 3 Schritte – Kontostand des Girokontos, Gehalt (Betrag + Tag), Miete (Betrag + Tag) – jeweils überspringbar; danach Hinweis zur Installation (iOS) und `onboardingDone = true`. Alternativ „Mit Beispieldaten ausprobieren“.

- [ ] **Step 1: Failing tests:** Onboarding legt Fixposten Gehalt/Miete an und setzt Anfangsstand; Kategorie mit Buchungen kann nicht hart gelöscht werden; `clearAllData` ohne Bestätigungstext tut nichts; `loadSampleData` erzeugt Buchungen in 3 Monaten.
- [ ] **Step 2:** FAIL. **Step 3:** Implementieren. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat: Einstellungen, Backup-Oberfläche und Onboarding`

---

### Task 20: Veröffentlichung auf GitHub Pages

**Files:**
- Create: `.github/workflows/deploy.yml`, `README.md` (kurz: was, lokal starten, aufs iPhone installieren, Backups)

**Interfaces:**
- Consumes: `npm run build` (Task 1)

- [ ] **Step 1:** Workflow: Trigger `push` auf `main`; Jobs `npm ci`, `npm run typecheck`, `npm test`, `npm run build`; `actions/upload-pages-artifact` (`dist`) + `actions/deploy-pages`; Permissions `pages: write`, `id-token: write`.
- [ ] **Step 2:** Lokal `npm run typecheck && npm test && npm run build` → alles grün.
- [ ] **Step 3:** **Vor dem Anlegen den Nutzer fragen.** Dann `gh auth status` prüfen, `gh repo create finanzen --public --source . --push`, Pages-Quelle „GitHub Actions“ setzen (`gh api -X POST repos/{owner}/finanzen/pages -f build_type=workflow`).
- [ ] **Step 4:** Workflow-Lauf abwarten (`gh run watch`), dann `https://<user>.github.io/finanzen/` im Browser öffnen: App lädt, Manifest und Service Worker registriert (DevTools/Lighthouse „Installable“), nach Neuladen im Offline-Modus funktionsfähig.
- [ ] **Step 5:** Nutzer anleiten: URL in Safari öffnen → Teilen → „Zum Home-Bildschirm“ → App öffnen → Onboarding.
- [ ] **Step 6: Commit** `chore: Deployment auf GitHub Pages` (vor dem Push in Step 3).

---

## Reihenfolge

1 → 2 → 3 → 4 → 5 → 6 → 7 → 9 → 8 → 10 → 11 → 12 → 13 → 14 → 15 → 16 → 17 → 18 → 19 → 20.
Tasks 4–10 sind reine Logik (schnell, gut testbar); ab Task 11 ist die App nach jedem Task benutzbar.
