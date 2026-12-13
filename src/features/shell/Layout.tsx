import { NavLink, Outlet } from 'react-router-dom';
import {
  FileText, FolderOpen, LayoutDashboard, List, Menu, PieChart, Plus, Settings, TrendingUp, Wallet, type LucideIcon,
} from 'lucide-react';
import { useQuickAdd } from './context';
import { QuickAdd } from '../quickadd/QuickAdd';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const NAV: NavItem[] = [
  { to: '/', label: 'Übersicht', icon: LayoutDashboard },
  { to: '/buchungen', label: 'Buchungen', icon: List },
  { to: '/vertraege', label: 'Verträge & Fixkosten', icon: FileText },
  { to: '/budget', label: 'Budget', icon: Wallet },
  { to: '/auswertung', label: 'Auswertung', icon: PieChart },
  { to: '/planung', label: 'Planung', icon: TrendingUp },
  { to: '/dokumente', label: 'Dokumente', icon: FolderOpen },
  { to: '/einstellungen', label: 'Einstellungen', icon: Settings },
];

const MOBILE: NavItem[] = [
  { to: '/', label: 'Übersicht', icon: LayoutDashboard },
  { to: '/buchungen', label: 'Buchungen', icon: List },
  { to: '/vertraege', label: 'Verträge', icon: FileText },
  { to: '/mehr', label: 'Mehr', icon: Menu },
];

function SideBar() {
  const { open } = useQuickAdd();
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-1 border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 md:flex">
      <div className="mb-4 flex items-center gap-2 px-2 text-lg font-bold">
        <img src={`${import.meta.env.BASE_URL}icons/favicon.svg`} alt="" className="h-7 w-7" /> Finanzen
      </div>
      <button type="button" onClick={open} className="mb-3 flex min-h-[44px] items-center gap-2 rounded-xl bg-brand-700 px-3 font-semibold text-white hover:bg-brand-800">
        <Plus size={20} /> Neue Buchung <kbd className="ml-auto rounded bg-white/20 px-1.5 text-xs">N</kbd>
      </button>
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            `flex min-h-[44px] items-center gap-3 rounded-xl px-3 font-medium ${
              isActive ? 'bg-brand-50 text-brand-800 dark:bg-brand-800/30 dark:text-brand-100' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`
          }
        >
          <Icon size={20} aria-hidden /> {label}
        </NavLink>
      ))}
    </aside>
  );
}

function BottomNav() {
  const { open } = useQuickAdd();
  const items = [...MOBILE.slice(0, 2), null, ...MOBILE.slice(2)];
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:hidden" aria-label="Hauptnavigation">
      <div className="grid grid-cols-5">
        {items.map((it) =>
          it === null ? (
            <div key="fab" className="flex items-center justify-center">
              <button type="button" onClick={open} aria-label="Neue Buchung"
                className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg shadow-brand-700/30 active:scale-95">
                <Plus size={28} />
              </button>
            </div>
          ) : (
            <NavLink key={it.to} to={it.to} end={it.to === '/'}
              className={({ isActive }) => `flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${isActive ? 'text-brand-700 dark:text-brand-100' : 'text-slate-500 dark:text-slate-400'}`}>
              <it.icon size={22} aria-hidden />
              {it.label}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  );
}

export function Layout() {
  const { isOpen, close } = useQuickAdd();
  return (
    <div className="flex min-h-dvh">
      <SideBar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-safe md:px-8 md:pb-10">
        <div className="pt-4 md:pt-8">
          <Outlet />
        </div>
      </main>
      <BottomNav />
      <QuickAdd open={isOpen} onClose={close} />
    </div>
  );
}
