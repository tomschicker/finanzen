# Finanzen

Persönliches Finanz-Cockpit als installierbare Web-App (PWA): Ausgaben schnell erfassen, Fixkosten und Verträge aufschlüsseln,
Budgets, Auswertungen, Cashflow, Prognose und Anlageplanung.

**Alle Daten bleiben auf dem Gerät** (IndexedDB im Browser). Es gibt keinen Server und kein Konto. Gehostet wird nur der Programmcode.

## Lokal starten

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Tests
npm run build      # Produktions-Build nach dist/
```

## Aufs iPhone installieren

1. Die veröffentlichte Adresse (**https://tomschicker.github.io/finanzen/**) in **Safari** öffnen.
2. Auf **Teilen** tippen, dann **„Zum Home-Bildschirm“**.
3. Die App ab jetzt nur noch über das neue Symbol öffnen.

> Wichtig: Was im normalen Safari-Tab gespeichert wird, liegt getrennt von der installierten App und kann von iOS gelöscht werden.

## Backups

Unter **Einstellungen → Backup & Daten** lässt sich eine Backup-Datei erstellen, auf dem iPhone z. B. über „In Dateien sichern“
in iCloud Drive. Mit derselben Datei lassen sich Daten auf einem anderen Gerät (z. B. dem PC) wiederherstellen.
Die App erinnert nach 14 Tagen an ein neues Backup.

## Veröffentlichen

Jeder Push auf `main` baut, testet und veröffentlicht die App automatisch über GitHub Actions auf GitHub Pages
(Repository-Einstellungen → Pages → Source: „GitHub Actions“).

## Aufbau

- `src/logic/` – reine, getestete Rechenlogik (Wiederholungen, Buchungen, Kündigungsfristen, Statistik, Prognose, Zinseszins, Backup)
- `src/data/` – Dexie-Datenbank und Repository-Schicht (einziger Datenzugriff, vorbereitet für späteren Sync)
- `src/features/` – Bildschirme
- `docs/superpowers/` – Design und Bauplan
