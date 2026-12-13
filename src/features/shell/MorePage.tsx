import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { PageHeader } from '../../ui/common';
import { NAV } from './Layout';

export default function MorePage() {
  const items = NAV.filter((n) => ['/budget', '/auswertung', '/planung', '/dokumente', '/einstellungen'].includes(n.to));
  return (
    <>
      <PageHeader title="Mehr" />
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="flex min-h-[56px] items-center gap-3 px-4 font-medium">
              <Icon size={22} className="text-brand-700 dark:text-brand-100" aria-hidden />
              <span className="flex-1">{label}</span>
              <ChevronRight size={18} className="text-slate-400" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
