/** Gemeinsame Tailwind-Klassen, damit Formulare und Knöpfe überall gleich aussehen. */
export const input =
  'w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 ' +
  'placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ' +
  'dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

export const label = 'mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300';

export const btnPrimary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2 font-semibold text-white ' +
  'hover:bg-brand-800 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40';

export const btnSecondary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 font-medium ' +
  'text-slate-700 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-40 ' +
  'dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';

export const btnDanger =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-300 bg-white px-4 py-2 font-medium ' +
  'text-red-700 hover:bg-red-50 dark:border-red-900 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950';

export const btnGhost =
  'inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl px-3 text-slate-600 ' +
  'hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800';

export const card =
  'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900';

export const segment = (active: boolean) =>
  'min-h-[40px] flex-1 rounded-lg px-3 text-sm font-medium transition ' +
  (active
    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200');

export const segmentWrap = 'flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800';
