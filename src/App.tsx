import { HashRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './features/shell/Layout';
import { QuickAddProvider, ToastProvider } from './features/shell/context';
import { useStartup, useTheme } from './features/shell/startup';
import MorePage from './features/shell/MorePage';
import DashboardPage from './features/dashboard/DashboardPage';
import TransactionsPage from './features/transactions/TransactionsPage';
import RecurringPage from './features/recurring/RecurringPage';
import RecurringDetail from './features/recurring/RecurringDetail';
import AccountPage from './features/accounts/AccountPage';
import DocumentsPage from './features/documents/DocumentsPage';
import BudgetPage from './features/budget/BudgetPage';
import AnalysisPage from './features/analysis/AnalysisPage';
import PlanningPage from './features/planning/PlanningPage';
import SettingsPage from './features/settings/SettingsPage';

function Shell() {
  useStartup();
  useTheme();
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="buchungen" element={<TransactionsPage />} />
        <Route path="vertraege" element={<RecurringPage />} />
        <Route path="vertraege/:id" element={<RecurringDetail />} />
        <Route path="konten/:id" element={<AccountPage />} />
        <Route path="dokumente" element={<DocumentsPage />} />
        <Route path="budget" element={<BudgetPage />} />
        <Route path="auswertung" element={<AnalysisPage />} />
        <Route path="planung" element={<PlanningPage />} />
        <Route path="einstellungen" element={<SettingsPage />} />
        <Route path="mehr" element={<MorePage />} />
        <Route path="*" element={<DashboardPage />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <HashRouter>
      <ToastProvider>
        <QuickAddProvider>
          <Shell />
        </QuickAddProvider>
      </ToastProvider>
    </HashRouter>
  );
}
