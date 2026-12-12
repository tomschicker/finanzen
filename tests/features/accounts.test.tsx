import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import DashboardPage from '../../src/features/dashboard/DashboardPage';
import AccountPage from '../../src/features/accounts/AccountPage';
import RecurringPage from '../../src/features/recurring/RecurringPage';
import { repo, updateSettings } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { todayISO } from '../../src/logic/dates';
import { parseBackup, importBackup, exportAll, BackupError } from '../../src/logic/backup';
import { renderWithApp } from '../render';

const n = (s: string | null) => (s ?? '').replace(/ /g, ' ');

const availableAmount = (s: string | null) => n(s).match(/Monatsende(-?[\d.]+,\d{2} €)/)?.[1];

async function setup() {
  await ensureSeeded();
  await updateSettings({ onboardingDone: true });
  const [giro] = await repo.accounts.list();
  await repo.accounts.update(giro.id, { name: 'Allgemeines Konto', openingBalance: 200000, openingDate: '2020-01-01' });
  return giro;
}

test('Übersicht: Konto über „+ Konto hinzufügen“ anlegen, Geschäftskonto zählt nicht als verfügbar', async () => {
  await setup();
  renderWithApp(<DashboardPage />);
  const user = userEvent.setup();
  const card = await screen.findByTestId('accounts-card');
  expect(within(card).getByText('Allgemeines Konto')).toBeInTheDocument();
  const before = availableAmount((await screen.findByTestId('available')).textContent);
  expect(before).toBe('2.000,00 €');

  await user.click(within(card).getByRole('button', { name: /Konto hinzufügen/ }));
  await user.type(screen.getByLabelText('Name'), 'Geschäftskonto');
  await user.click(screen.getByRole('button', { name: /Geschäftlich/ }));
  await user.type(screen.getByLabelText('Anfangsstand'), '7.000');
  await user.click(screen.getByRole('button', { name: 'Speichern' }));

  await waitFor(async () => expect((await repo.accounts.list()).find((a) => a.name === 'Geschäftskonto')?.role).toBe('business'));
  const group = await within(card).findByTestId('accounts-group-business');
  expect(within(group).getByText('Geschäftskonto')).toBeInTheDocument();
  expect(n(within(group).getByText(/7\.000,00 €/).textContent)).toContain('7.000,00 €');
  expect(availableAmount(screen.getByTestId('available').textContent)).toBe(before);
});

test('Sparkonto erscheint unter Sparen & Investieren und im Vermögen', async () => {
  await setup();
  await repo.accounts.add({ name: 'Sparkonto', type: 'savings', role: 'savings', openingBalance: 500000, openingDate: '2020-01-01', archived: false });
  renderWithApp(<DashboardPage />);
  const group = await screen.findByTestId('accounts-group-wealth');
  expect(within(group).getByText('Sparkonto')).toBeInTheDocument();
  expect(n(screen.getByTestId('net-worth').textContent)).toContain('7.000,00 €');
});

test('Kontoansicht zeigt Stand und Buchungen des Kontos', async () => {
  await setup();
  const biz = await repo.accounts.add({ name: 'Geschäftskonto', type: 'checking', role: 'business', openingBalance: 0, openingDate: '2020-01-01', archived: false });
  await repo.transactions.add({ date: todayISO(), amount: 120000, kind: 'income', accountId: biz.id, toAccountId: null, categoryId: null, note: 'Rechnung 42', recurringId: null, occurrenceDate: null, partIndex: null });
  renderWithApp(<Routes><Route path="/konten/:id" element={<AccountPage />} /></Routes>, { route: `/konten/${biz.id}` });
  expect(await screen.findByRole('heading', { level: 1, name: 'Geschäftskonto' })).toBeInTheDocument();
  expect(screen.getByText('Rechnung 42')).toBeInTheDocument();
  expect(n(screen.getByTestId('account-balance').textContent)).toContain('1.200,00 €');
  expect(screen.getByText(/Geschäftlich/)).toBeInTheDocument();
});

test('Fixposten auf dem Geschäftskonto zählen nicht zu den privaten Fixkosten', async () => {
  const giro = await setup();
  const biz = await repo.accounts.add({ name: 'Geschäftskonto', type: 'checking', role: 'business', openingBalance: 0, openingDate: '2020-01-01', archived: false });
  const base = { kind: 'expense' as const, type: 'subscription' as const, categoryId: null, interval: 'monthly' as const, startDate: '2026-01-05', endDate: null, parts: [], contract: null, autoBook: false, skippedDates: [] };
  await repo.recurrings.add({ ...base, name: 'Streaming', accountId: giro.id, amount: 1399 });
  await repo.recurrings.add({ ...base, name: 'Buchhaltungssoftware', accountId: biz.id, amount: 2500 });
  renderWithApp(<RecurringPage />);
  expect(await screen.findByText('Buchhaltungssoftware')).toBeInTheDocument();
  expect(n(screen.getByTestId('fixed-monthly').textContent)).toContain('13,99 €');
  expect(screen.getByRole('heading', { level: 2, name: 'Geschäftlich' })).toBeInTheDocument();
});

test('Backup: unbekannte Kontorolle wird abgelehnt', async () => {
  await setup();
  const file = await exportAll();
  file.data.accounts = [{ ...(file.data.accounts[0] as object), role: 'quatsch' }];
  await expect(importBackup(parseBackup(JSON.stringify(file)), 'replace')).rejects.toThrow(BackupError);
});
