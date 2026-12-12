# Mehrere Konten mit Rollen – Design (kurz)

Stand: 12.12.2026 · Status: vom Auftraggeber freigegeben („Ja, so umsetzen“)

## Absicht
Der Auftraggeber hat vier Konten: allgemeines Girokonto, Geschäftskonto, Sparkonto und ein Konto bei Trade Republic (Verrechnungskonto + Depot). Konten sollen leicht hinzuzufügen sein (Knopf auf der Übersicht), und die Zahlen dürfen nicht vermischt werden.

## Ansätze
- **A) Rollen pro Konto (gewählt).** Jedes Konto bekommt eine Rolle: Alltag, Sparen, Investieren, Geschäftlich. Die Rolle steuert, wo es mitzählt.
- B) Nur Häkchen „zählt als verfügbar“: zu grob, Geschäftskonto wäre weiter in den Statistiken.
- C) Getrennte „Haushalte“ / Profile: zu viel für vier Konten.

## Freigegebene Regeln
| Rolle | Verfügbar bis Monatsende | Vermögen & Prognose | Private Auswertungen/Budget |
|---|---|---|---|
| Alltag | ja | ja | ja |
| Sparen | nein | ja | nein (nur Umbuchungen) |
| Investieren (z. B. Trade-Republic-Verrechnungskonto) | nein | ja | nein |
| Geschäftlich | nein | eigene Ansicht | nein |

- Trade Republic = Konto (Rolle Investieren, Art „Depot-Verrechnungskonto“) + Depot als **Anlage** (Planung).
- Übersicht bekommt Bereich **„Meine Konten“** mit Kontoständen, gruppiert nach Rolle, und Knopf **„+ Konto hinzufügen“**.
- Antippen eines Kontos öffnet eine **Kontoansicht** (Stand, Ein/Aus im Monat, letzte Buchungen). Für das Geschäftskonto ist das die „eigene Ansicht“.

## Entscheidungen des Designers
- Bestehende Konten ohne Rolle: Art „Tagesgeld“ → Sparen, sonst Alltag.
- Fixposten zählen dort, wo ihr Konto zählt (Fixposten auf dem Geschäftskonto erscheinen in einer eigenen Gruppe „Geschäftlich“ und nicht in den privaten Fixkosten).
- Buchungsliste zeigt weiter alle Konten (mit Konto-Filter).
- Linie „Kontostand“ in der Prognose = Alltagskonten; „Vermögen“ = alle privaten Konten + Anlagen.
