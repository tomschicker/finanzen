import { monthlyEquivalent, yearlyEquivalent } from '../../logic/recurrence';
import type { Cents, InsuranceType, Recurring, RecurringType } from '../../types';

export const TYPE_LABEL: Record<RecurringType, string> = {
  insurance: 'Versicherung',
  subscription: 'Abo',
  contract: 'Vertrag',
  rent: 'Wohnen / Miete',
  loan: 'Kredit',
  salary: 'Gehalt',
  other: 'Sonstiges',
};

export const INSURANCE_LABEL: Record<InsuranceType, string> = {
  liability: 'Haftpflicht',
  household: 'Hausrat',
  car: 'Kfz',
  disability: 'Berufsunfähigkeit',
  health: 'Kranken-Zusatz',
  life: 'Leben',
  legal: 'Rechtsschutz',
  other: 'Sonstige',
};

const GROUPS: { title: string; match: (r: Recurring) => boolean }[] = [
  { title: 'Versicherungen', match: (r) => r.kind === 'expense' && r.type === 'insurance' },
  { title: 'Abos', match: (r) => r.kind === 'expense' && r.type === 'subscription' },
  { title: 'Verträge', match: (r) => r.kind === 'expense' && r.type === 'contract' },
  { title: 'Wohnen', match: (r) => r.kind === 'expense' && r.type === 'rent' },
  { title: 'Kredite', match: (r) => r.kind === 'expense' && r.type === 'loan' },
  { title: 'Sonstiges', match: (r) => r.kind === 'expense' && (r.type === 'other' || r.type === 'salary') },
  { title: 'Einnahmen', match: (r) => r.kind === 'income' },
];

export interface RecurringGroup {
  title: string;
  items: Recurring[];
  monthly: Cents;
  yearly: Cents;
}

/** Gruppiert aktive Fixposten und summiert sie auf Monat und Jahr. */
export function groupRecurring(rs: Recurring[]): RecurringGroup[] {
  const live = rs.filter((r) => r.deletedAt === null);
  return GROUPS.map(({ title, match }) => {
    const items = live.filter(match).sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a) || a.name.localeCompare(b.name));
    return {
      title,
      items,
      monthly: items.reduce((s, r) => s + monthlyEquivalent(r), 0),
      yearly: items.reduce((s, r) => s + yearlyEquivalent(r), 0),
    };
  }).filter((g) => g.items.length > 0);
}
