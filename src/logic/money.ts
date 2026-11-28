import type { Cents } from '../types';

/** Parst eine deutsche oder englische Betragseingabe in Cent. Nur Beträge > 0, sonst `null`. */
export function parseAmount(input: string): Cents | null {
  const s = input.replace(/[\s€]/g, '');
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;

  const lastIdx = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
  let intPart: string;
  let frac = '00';

  if (lastIdx < 0) {
    intPart = s;
  } else {
    const sep = s[lastIdx];
    const after = s.slice(lastIdx + 1);
    if (/^\d{1,2}$/.test(after)) {
      if (s.split(sep).length - 1 > 1) return null;
      intPart = s.slice(0, lastIdx).replace(/[.,]/g, '');
      frac = after.padEnd(2, '0');
    } else if (/^\d{3}$/.test(after)) {
      intPart = s.replace(/[.,]/g, '');
    } else {
      return null;
    }
  }

  const cents = Number(intPart || '0') * 100 + Number(frac);
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

const fmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const fmtSigned = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' });

/** Formatiert Cent als Euro-Betrag (`1.234,56 €`). */
export function formatEUR(c: Cents, opts?: { signed?: boolean }): string {
  return (opts?.signed ? fmtSigned : fmt).format(c / 100);
}
