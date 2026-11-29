import { input } from './styles';
import type { Category, Kind } from '../types';

/** Kategorie-Auswahl mit Unterkategorien eingerückt. */
export function CategorySelect({
  categories, kind, value, onChange, label = 'Kategorie', allowEmpty = true, emptyLabel = '– ohne –',
}: {
  categories: Category[];
  kind: Kind;
  value: string | null;
  onChange: (id: string | null) => void;
  label?: string;
  allowEmpty?: boolean;
  emptyLabel?: string;
}) {
  const ofKind = categories.filter((c) => c.kind === kind).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const tops = ofKind.filter((c) => !c.parentId || !ofKind.some((p) => p.id === c.parentId));
  return (
    <select aria-label={label} className={input} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)}>
      {allowEmpty && <option value="">{emptyLabel}</option>}
      {tops.map((t) => [
        <option key={t.id} value={t.id}>{t.name}</option>,
        ...ofKind.filter((c) => c.parentId === t.id).map((c) => (
          <option key={c.id} value={c.id}>{'   '}{c.name}</option>
        )),
      ])}
    </select>
  );
}
