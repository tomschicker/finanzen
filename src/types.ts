/** Geldbetrag in ganzen Cent. */
export type Cents = number;
/** Lokales Kalenderdatum `YYYY-MM-DD`. */
export type ISODate = string;
/** Monat `YYYY-MM`. */
export type MonthKey = string;

export interface Base {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export type Kind = 'income' | 'expense';

export type AccountType = 'checking' | 'cash' | 'savings' | 'credit' | 'broker' | 'other';
/** Wo ein Konto mitzählt: Alltag = verfügbar + Auswertungen; Sparen/Investieren = nur Vermögen; Geschäftlich = getrennt. */
export type AccountRole = 'everyday' | 'savings' | 'investment' | 'business';
export interface Account extends Base {
  name: string;
  type: AccountType;
  openingBalance: Cents;
  openingDate: ISODate;
  archived: boolean;
  /** fehlt bei alten Konten → siehe accountRole() */
  role?: AccountRole;
}

export interface Category extends Base {
  name: string;
  kind: Kind;
  icon: string;
  color: string;
  parentId: string | null;
  sortOrder: number;
}

export interface Transaction extends Base {
  date: ISODate;
  /** immer > 0, Richtung über `kind` */
  amount: Cents;
  kind: Kind | 'transfer';
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  note: string;
  recurringId: string | null;
  occurrenceDate: ISODate | null;
  partIndex: number | null;
  /** recurringId|occurrenceDate|partIndex – nur bei Fixbuchungen gesetzt */
  occurrenceKey?: string;
}

export type Interval = 'weekly' | 'monthly' | 'bimonthly' | 'quarterly' | 'semiannual' | 'yearly';
export type RecurringType = 'contract' | 'subscription' | 'insurance' | 'loan' | 'salary' | 'rent' | 'other';
export type InsuranceType = 'liability' | 'household' | 'car' | 'disability' | 'health' | 'life' | 'legal' | 'other';

export interface RecurringPart {
  name: string;
  amount: Cents;
  categoryId: string | null;
}

export interface ContractDetails {
  provider: string;
  contractNumber: string;
  minTermEnd: ISODate | null;
  notice: { value: number; unit: 'days' | 'weeks' | 'months' } | null;
  renewalMonths: number | null;
  insuranceType: InsuranceType | null;
  note: string;
}

export interface Recurring extends Base {
  name: string;
  kind: Kind;
  type: RecurringType;
  accountId: string;
  categoryId: string | null;
  interval: Interval;
  /** Anker für den Fälligkeitstag */
  startDate: ISODate;
  endDate: ISODate | null;
  /** gilt nur, wenn `parts` leer ist */
  amount: Cents;
  parts: RecurringPart[];
  contract: ContractDetails | null;
  autoBook: boolean;
  skippedDates: ISODate[];
  /** Termine bis einschließlich dieses Datums gelten als erledigt (wird beim Bearbeiten gesetzt). */
  bookedThrough?: ISODate | null;
}

export interface Budget extends Base {
  categoryId: string;
  amount: Cents;
  validFrom: MonthKey;
}

export type InvestmentType = 'etf' | 'savings' | 'fixed' | 'stocks' | 'building' | 'pension' | 'other';
export interface Investment extends Base {
  name: string;
  type: InvestmentType;
  currentValue: Cents;
  valueDate: ISODate;
  monthlyContribution: Cents;
  /** p. a. als Dezimalzahl, z. B. 0.05 */
  returns: { pessimistic: number; expected: number; optimistic: number };
  goalAmount: Cents | null;
  goalDate: ISODate | null;
  history: { date: ISODate; value: Cents }[];
}

export interface Settings {
  id: 'settings';
  defaultAccountId: string | null;
  forecastAvgMonths: number;
  lastBackupAt: number | null;
  theme: 'system' | 'light' | 'dark';
  onboardingDone: boolean;
  persistGranted: boolean | null;
}

export type DocumentKind = 'receipt' | 'invoice' | 'contract' | 'warranty' | 'other';
/** Beleg/Dokument (nur Metadaten; die Datei liegt getrennt in documentFiles). */
export interface DocumentMeta extends Base {
  name: string;
  kind: DocumentKind;
  date: ISODate;
  mime: string;
  /** Größe der gespeicherten Datei in Bytes */
  size: number;
  /** kleines Vorschaubild als data-URL, bei PDFs null */
  thumb: string | null;
  transactionId: string | null;
  recurringId: string | null;
  note: string;
}
export interface DocumentFile {
  id: string;
  data: ArrayBuffer;
}

export type TableName = 'accounts' | 'categories' | 'transactions' | 'recurrings' | 'budgets' | 'investments' | 'documents';
export interface TableTypes {
  accounts: Account;
  categories: Category;
  transactions: Transaction;
  recurrings: Recurring;
  budgets: Budget;
  investments: Investment;
  documents: DocumentMeta;
}
/** Eingabedaten für `add` – ohne Base-Felder. */
export type NewRecord<T> = Omit<T, keyof Base>;
