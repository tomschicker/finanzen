import type { Account, AccountRole, Recurring, Transaction } from '../types';

export const ROLE_LABEL: Record<AccountRole, string> = {
  everyday: 'Alltag',
  savings: 'Sparen',
  investment: 'Investieren',
  business: 'Geschäftlich',
};

export const ROLE_HINT: Record<AccountRole, string> = {
  everyday: 'zählt als verfügbar und in Budget & Auswertungen',
  savings: 'zählt nur zum Vermögen',
  investment: 'zählt nur zum Vermögen (z. B. Depot-Verrechnungskonto)',
  business: 'komplett getrennt von deinen privaten Finanzen',
};

/** Rolle eines Kontos; alte Konten ohne Rolle werden aus der Art abgeleitet. */
export function accountRole(a: Pick<Account, 'role' | 'type'>): AccountRole {
  if (a.role) return a.role;
  if (a.type === 'savings') return 'savings';
  if (a.type === 'broker') return 'investment';
  return 'everyday';
}

export function accountsWithRole(accounts: Account[], roles: AccountRole[]): Account[] {
  return accounts.filter((a) => roles.includes(accountRole(a)));
}

/** Rolle des Kontos mit dieser ID; unbekannte Konten gelten als Alltag. */
function roleOf(accounts: Account[], id: string): AccountRole {
  const a = accounts.find((x) => x.id === id);
  return a ? accountRole(a) : 'everyday';
}

/** Buchungen für private Auswertungen, Budget und Durchschnitte: nur Alltagskonten. */
export function personalTxs(txs: Transaction[], accounts: Account[]): Transaction[] {
  return txs.filter((t) => roleOf(accounts, t.accountId) === 'everyday');
}

/** Fixposten, die den verfügbaren Betrag betreffen: nur auf Alltagskonten. */
export function personalRecurrings(rs: Recurring[], accounts: Account[]): Recurring[] {
  return rs.filter((r) => roleOf(accounts, r.accountId) === 'everyday');
}

export function recurringsOnRoles(rs: Recurring[], accounts: Account[], roles: AccountRole[]): Recurring[] {
  return rs.filter((r) => roles.includes(roleOf(accounts, r.accountId)));
}
