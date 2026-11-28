# Persönliche Finanz-App – Design

Stand: 28.11.2026 · Status: Entwurf, wartet auf Freigabe

## 1. Absicht und Warum

Ein persönliches Finanz-Cockpit für genau eine Person (den Auftraggeber), inspiriert von Finanzguru, aber ohne Bankanbindung. Alle Daten kommen aus eigenen Angaben. Ziel ist, die eigenen Finanzen **planen** und **verstehen** zu können: Was kommt rein, was geht raus, wohin fließt das Geld, was bleibt übrig, und wie sieht die Zukunft aus, wenn alles so weiterläuft.

Die App soll zwei Nutzungsarten vereinen (Aussage des Auftraggebers):

- **Schnell nebenbei:** Kleine Einzelausgaben (z. B. Kaffee 3,50 €) unterwegs auf dem Handy in wenigen Sekunden erfassen.
- **In Ruhe planen:** Größere, jeden Monat wiederkehrende Gesamtkosten aufschlüsseln und verwalten, dazu Budget, Anlage, Auswertungen und Prognosen – bequem am PC.

## 2. Ziele

Vom Auftraggeber genannt:

1. **Einnahmen und Ausgaben** erfassen und kategorisieren.
2. **Statistiken und Grafiken**, anschaulich, aus den eigenen Angaben.
3. **Budget planen** (pro Kategorie und Monat).
4. **Anlage planen** (Sparpläne, Vermögensaufbau).
5. **Versicherungen, Abos und Verträge** übersichtlich aufschlüsseln.
6. **Cashflow-Analyse.**
7. **Zukunftsprognose.**
8. **Schnellerfassung** kleiner Ausgaben **und** Aufschlüsselung wiederkehrender Gesamtkosten.

## 3. Nicht-Ziele (für Version 1)

- Keine automatische Bankanbindung (PSD2/FinTS).
- Keine Synchronisierung zwischen Geräten. **Kommt später** (siehe 6.6), die Architektur muss das vorbereiten.
- Kein Mehrbenutzer-Betrieb, keine Accounts, kein Login.
- Nur Euro, keine Fremdwährungen.
- Keine Live-Kurse für Aktien oder ETFs. Depotwerte werden von Hand gepflegt.
- Keine Steuerfunktionen, kein Kündigungsservice.
- Keine Push-Benachrichtigungen. Hinweise erscheinen nur in der App.
- Kein CSV-Import von Bankumsätzen in v1 (gute Erweiterung für später).

## 4. Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch funktioniert)

- Die Schnellerfassung ist umständlich oder dauert länger als ca. 5 Sekunden. Dann wird sie nicht benutzt und alle Auswertungen sind wertlos.
- Daten verlassen das Gerät ohne ausdrückliche Aktion des Nutzers (keine Analytics, kein Tracking, keine externen Aufrufe mit Daten).
- Die App braucht Internet, um zu funktionieren.
- Daten gehen unbemerkt verloren (z. B. weil der Browser den Speicher räumt), ohne dass es ein Backup gibt.
- Die App ist so überladen, dass man die wichtigste Zahl („Wie stehe ich diesen Monat?“) nicht auf einen Blick sieht.

## 5. Rahmenbedingungen

- **Geräte:** **iPhone** (Safari) und Windows-PC, jeweils im Browser. Auf dem iPhone als PWA über „Teilen → Zum Home-Bildschirm“ installiert.
- **Kosten:** 0 €. Nur kostenlose Werkzeuge und kostenloses Hosting.
- **Offline-fähig:** voller Funktionsumfang ohne Netz.
- **Sprache und Formate:** Deutsch, `de-DE` (1.234,56 €, TT.MM.JJJJ).
- **Hosting: GitHub Pages** (Entscheidung des Auftraggebers; GitHub-Konto vorhanden). Ein neues Repository mit eigener Pages-Seite wird im Zuge der Umsetzung angelegt, und die App wird per GitHub Actions bei jedem Push automatisch gebaut und veröffentlicht. Das Repository muss für kostenloses Pages **öffentlich** sein. Es enthält nur Programmcode, **niemals Daten**: Keine Beispieldaten mit echten Werten und keine Backups ins Repository. Vite braucht den passenden `base`-Pfad (`/<repo-name>/`), und das PWA-Manifest braucht passende `scope` und `start_url`.
- **Speicherverlust-Risiko auf dem iPhone:** Safari kann den Speicher von Websites löschen, die einige Zeit nicht besucht wurden. Für Apps, die auf dem Home-Bildschirm installiert sind, gilt das nicht. Gegenmaßnahmen:
  - Wird die App im normalen Safari-Tab statt installiert geöffnet, erscheint ein deutlicher Hinweis mit einer Anleitung zum Installieren (erkennbar über `navigator.standalone` / `display-mode: standalone`).
  - `navigator.storage.persist()` anfragen.
  - Regelmäßig an Backups erinnern.
  - Achtung: Safari-Tab und installierte App haben **getrennte** Speicher. Was im Tab eingetragen wird, fehlt in der installierten App.
- **iPhone-Details:** Betragsfeld mit `inputmode="decimal"` (Ziffernblock mit Komma). Safe-Area-Abstände für Notch und Home-Leiste (`env(safe-area-inset-*)`). Apple-Touch-Icon und Splash-Farbe setzen. Backup-Export über das Teilen-Menü (Web Share API mit Datei), damit er sich in „Dateien“ oder iCloud Drive sichern lässt. Fallback ist ein normaler Download.

## 6. Ansätze

### 6.1 Erwogene Wege

| | Ansatz | Vorteile | Nachteile |
|---|---|---|---|
| **A** | **Installierbare Web-App (PWA), Daten nur lokal im Gerät** | Kein Server, kein Login, maximal privat, läuft auf Handy und PC, offline, kostenlos | Handy und PC haben getrennte Datenbestände. Abgleich nur per Backup-Datei |
| B | PWA + Sync über Cloud-Datenbank (z. B. Supabase, EU) | Daten auf allen Geräten gleich | Login nötig, Finanzdaten auf fremdem Server, mehr Einrichtung |
| C | Native Handy-App (Flutter / React Native) | Bestes Handy-Gefühl | iPhone braucht Mac und 99 €/Jahr, Nutzung am PC umständlich, zu viel Aufwand für eine einzelne Person |

**Entscheidung des Auftraggebers: A, später Sync (B) ergänzen.**
A muss deshalb so gebaut werden, dass B ohne Neuanfang nachgerüstet werden kann (siehe 6.6).

### 6.2 Technik (Entscheidung des Designers)

- **React + TypeScript + Vite.** Weit verbreitet, gute PWA-Unterstützung.
- **Tailwind CSS** fürs Styling. Mobile-first, heller und dunkler Modus.
- **Dexie.js** (über IndexedDB) als lokale Datenbank.
- **Recharts** für die Diagramme.
- **vite-plugin-pwa** für Service Worker, Offline-Betrieb und Installierbarkeit.
- **date-fns** (mit `de`-Locale) für Datumslogik.
- **Vitest** für Tests der Rechenlogik (Wiederholungen, Prognose, Budget, Zinseszins).
- **Geldbeträge immer als ganze Cent-Zahlen** (Integer), nie als Kommazahlen.

### 6.3 Datenmodell (Entwurf)

Jeder Datensatz hat: `id` (UUID), `createdAt`, `updatedAt`, `deletedAt` (Soft-Delete). Das wird für den späteren Sync gebraucht.

- **Account (Konto):** Name, Typ (Girokonto, Bargeld, Tagesgeld, Kreditkarte, Sonstiges), Anfangsstand, Anfangsdatum, archiviert.
- **Category (Kategorie):** Name, Art (Einnahme/Ausgabe), Icon, Farbe, optional Oberkategorie (zwei Ebenen). Wird mit einer deutschen Standardliste vorbelegt (Wohnen, Lebensmittel, Mobilität, Versicherungen, Abos & Medien, Freizeit, Gesundheit, Kleidung, Restaurant & Café, Bildung, Geschenke, Sparen & Anlage, Sonstiges; Einnahmen: Gehalt, Nebeneinkünfte, Erstattungen, Zinsen & Dividenden, Sonstiges). Frei änderbar.
- **Transaction (Buchung):** Datum, Betrag (Cent, Vorzeichen über Art), Art (Einnahme/Ausgabe/Umbuchung), Konto, Gegenkonto bei Umbuchung, Kategorie, Notiz, optional `recurringId` und `occurrenceDate`, falls aus einem wiederkehrenden Posten entstanden.
- **Recurring (wiederkehrender Posten / Vertrag):**
  - Name, Art (Einnahme/Ausgabe), Typ (Vertrag, Abo, Versicherung, Kredit, Gehalt, Miete, Sonstiges), Konto, Kategorie.
  - Intervall: wöchentlich, monatlich, alle 2 Monate, vierteljährlich, halbjährlich, jährlich. Dazu der Fälligkeitstag.
  - Startdatum, optionales Enddatum.
  - **Aufschlüsselung:** Liste von Teilposten (Name, Betrag, optional eigene Kategorie). Der Gesamtbetrag ist die Summe der Teilposten. Gibt es keine Teilposten, gilt ein einfacher Betrag.
  - Vertragsdetails (optional): Anbieter, Vertrags- oder Policennummer, Mindestlaufzeit bis, Kündigungsfrist (z. B. 3 Monate zum Laufzeitende), automatische Verlängerung (z. B. 12 Monate), Notiz. Bei Versicherungen zusätzlich die Versicherungsart (Haftpflicht, Hausrat, Kfz, BU, Kranken-Zusatz, Leben, Rechtsschutz, Sonstige).
  - Automatisch buchen: ja/nein (Standard ja).
- **Budget:** Kategorie, Monatsbetrag, gültig ab Monat (damit Budgets sich ändern können, ohne die Vergangenheit umzuschreiben).
- **Investment (Anlage):** Name, Typ (ETF-Sparplan, Tagesgeld, Festgeld, Aktien, Bausparen, Altersvorsorge, Sonstiges), aktueller Wert, Datum des Werts, monatliche Sparrate, angenommene Rendite p. a. (pessimistisch / erwartet / optimistisch), optional Zielbetrag und Zieldatum. Dazu eine Werthistorie (Datum, Wert), die der Nutzer von Hand ergänzt.
- **Settings:** Startbildschirm, Standardkonto, Prognose-Parameter, Datum des letzten Backups, Design (hell/dunkel/System).

### 6.4 Bildschirme

Navigation auf dem Handy über eine Leiste unten, am PC über eine Seitenleiste. Ein **„+“-Knopf ist überall sichtbar** und öffnet die Schnellerfassung.

1. **Übersicht (Dashboard)**
   - Großer Wert „Verfügbar bis Monatsende“ (Prognose für den aktuellen Monat).
   - Einnahmen und Ausgaben des laufenden Monats, Budget-Ampeln für die wichtigsten Kategorien.
   - Nächste fällige Fixkosten (7–14 Tage), Hinweise wie „bald kündbar“.
   - Mini-Grafik zum Kontostandsverlauf.
   - Erinnerung, wenn das letzte Backup länger als 14 Tage her ist.

   ```
   ┌─────────────────────────────┐
   │ November 2026               │
   │ Verfügbar bis Monatsende    │
   │        412,30 €             │
   │ Ein 3.200 € · Aus 2.788 €   │
   ├─────────────────────────────┤
   │ Budgets                     │
   │ Lebensmittel ████████░ 82%  │
   │ Freizeit     ██████████ 104%│
   ├─────────────────────────────┤
   │ Demnächst fällig            │
   │ 01.12. Miete        950 €   │
   │ 03.12. Netflix       13,99 €│
   │ ⚠ Handyvertrag bis 15.12.   │
   │   kündbar                   │
   └──────────────────[ + ]──────┘
   ```

2. **Schnellerfassung (Bottom-Sheet / Modal)**
   - Öffnet mit Fokus auf dem Betrag (numerische Tastatur).
   - Darunter ein Raster mit den 8 meistgenutzten Kategorien als Icons, Antippen speichert sofort.
   - Datum = heute, Konto = Standardkonto, Art = Ausgabe. Alles änderbar, aber nicht nötig.
   - Notiz optional. Umschalter für Einnahme.
   - Ziel: **Betrag tippen, Kategorie tippen, fertig.**

   ```
   ┌─────────────────────────────┐
   │  Ausgabe ▾        heute ▾   │
   │                             │
   │          3,50 €             │
   │                             │
   │ [🛒][☕][🚗][🍽][🎬][💊][👕][…]│
   │ Notiz (optional)            │
   └─────────────────────────────┘
   ```

3. **Buchungen:** Liste nach Tagen gruppiert, Suche, Filter (Zeitraum, Kategorie, Konto, Art), Bearbeiten und Löschen, Umbuchungen.

4. **Verträge & Fixkosten**
   - Liste aller wiederkehrenden Posten, gruppiert nach Typ (Versicherungen, Abos, Verträge, Wohnen, Kredite, Einnahmen).
   - Für jeden Posten die Kosten pro Monat (umgerechnet) und pro Jahr.
   - Summen: Fixkosten/Monat, Fixkosten/Jahr, Anteil am Einkommen.
   - Detailansicht mit Aufschlüsselung der Teilposten, Vertragsdetails, nächstem Kündigungstermin und Buchungshistorie.

5. **Budget:** Monatsbudgets pro Kategorie, Fortschrittsbalken, Monat vor/zurück, Gesamtbudget. Fixkosten werden getrennt angezeigt und belasten das Budget nicht doppelt.

6. **Auswertung**
   - Ausgaben nach Kategorie (Donut, mit Drill-down in die Unterkategorien).
   - Einnahmen vs. Ausgaben pro Monat (Balken), Sparquote.
   - **Cashflow:** pro Monat Einnahmen − Fixkosten − variable Ausgaben = Überschuss. Zusätzlich ein Wasserfall-Diagramm für den gewählten Monat.
   - Trend einer Kategorie über die Zeit, Vergleich mit dem Vormonat bzw. dem Durchschnitt.
   - Zeitraum wählbar (Monat, Quartal, Jahr, eigener Zeitraum).

7. **Planung**
   - **Prognose:** Kontostand bzw. Vermögen für die nächsten 12 Monate (wählbar bis 5 Jahre), siehe 6.5. Was-wäre-wenn-Regler: z. B. ein Abo kündigen, eine Gehaltserhöhung oder eine Sparrate ändern, und die Kurve passt sich an. Die Regler sind nur vorübergehend und ändern keine Daten.
   - **Anlage:** Liste der Anlagen, Gesamtvermögen, Zinseszins-Projektion mit drei Szenarien als Fächer-Diagramm, Fortschritt zu Sparzielen, Werthistorie.

8. **Einstellungen:** Konten, Kategorien, Backup (Export/Import), Design, Prognose-Parameter, „Alle Daten löschen“.

### 6.5 Rechenlogik

- **Automatische Buchungen:** Beim Start der App und beim Öffnen von Ansichten werden für jeden wiederkehrenden Posten mit „automatisch buchen“ alle fälligen Termine bis heute gebucht, die noch fehlen (eindeutig über `recurringId` + `occurrenceDate`, also ohne Duplikate). Einzelne Buchungen bleiben danach bearbeitbar, etwa wenn die Stromrechnung einmal anders ist. Wird ein Termin bewusst ausgelassen, entsteht eine Markierung, damit er nicht erneut gebucht wird. Bei Teilposten mit eigenen Kategorien entsteht eine Buchung pro Teilposten.
- **Fix vs. variabel:** Eine Buchung mit `recurringId` gilt als Fixkosten bzw. Fixeinnahme, alle anderen als variabel. Für den Budgetverbrauch zählen nur variable Ausgaben.
- **Umrechnung auf den Monat:** jährlich ÷ 12, vierteljährlich ÷ 3, wöchentlich × 52 ÷ 12 usw. Diese Werte dienen nur der Übersicht. Gebucht wird am tatsächlichen Termin.
- **„Verfügbar bis Monatsende“** = aktueller Stand aller nicht archivierten Konten (ohne Anlagen) − noch ausstehende Fixkosten dieses Monats + noch ausstehende Fixeinnahmen dieses Monats − erwartete restliche variable Ausgaben. Letztere sind der Durchschnitt der variablen Ausgaben der letzten 3 Monate, anteilig auf die verbleibenden Tage gerechnet, aber mindestens das noch nicht ausgegebene Budget.
- **Prognose (Monate):** Startwert = heutiger Kontostand. Pro Monat werden alle wiederkehrenden Posten mit ihren echten Terminen und Endedaten angewendet. Variable Ausgaben = Durchschnitt der letzten 3 Monate (einstellbar 1–12). Anlagen wachsen mit der Sparrate und der erwarteten Rendite. Ausgegeben werden zwei Kurven: Kontostand und Gesamtvermögen. Gibt es weniger als einen Monat Daten, wird das deutlich angezeigt.
- **Zinseszins:** monatliche Verzinsung mit `(1 + r)^(1/12) − 1`, Sparrate am Monatsanfang.
- **Kündigungstermin:** Aus Mindestlaufzeit, automatischer Verlängerung und Kündigungsfrist wird der nächste Termin berechnet, bis zu dem gekündigt werden muss. Ein Hinweis erscheint 30 Tage vorher.

Die gesamte Rechenlogik liegt in reinen Funktionen ohne UI- oder Datenbankabhängigkeit und wird mit Vitest getestet.

### 6.6 Vorbereitung auf späteren Sync

- UUIDs statt fortlaufender IDs, `updatedAt` und Soft-Deletes bei allen Datensätzen.
- Jeder Datenzugriff läuft über eine eigene Repository-Schicht. Die Komponenten sprechen nie direkt mit Dexie. So lässt sich später eine Sync-Schicht dazwischenschalten (z. B. Supabase oder Dexie Cloud).
- Abgeleitete Daten (Summen, Prognosen) werden nie gespeichert, sondern immer berechnet.

### 6.7 Backup und Datensicherheit

- **Export:** komplette Datenbank als JSON-Datei (mit Versionsnummer des Schemas). Dazu ein CSV-Export der Buchungen für Excel.
- **Import:** JSON-Backup wiederherstellen, entweder Ersetzen oder Zusammenführen (über `id` + `updatedAt`). Vorher erscheint eine Vorschau und eine Rückfrage.
- Damit lassen sich die Daten auch manuell zwischen Handy und PC übertragen.
- Hinweis auf dem Dashboard, wenn das letzte Backup länger als 14 Tage her ist.
- Beim ersten Start `navigator.storage.persist()` anfragen und anzeigen, ob dauerhafter Speicher gewährt wurde.
- Datenbank-Migrationen über die Dexie-Versionierung. Alte Backups bleiben importierbar.

### 6.8 Gestaltung

Ruhig und übersichtlich, mobile-first. Eine Akzentfarbe, Grün und Rot nur für positive und negative Beträge und die Budget-Ampel. Diagramme mit einheitlicher, auch im Dunkelmodus gut lesbarer Kategorienfarbpalette. Große Touch-Ziele (mindestens 44 px). Zahlen rechtsbündig mit tabellarischen Ziffern.

## 7. Vom Auftraggeber entschieden

- Für die eigene Nutzung, eine Person.
- Daten aus eigenen Angaben, keine Bankanbindung.
- Funktionsumfang laut Abschnitt 2.
- Schnelle Einzelerfassung **und** Aufschlüsselung wiederkehrender Gesamtkosten.
- Ansatz A (lokale PWA), später Sync ergänzen.
- Hosting über eine neue GitHub-Pages-Seite, Handy ist ein iPhone.

## 8. Entscheidungen des Designers (bitte prüfen)

- Technik-Stack (6.2).
- „Gesamtkosten aufschlüsseln“ wird so verstanden: Ein wiederkehrender Posten kann aus Teilposten bestehen (z. B. Wohnen = Kaltmiete + Nebenkosten + Strom + Internet). Außerdem werden alle Fixkosten auf Monat und Jahr umgerechnet.
- Wiederkehrende Posten **buchen sich automatisch** am Fälligkeitstag. Einzelne Termine sind bearbeitbar oder lassen sich auslassen.
- Mehrere Konten mit Umbuchungen, einfach gehalten.
- Budgets nur für variable Kategorien, ohne Übertrag in den nächsten Monat (in v1).
- Prognose auf Basis des Durchschnitts der letzten 3 Monate, Horizont 12 Monate bis 5 Jahre.
- Anlagen mit drei Rendite-Szenarien und manuell gepflegten Werten.
- Deutsche Standardkategorien vorbelegt.
- Backup-Erinnerung nach 14 Tagen, Kündigungshinweis 30 Tage vorher.

## 9. Dem Umsetzer überlassen

- Genaue Komponentenstruktur, Ordnerstruktur, Icons (z. B. lucide-react).
- Genaue Farbwerte und Abstände im Rahmen von 6.8.
- Diagramm-Details (Tooltips, Achsen, Animationen).
- Leerzustände und Onboarding (kurzer Assistent: Konto anlegen, Gehalt und Miete eintragen, fertig).
- Ob für die Demo optional Beispieldaten geladen werden können (empfohlen, abschaltbar).

## 10. Geklärte Fragen

- **Hosting:** GitHub Pages. GitHub-Konto ist vorhanden. Das neue Repository und die Pages-Seite werden bei der Umsetzung angelegt, nach Rückfrage vor dem Anlegen und Veröffentlichen.
- **Handy:** iPhone. Siehe die iPhone-Punkte in Abschnitt 5.
