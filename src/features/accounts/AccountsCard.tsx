import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, ChevronRight, Landmark, PiggyBank, Plus, Wallet, type LucideIcon } from 'lucide-react';
import { Card, Money } from '../../ui/common';
import { Sheet } from '../../ui/Sheet';
import { btnSecondary } from '../../ui/styles';
import { accountRole } from '../../logic/accounts';
import { accountBalance } from '../../logic/stats';
import { AccountForm, ACCOUNT_TYPE_LABEL } from './AccountForm';
import type { Account, AccountRole, Investment, Transaction } from '../../types';

const ROLE_ICON: Record<AccountRole, LucideIcon> = { everyday: Wallet, savings: PiggyBank, investment: Landmark, business: Briefcase };

const GROUPS: { id: string; title: string; roles: AccountRole[] }[] = [
  { id: 'everyday', title: 'Alltag', roles: ['everyday'] },
  { id: 'wealth', title: 'Sparen & Investieren', roles: ['savings', 'investment'] },
  { id: 'business', title: 'Geschäftlich', roles: ['business'] },
];

/** „Meine Konten“ auf der Übersicht: Kontostände nach Rolle, Vermögen und Knopf zum Hinzufügen. */
export function AccountsCard({ accounts, txs, investments, today }: { accounts: Account[]; txs: Transaction[]; investments: Investment[]; today: string }) {
  const [adding, setAdding] = useState(false);
  const active = accounts.filter((a) => !a.archived);
  const bal = (a: Account) => accountBalance(a, txs, today);
  const invTotal = investments.filter((i) => i.deletedAt === null).reduce((s, i) => s + i.currentValue, 0);
  const netWorth = active.filter((a) => accountRole(a) !== 'business').reduce((s, a) => s + bal(a), 0) + invTotal;

  return (
    <div data-testid="accounts-card" className="mb-4">
    <Card title="Meine Konten" action={
      <button type="button" className={`${btnSecondary} min-h-[36px] px-3 text-sm`} onClick={() => setAdding(true)}>
        <Plus size={16} /> Konto hinzufügen
      </button>
    }>
      <div className="grid gap-3">
        {GROUPS.map((g) => {
          const list = active.filter((a) => g.roles.includes(accountRole(a)));
          if (list.length === 0) return null;
          const sum = list.reduce((s, a) => s + bal(a), 0);
          return (
            <section key={g.id} data-testid={`accounts-group-${g.id}`}>
              <div className="mb-1 flex items-baseline justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
                <span>{g.title}</span>
                {list.length > 1 && <Money cents={sum} />}
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {list.map((a) => {
                  const Icon = ROLE_ICON[accountRole(a)];
                  return (
                    <li key={a.id}>
                      <Link to={`/konten/${a.id}`} className="flex min-h-[52px] items-center gap-3 py-1.5">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><Icon size={18} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium">{a.name}</span>
                          <span className="block truncate text-xs text-slate-500">{ACCOUNT_TYPE_LABEL[a.type]}</span>
                        </span>
                        <Money cents={bal(a)} kind="auto" signed={false} className="font-semibold" />
                        <ChevronRight size={16} className="text-slate-300" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {invTotal > 0 && (
          <Link to="/planung" className="flex items-center justify-between text-sm text-slate-500">
            <span>Anlagen (Depot & Co.)</span><Money cents={invTotal} />
          </Link>
        )}
        <div className="flex items-baseline justify-between border-t border-slate-100 pt-2 dark:border-slate-800" data-testid="net-worth">
          <span className="text-sm font-medium">Privates Vermögen</span>
          <Money cents={netWorth} kind="auto" signed={false} className="text-lg font-bold" />
        </div>
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Neues Konto">
        {adding && <AccountForm onDone={() => setAdding(false)} />}
      </Sheet>
    </Card>
    </div>
  );
}
