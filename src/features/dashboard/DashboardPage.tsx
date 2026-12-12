import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, CalendarClock, Plus, Repeat } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { Card, Money, ProgressBar } from '../../ui/common';
import { CategoryIcon } from '../../ui/icons';
import { btnPrimary, btnSecondary } from '../../ui/styles';
import { useList, useSettings } from '../../data/repo';
import { addDays, formatDateDE, formatDayDE, formatMonthDE, monthKey, todayISO } from '../../logic/dates';
import { formatEUR } from '../../logic/money';
import { availableUntilMonthEnd } from '../../logic/forecast';
import { budgetStatus, hasFullMonthOfData, monthSummary, totalBalance } from '../../logic/stats';
import { isCancellationSoon, nextCancellationDeadline } from '../../logic/contract';
import { InstallHint } from '../shell/InstallHint';
import { BackupReminder } from '../shell/BackupReminder';
import { useQuickAdd } from '../shell/context';
import { upcoming } from './upcoming';
import { Onboarding } from '../settings/Onboarding';
import { AccountsCard } from '../accounts/AccountsCard';
import { accountsWithRole, personalTxs } from '../../logic/accounts';

export default function DashboardPage() {
  const accounts = useList('accounts');
  const txs = useList('transactions');
  const recurrings = useList('recurrings');
  const budgets = useList('budgets') ?? [];
  const categories = useList('categories') ?? [];
  const investments = useList('investments') ?? [];
  const settings = useSettings();
  const { open } = useQuickAdd();

  if (!accounts || !txs || !recurrings || !settings) return null;

  const today = todayISO();
  const k = monthKey(today);
  const input = { accounts, txs, recurrings, budgets, categories, investments, today, avgMonths: settings.forecastAvgMonths };
  const available = availableUntilMonthEnd(input);
  const everyday = accountsWithRole(accounts, ['everyday']);
  const ptxs = personalTxs(txs, accounts);
  const balance = totalBalance(everyday, txs, today);
  const summary = monthSummary(ptxs, k);
  const topBudgets = budgetStatus(budgets, ptxs, categories, k).sort((a, b) => b.ratio - a.ratio).slice(0, 4);
  const next = upcoming(recurrings, today, 14).slice(0, 6);
  const cancellations = recurrings
    .map((r) => ({ r, dl: r.contract ? nextCancellationDeadline(r.contract, today) : null }))
    .filter((x) => x.dl && isCancellationSoon(x.dl.deadline, today));
  const cat = new Map(categories.map((c) => [c.id, c]));
  const series = Array.from({ length: 31 }, (_, i) => {
    const d = addDays(today, (i - 30) * 3);
    return { date: d, balance: totalBalance(everyday, txs, d) / 100 };
  });
  const isEmpty = txs.length === 0 && recurrings.length === 0;

  return (
    <>
      <InstallHint />
      <BackupReminder />
      <p className="text-sm font-medium text-slate-500">{formatMonthDE(k)}</p>
      <h1 className="sr-only">Übersicht</h1>

      <section className="mb-4 mt-1 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-brand-800 p-5 text-white shadow-lg shadow-brand-800/20" data-testid="available">
        <p className="text-sm text-brand-100">Verfügbar bis Monatsende</p>
        <p className={`tabular text-4xl font-bold tracking-tight ${available < 0 ? 'text-red-200' : ''}`}>{formatEUR(available)}</p>
        {ptxs.length > 0 && !hasFullMonthOfData(ptxs, today) && (
          <p className="mt-1 text-xs text-brand-100">Schätzung – es ist noch kein vollständiger Monat erfasst, die Prognose wird mit der Zeit genauer.</p>
        )}
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-brand-100">
          <span>{everyday.length < accounts.filter((a) => !a.archived).length ? 'Alltagskonten' : 'Kontostand'} <strong className="tabular text-white">{formatEUR(balance)}</strong></span>
          <span>Ein <strong className="tabular text-white">{formatEUR(summary.income)}</strong></span>
          <span>Aus <strong className="tabular text-white">{formatEUR(summary.fixedExpense + summary.variableExpense)}</strong></span>
        </div>
        {!isEmpty && (
          <div className="-mx-5 -mb-5 mt-3 h-16">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
                <YAxis hide domain={['dataMin', 'dataMax']} />
                <Tooltip
                  formatter={(v: number) => [formatEUR(Math.round(v * 100)), 'Kontostand']}
                  labelFormatter={(_, p) => (p?.[0] ? formatDateDE(p[0].payload.date) : '')}
                  contentStyle={{ borderRadius: 12, border: 'none', color: '#0f172a' }}
                />
                <Area type="monotone" dataKey="balance" stroke="#ccfbf1" strokeWidth={2} fill="#ccfbf1" fillOpacity={0.15} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>

      {!settings.onboardingDone && <Onboarding />}

      {settings.onboardingDone && isEmpty && (
        <Card className="mb-4">
          <h2 className="mb-1 text-lg font-semibold">Leg los: Gehalt und Miete eintragen</h2>
          <p className="mb-3 text-sm text-slate-500">
            Trage zuerst deine regelmäßigen Einnahmen und Fixkosten ein. Danach erfasst du Alltagsausgaben einfach über das „+“.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/vertraege" className={btnPrimary}><Repeat size={16} /> Fixposten anlegen</Link>
            <button type="button" className={btnSecondary} onClick={open}><Plus size={16} /> Ausgabe erfassen</button>
            <Link to="/einstellungen" className={btnSecondary}>Kontostand festlegen</Link>
          </div>
        </Card>
      )}

      {settings.onboardingDone && <AccountsCard accounts={accounts} txs={txs} investments={investments} today={today} />}

      {cancellations.length > 0 && (
        <div className="mb-4 grid gap-2">
          {cancellations.map(({ r, dl }) => (
            <Link key={r.id} to={`/vertraege/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
              <AlertTriangle size={18} className="shrink-0" />
              <span className="flex-1">{`${r.name}: bis ${formatDateDE(dl!.deadline)} kündbar`}</span>
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Budgets" action={<Link to="/budget" className="text-sm font-medium text-brand-700 dark:text-brand-100">Alle</Link>}>
          {topBudgets.length === 0 ? (
            <p className="text-sm text-slate-500">Noch keine Budgets. <Link to="/budget" className="underline">Jetzt festlegen</Link></p>
          ) : (
            <ul className="grid gap-3">
              {topBudgets.map((b) => {
                const c = cat.get(b.categoryId);
                return (
                  <li key={b.categoryId}>
                    <div className="mb-1 flex items-center gap-2 text-sm">
                      <CategoryIcon icon={c?.icon ?? 'circle'} color={c?.color ?? '#94a3b8'} size="sm" />
                      <span className="flex-1 font-medium">{c?.name}</span>
                      <span className="tabular text-slate-500">{Math.round(b.ratio * 100)} %</span>
                    </div>
                    <ProgressBar ratio={b.ratio} label={c?.name} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title={<span className="flex items-center gap-2"><CalendarClock size={18} /> Demnächst fällig</span>} action={<Link to="/vertraege" className="text-sm font-medium text-brand-700 dark:text-brand-100">Alle</Link>}>
          {next.length === 0 ? (
            <p className="text-sm text-slate-500">In den nächsten 14 Tagen ist nichts fällig.</p>
          ) : (
            <ul className="grid gap-2 text-sm">
              {next.map((u) => (
                <li key={`${u.recurring.id}-${u.date}`} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 text-slate-500">{formatDayDE(u.date)}</span>
                  <Link to={`/vertraege/${u.recurring.id}`} className="flex-1 truncate font-medium">{u.recurring.name}</Link>
                  <Money cents={u.amount} kind={u.recurring.kind} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
