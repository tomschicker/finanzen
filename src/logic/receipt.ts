import { daysInMonth } from './dates';
import type { Cents, ISODate } from '../types';

export interface ReceiptGuess {
  amount: Cents | null;
  date: ISODate | null;
  merchant: string | null;
}

/** Beträge in einer Zeile, tolerant gegenüber OCR-Fehlern („1O, 5O“ → 10,50). */
function amountsIn(line: string): Cents[] {
  const out: Cents[] = [];
  for (const m of line.matchAll(/(-?)([\dOo]{1,5})\s?[.,]\s?([\dOo]{2})(?![\dOo])/g)) {
    if (!/\d/.test(m[2] + m[3])) continue;
    const euros = Number(m[2].replace(/[Oo]/g, '0'));
    const cents = Number(m[3].replace(/[Oo]/g, '0'));
    out.push((m[1] ? -1 : 1) * (euros * 100 + cents));
  }
  return out;
}

// Reihenfolge = Priorität: „zu zahlen“ ist fast immer der Endbetrag.
const TOTAL_KEYS = [/zu\s*zahlen/i, /gesamt/i, /(?<!zwischen)summe/i, /\btotal\b/i, /\bbetrag\b/i];
const NOT_TOTAL = /(bar|geg\.|gegeben|r(ü|ue)ckgeld|mwst|ust|steuer|netto|brutto|rabatt|pfand|karte|\bec\b|zahlung|zwischensumme)/i;

function findAmount(lines: string[]): Cents | null {
  for (const key of TOTAL_KEYS) {
    for (const line of lines) {
      if (!key.test(line)) continue;
      const a = amountsIn(line).filter((x) => x > 0);
      if (a.length) return a[a.length - 1];
    }
  }
  const candidates = lines.filter((l) => !NOT_TOTAL.test(l)).flatMap(amountsIn).filter((x) => x > 0 && x < 1_000_000);
  return candidates.length ? Math.max(...candidates) : null;
}

function findDate(text: string, today: ISODate): ISODate | null {
  const minYear = Number(today.slice(0, 4)) - 5;
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)/g)) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    if (mo < 1 || mo > 12 || y < minYear) continue;
    const key = `${y}-${String(mo).padStart(2, '0')}`;
    if (d < 1 || d > daysInMonth(key)) continue;
    const iso = `${key}-${String(d).padStart(2, '0')}`;
    if (iso <= today) return iso;
  }
  return null;
}

const NOT_MERCHANT = /(str\.|stra(ß|ss)e|\btel\b|tel\.|www|fax|ust|steuer|\d{5}|summe|eur\b)/i;

function findMerchant(lines: string[]): string | null {
  for (const raw of lines.slice(0, 6)) {
    const line = raw.trim();
    const letters = (line.match(/[A-Za-zÄÖÜäöüß]/g) ?? []).length;
    const visible = line.replace(/\s/g, '').length;
    if (letters < 3 || letters / visible < 0.6 || amountsIn(line).length || NOT_MERCHANT.test(line)) continue;
    return line.slice(0, 40);
  }
  return null;
}

/** Liest Endbetrag, Datum und Geschäft aus dem OCR-Text eines Kassenzettels. Alles nur Vorschläge. */
export function parseReceipt(text: string, today: ISODate): ReceiptGuess {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return { amount: findAmount(lines), date: findDate(text, today), merchant: findMerchant(lines) };
}
