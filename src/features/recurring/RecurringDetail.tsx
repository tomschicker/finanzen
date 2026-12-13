import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Pencil, SkipForward, Trash2 } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { Card, EmptyState, Money, PageHeader } from '../../ui/common';
import { Sheet } from '../../ui/Sheet';
import { btnDanger, btnGhost, btnSecondary } from '../../ui/styles';
import { repo, useList } from '../../data/repo';
import { PALETTE } from '../../data/seed';
import { formatDateDE, todayISO } from '../../logic/dates';
import { INTERVAL_LABEL, monthlyEquivalent, nextOccurrence, recurringTotal, yearlyEquivalent } from '../../logic/recurrence';
import { isCancellationSoon, nextCancellationDeadline } from '../../logic/contract';
import { skipOccurrence } from '../../logic/booking';
import { INSURANCE_LABEL, TYPE_LABEL } from './groupRecurring';
import { RecurringForm } from './RecurringForm';
import { AttachmentList } from '../documents/AttachmentList';
import type { ISODate, Recurring } from '../../types';

function upcomingDates(r: Recurring, from: ISODate, n: number): ISODate[] {
  const out: ISODate[] = [];
  let cursor = from;
  while (out.length < n) {
    const d = nextOccurrence(r, cursor);
    if (!d) break;
    if (!r.skippedDates.includes(d)) out.push(d);
    cursor = d;
  }
  return out;
}

export default function RecurringDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const recurrings = useList('recurrings');
  const txs = useList('transactions') ?? [];
  const categories = useList('categories') ?? [];
  const [editing, setEditing] = useState(false);

  if (!recurrings) return null;
  const r = recurrings.find((x) => x.id === id);
  if (!r) {
    return (
      <>
        <PageHeader title="Nicht gefunden" />
        <EmptyState title="Dieser Fixposten existiert nicht mehr."><Link to="/vertraege" className="underline">Zur Übersicht</Link></EmptyState>
      </>
    );
  }

  const today = todayISO();
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const next = upcomingDates(r, today, 3);
  const history = txs.filter((t) => t.recurringId === r.id).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12);
  const deadline = r.contract ? nextCancellationDeadline(r.contract, today) : null;
  const soon = deadline ? isCancellationSoon(deadline.deadline, today) : false;
  const total = recurringTotal(r);

  const remove = async () => {
    if (!window.confirm(`„${r.name}“ löschen? Bereits gebuchte Termine bleiben erhalten.`)) return;
    await repo.recurrings.remove(r.id);
    navigate('/vertraege');
  };

  return (
    <>
      <Link to="/vertraege" className={`${btnGhost} -ml-3 mb-2`}><ArrowLeft size={18} /> Verträge & Fixkosten</Link>
      <PageHeader
        title={r.name}
        subtitle={`${TYPE_LABEL[r.type]}${r.contract?.insuranceType ? ` · ${INSURANCE_LABEL[r.contract.insuranceType]}` : ''} · ${INTERVAL_LABEL[r.interval]}${r.endDate ? ` · endet ${formatDateDE(r.endDate)}` : ''}`}
        actions={
          <>
            <button type="button" className={btnSecondary} onClick={() => setEditing(true)}><Pencil size={16} /> Bearbeiten</button>
            <button type="button" className={btnDanger} onClick={remove} aria-label="Fixposten löschen"><Trash2 size={16} /></button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card title="Kosten">
          <dl className="grid grid-cols-3 gap-2 text-center">
            <div><dt className="text-xs text-slate-500">pro Termin</dt><dd className="text-lg font-bold"><Money cents={total} /></dd></div>
            <div><dt className="text-xs text-slate-500">pro Monat</dt><dd className="text-lg font-bold"><Money cents={monthlyEquivalent(r)} /></dd></div>
            <div><dt className="text-xs text-slate-500">pro Jahr</dt><dd className="text-lg font-bold" data-testid="yearly"><Money cents={yearlyEquivalent(r)} /></dd></div>
          </dl>
        </Card>

        <Card title="Nächste Termine">
          {next.length === 0 ? <p className="text-sm text-slate-500">Keine weiteren Termine.</p> : (
            <ul className="grid gap-1 text-sm">
              {next.map((d) => <li key={d} className="flex justify-between"><span>{formatDateDE(d)}</span><Money cents={total} kind={r.kind} /></li>)}
            </ul>
          )}
          {next[0] && (
            <button type="button" className={`${btnGhost} mt-2 -ml-3 text-sm`} onClick={() => void skipOccurrence(r.id, next[0])}>
              <SkipForward size={16} /> Nächsten Termin auslassen ({formatDateDE(next[0])})
            </button>
          )}
          {!r.autoBook && <p className="mt-2 text-xs text-slate-500">Wird nicht automatisch gebucht.</p>}
        </Card>

        {r.parts.length > 0 && (
          <Card title="Aufschlüsselung">
            <div className="flex items-center gap-4">
              <div className="h-28 w-28 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={r.parts} dataKey="amount" nameKey="name" innerRadius="60%" outerRadius="100%" stroke="none" isAnimationActive={false}>
                      {r.parts.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="grid flex-1 gap-1 text-sm">
                {r.parts.map((p, i) => (
                  <li key={i} className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: PALETTE[i % PALETTE.length] }} />
                      <span className="truncate">{p.name}{p.categoryId && <span className="text-slate-400"> · {catName.get(p.categoryId)}</span>}</span>
                    </span>
                    <Money cents={p.amount} />
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        )}

        {r.contract && (
          <Card title="Vertrag & Kündigung">
            {deadline ? (
              <div className={`mb-3 flex items-center gap-2 rounded-xl p-3 text-sm font-medium ${soon ? 'bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-200' : 'bg-slate-50 dark:bg-slate-800'}`}>
                {soon && <AlertTriangle size={18} />}
                <span>{`bis ${formatDateDE(deadline.deadline)} kündbar`}</span>
                <span className="font-normal text-slate-500">(zum {formatDateDE(deadline.termEnd)})</span>
              </div>
            ) : (
              <p className="mb-3 text-sm text-slate-500">Für eine Kündigungsfrist bitte Mindestlaufzeit und Frist angeben.</p>
            )}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {r.contract.provider && <><dt className="text-slate-500">Anbieter</dt><dd>{r.contract.provider}</dd></>}
              {r.contract.contractNumber && <><dt className="text-slate-500">Nummer</dt><dd>{r.contract.contractNumber}</dd></>}
              {r.contract.minTermEnd && <><dt className="text-slate-500">Mindestlaufzeit</dt><dd>bis {formatDateDE(r.contract.minTermEnd)}</dd></>}
              {r.contract.notice && <><dt className="text-slate-500">Frist</dt><dd>{r.contract.notice.value} {{ days: 'Tage', weeks: 'Wochen', months: 'Monate' }[r.contract.notice.unit]}</dd></>}
              {r.contract.renewalMonths && <><dt className="text-slate-500">Verlängerung</dt><dd>um {r.contract.renewalMonths} Monate</dd></>}
            </dl>
            {r.contract.note && <p className="mt-2 whitespace-pre-wrap text-sm">{r.contract.note}</p>}
          </Card>
        )}

        <Card title="Dokumente" className="md:col-span-2">
          <AttachmentList recurringId={r.id} defaultKind={r.type === 'insurance' || r.type === 'contract' || r.type === 'subscription' ? 'contract' : 'invoice'} label="Dokument hinzufügen" />
        </Card>

        <Card title="Buchungen" className="md:col-span-2">
          {history.length === 0 ? <p className="text-sm text-slate-500">Noch keine Buchungen.</p> : (
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {history.map((t) => (
                <li key={t.id} className="flex justify-between py-2">
                  <span>{formatDateDE(t.date)}{t.partIndex !== null && <span className="text-slate-400"> · {r.parts[t.partIndex]?.name}</span>}</span>
                  <Money cents={t.amount} kind={t.kind} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Fixposten bearbeiten">
        {editing && <RecurringForm initial={r} onDone={() => setEditing(false)} />}
      </Sheet>
    </>
  );
}
