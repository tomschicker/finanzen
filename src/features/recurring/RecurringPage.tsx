import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronRight, FileText, Plus } from 'lucide-react';
import { Card, EmptyState, Money, PageHeader } from '../../ui/common';
import { CategoryIcon } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { btnPrimary } from '../../ui/styles';
import { useList } from '../../data/repo';
import { formatDateDE, todayISO } from '../../logic/dates';
import { INTERVAL_LABEL, monthlyEquivalent, recurringTotal } from '../../logic/recurrence';
import { isCancellationSoon, nextCancellationDeadline } from '../../logic/contract';
import { groupRecurring } from './groupRecurring';
import { recurringsOnRoles } from '../../logic/accounts';
import { RecurringForm } from './RecurringForm';

export default function RecurringPage() {
  const recurrings = useList('recurrings');
  const categories = useList('categories') ?? [];
  const [adding, setAdding] = useState(false);
  const navigate = useNavigate();
  const today = todayISO();

  const accountsLoaded = useList('accounts');
  if (!accountsLoaded) return null;
  const accounts = accountsLoaded;
  const live = (recurrings ?? []).filter((r) => r.deletedAt === null);
  const business = recurringsOnRoles(live, accounts, ['business']);
  // Private Fixkosten ohne Geschäftskonto; das bekommt eine eigene Gruppe außerhalb der Summen.
  const groups = groupRecurring(live.filter((r) => !business.includes(r)));
  const shownGroups = business.length > 0
    ? [...groups, {
        title: 'Geschäftlich',
        items: [...business].sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a)),
        monthly: business.reduce((s, r) => s + (r.kind === 'expense' ? monthlyEquivalent(r) : 0), 0),
        yearly: 0,
      }]
    : groups;
  const expenseGroups = groups.filter((g) => g.title !== 'Einnahmen');
  const fixedMonthly = expenseGroups.reduce((s, g) => s + g.monthly, 0);
  const fixedYearly = expenseGroups.reduce((s, g) => s + g.yearly, 0);
  const incomeMonthly = groups.find((g) => g.title === 'Einnahmen')?.monthly ?? 0;
  const cat = new Map(categories.map((c) => [c.id, c]));

  return (
    <>
      <PageHeader
        title="Verträge & Fixkosten"
        subtitle="Alles, was regelmäßig kommt oder geht"
        actions={<button type="button" className={btnPrimary} onClick={() => setAdding(true)}><Plus size={18} /> Fixposten</button>}
      />

      {recurrings && recurrings.length === 0 && (
        <EmptyState icon={<FileText size={32} />} title="Noch keine Fixposten">
          Trage Miete, Gehalt, Versicherungen und Abos ein – sie werden automatisch gebucht und fließen in Budget und Prognose ein.
        </EmptyState>
      )}

      {groups.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-3">
          <Card><p className="text-xs text-slate-500">Fixkosten / Monat</p><p className="text-lg font-bold md:text-xl" data-testid="fixed-monthly"><Money cents={fixedMonthly} /></p></Card>
          <Card><p className="text-xs text-slate-500">Fixkosten / Jahr</p><p className="text-lg font-bold md:text-xl"><Money cents={fixedYearly} /></p></Card>
          <Card className="col-span-2 flex items-baseline justify-between md:col-span-1 md:block">
            <p className="text-xs text-slate-500">Anteil am Einkommen</p>
            <p className="text-lg font-bold md:text-xl">{incomeMonthly > 0 ? `${Math.round((fixedMonthly / incomeMonthly) * 100)} %` : '–'}</p>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        {shownGroups.map((g) => (
          <section key={g.title}>
            <div className="mb-1 flex items-baseline justify-between px-1">
              <h2 className="font-semibold">{g.title}</h2>
              <span className="text-sm text-slate-500"><Money cents={g.monthly} /> / Monat</span>
            </div>
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {g.items.map((r) => {
                const c = r.categoryId ? cat.get(r.categoryId) : undefined;
                const dl = r.contract ? nextCancellationDeadline(r.contract, today) : null;
                const soon = dl && isCancellationSoon(dl.deadline, today);
                return (
                  <li key={r.id}>
                    <Link to={`/vertraege/${r.id}`} className="flex min-h-[60px] items-center gap-3 px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <CategoryIcon icon={c?.icon ?? 'receipt'} color={c?.color ?? '#64748b'} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{r.name}</span>
                        <span className="block truncate text-xs text-slate-500">
                          <Money cents={recurringTotal(r)} /> {INTERVAL_LABEL[r.interval]}
                          {r.parts.length > 0 && ` · ${r.parts.length} Teilposten`}
                          {soon && dl && <span className="ml-1 inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400"><AlertTriangle size={12} /> bis {formatDateDE(dl.deadline)} kündbar</span>}
                        </span>
                      </span>
                      <span className="text-right">
                        <Money cents={monthlyEquivalent(r)} kind={r.kind} className="block font-semibold" />
                        <span className="text-[11px] text-slate-400">pro Monat</span>
                      </span>
                      <ChevronRight size={18} className="text-slate-300" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      <Sheet open={adding} onClose={() => setAdding(false)} title="Neuer Fixposten">
        {adding && <RecurringForm onDone={(id) => { setAdding(false); navigate(`/vertraege/${id}`); }} />}
      </Sheet>
    </>
  );
}
