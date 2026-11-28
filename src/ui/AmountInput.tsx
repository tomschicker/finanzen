import { forwardRef } from 'react';
import { input } from './styles';

/** Betragsfeld mit iPhone-Ziffernblock (Komma). Liefert den Text; geparst wird mit `parseAmount`. */
export const AmountInput = forwardRef<HTMLInputElement, {
  value: string;
  onChange: (v: string) => void;
  label?: string;
  big?: boolean;
  autoFocus?: boolean;
  id?: string;
}>(function AmountInput({ value, onChange, label = 'Betrag', big, autoFocus, id }, ref) {
  return (
    <div className="relative">
      <input
        ref={ref}
        id={id}
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="done"
        placeholder="0,00"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ''))}
        className={big ? 'tabular w-full bg-transparent py-2 pr-10 text-center text-5xl font-bold tracking-tight outline-none placeholder:text-slate-300 dark:placeholder:text-slate-700' : `${input} tabular pr-8 text-right`}
      />
      <span className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-slate-400 ${big ? 'right-2 text-3xl' : 'right-3'}`}>€</span>
    </div>
  );
});
