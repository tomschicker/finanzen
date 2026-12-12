import { useState } from 'react';
import { PieChart as PieIcon } from 'lucide-react';
import { Card, EmptyState, Money, PageHeader } from '../../ui/common';
import { CategorySelect } from '../../ui/CategorySelect';
import { useList } from '../../data/repo';
import { addMonthsKey, formatMonthShortDE, monthKey, monthRange, todayISO } from '../../logic/dates';
import { cashflowByMonth, rangeSummary, spendingByCategory } from '../../logic/stats';
import { formatEUR } from '../../logic/money';
import { personalTxs } from '../../logic/accounts';
import { PeriodPicker, periodFor, type Period } from './PeriodPicker';
import { waterfallSteps } from './waterfall';
import { CashflowWaterfall, CategoryDonut, CategoryTrend, IncomeExpenseBars } from './charts';

export default function AnalysisPage() {
  const today = todayISO();
  const [period, setPeriod] = useState<Period>(periodFor('month', today));
  const [trendCat, setTrendCat] = useState<string | null>(null);
  const allTxs = useList('transactions');
  const accounts = useList('accounts');
  const categories = useList('categories') ?? [];

  if (!allTxs || !accounts) return null;
  // Private Auswertung: nur Alltagskonten (Spar-, Investment- und Geschäftskonten getrennt).
  const txs = personalTxs(allTxs, accounts);

  const summary = rangeSummary(txs, period.from, period.to);
  const expenses = summary.fixedExpense + summary.variableExpense;
  const savingsRate = summary.income > 0 ? Math.round((summary.net / summary.income) * 100) : null;

  const rowsFor = (parent: string | null) => {
    if (!parent) return spendingByCategory(txs, categories, period.from, period.to, true);
    const childIds = new Set([parent, ...categories.filter((c) => c.parentId === parent).map((c) => c.id)]);
    return spendingByCategory(txs.filter((t) => t.categoryId && childIds.has(t.categoryId)), categories, period.from, period.to, false);
  };
  const variableByCat = spendingByCategory(txs, categories, period.from, period.to, true, true);
  const steps = waterfallSteps(summary, variableByCat, categories);

  const endK = monthKey(period.to < today ? period.to : today);
  const months = cashflowByMonth(txs, addMonthsKey(endK, -11), endK);

  const topCat = trendCat ?? variableByCat.find((r) => r.categoryId)?.categoryId ?? null;
  const trendCategory = categories.find((c) => c.id === topCat);
  const trendIds = new Set([topCat, ...categories.filter((c) => c.parentId === topCat).map((c) => c.id)]);
  const trend = Array.from({ length: 12 }, (_, i) => {
    const k = addMonthsKey(endK, i - 11);
    const { from, to } = monthRange(k);
    const amount = txs.filter((t) => t.deletedAt === null && t.kind === 'expense' && t.date >= from && t.date <= to && trendIds.has(t.categoryId))
      .reduce((s, t) => s + t.amount, 0);
    return { label: formatMonthShortDE(k), amount: amount / 100, cents: amount };
  });
  const last = trend[11].cents;
  const prev = trend[10].cents;
  const avg3 = Math.round((trend[8].cents + trend[9].cents + trend[10].cents) / 3);

  return (
    <>
      <PageHeader title="Auswertung" />
      <div className="mb-4"><PeriodPicker value={period} onChange={setPeriod} today={today} /></div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        <Card><p className="text-xs text-slate-500">Einnahmen</p><p className="text-lg font-bold"><Money cents={summary.income} kind="income" signed={false} /></p></Card>
        <Card><p className="text-xs text-slate-500">Ausgaben</p><p className="text-lg font-bold"><Money cents={expenses} /></p></Card>
        <Card><p className="text-xs text-slate-500">Überschuss</p><p className="text-lg font-bold"><Money cents={summary.net} kind="auto" /></p></Card>
        <Card><p className="text-xs text-slate-500">Sparquote</p><p className="text-lg font-bold">{savingsRate === null ? '–' : `${savingsRate} %`}</p></Card>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <Card title="Ausgaben nach Kategorie">
          {expenses === 0 ? (
            <EmptyState icon={<PieIcon size={28} />} title="Noch keine Ausgaben in diesem Zeitraum" />
          ) : (
            <CategoryDonut key={`${period.from}-${period.to}`} rows={rowsFor} categories={categories} />
          )}
        </Card>

        <Card title="Cashflow im Zeitraum">
          <p className="mb-2 text-sm text-slate-500">
            Von {formatEUR(summary.income)} Einnahmen gehen {formatEUR(summary.fixedExpense)} an Fixkosten und {formatEUR(summary.variableExpense)} an
            variable Ausgaben – es bleiben <strong className={summary.net < 0 ? 'text-red-600' : 'text-emerald-600'}>{formatEUR(summary.net)}</strong>.
          </p>
          {summary.income + expenses > 0 && <CashflowWaterfall steps={steps} />}
        </Card>

        <Card title="Einnahmen und Ausgaben (12 Monate)">
          <IncomeExpenseBars months={months} />
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />Einnahmen</span>
            <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />Ausgaben</span>
            <span className="flex items-center gap-1"><span className="h-0.5 w-3 bg-blue-600" />Sparquote</span>
          </div>
        </Card>

        <Card title="Kategorie im Verlauf" action={
          <div className="w-48"><CategorySelect categories={categories} kind="expense" value={topCat} onChange={setTrendCat} label="Kategorie für Verlauf" allowEmpty={false} /></div>
        }>
          {trendCategory ? (
            <>
              <CategoryTrend data={trend} color={trendCategory.color} />
              <p className="mt-2 text-sm text-slate-500">
                {formatMonthShortDE(endK)}: <strong>{formatEUR(last)}</strong>
                {prev > 0 && <> · {last >= prev ? '+' : ''}{Math.round(((last - prev) / prev) * 100)} % zum Vormonat</>}
                {avg3 > 0 && <> · Ø 3 Monate {formatEUR(avg3)}</>}
              </p>
            </>
          ) : <p className="text-sm text-slate-500">Wähle eine Kategorie.</p>}
        </Card>
      </div>
    </>
  );
}
