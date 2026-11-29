import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus } from 'lucide-react';
import { Card, Field } from '../../ui/common';
import { CategoryIcon, ICONS } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { btnDanger, btnGhost, btnPrimary, btnSecondary, input, segment, segmentWrap } from '../../ui/styles';
import { repo, useList } from '../../data/repo';
import { PALETTE } from '../../data/seed';
import type { Category, Kind } from '../../types';

function CategoryForm({ initial, kind, onDone }: { initial?: Category; kind: Kind; onDone: () => void }) {
  const categories = useList('categories') ?? [];
  const txs = useList('transactions') ?? [];
  const recurrings = useList('recurrings') ?? [];
  const budgets = useList('budgets') ?? [];
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? 'circle');
  const [color, setColor] = useState(initial?.color ?? PALETTE[0]);
  const [parentId, setParentId] = useState<string | null>(initial?.parentId ?? null);
  const [error, setError] = useState('');
  const k = initial?.kind ?? kind;
  const parents = categories.filter((c) => c.kind === k && !c.parentId && c.id !== initial?.id);
  const hasChildren = initial ? categories.some((c) => c.parentId === initial.id) : false;
  const usage = initial ? txs.filter((t) => t.categoryId === initial.id).length : 0;
  const otherUse = initial
    ? recurrings.filter((r) => r.categoryId === initial.id || r.parts.some((p) => p.categoryId === initial.id)).length + budgets.filter((b) => b.categoryId === initial.id).length
    : 0;

  const save = async () => {
    if (!name.trim()) return setError('Bitte einen Namen eingeben.');
    const data = { name: name.trim(), icon, color, parentId: hasChildren ? null : parentId };
    if (initial) await repo.categories.update(initial.id, data);
    else await repo.categories.add({ ...data, kind: k, sortOrder: Math.max(0, ...categories.map((c) => c.sortOrder)) + 1 });
    onDone();
  };

  const remove = async () => {
    if (!initial) return;
    const msg = usage + otherUse > 0
      ? `„${initial.name}“ archivieren? Alte Buchungen behalten die Kategorie und werden weiter ausgewertet.`
      : `„${initial.name}“ löschen?`;
    if (!window.confirm(msg)) return;
    await repo.categories.remove(initial.id);
    for (const c of categories.filter((x) => x.parentId === initial.id)) await repo.categories.update(c.id, { parentId: null });
    onDone();
  };

  return (
    <div className="grid gap-3">
      <Field label="Name"><input className={input} value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" /></Field>
      <Field label="Oberkategorie">
        <select className={input} value={parentId ?? ''} disabled={hasChildren} onChange={(e) => setParentId(e.target.value || null)} aria-label="Oberkategorie">
          <option value="">– keine (Hauptkategorie) –</option>
          {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      <div>
        <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">Farbe</span>
        <div className="flex flex-wrap gap-2">
          {PALETTE.map((c) => (
            <button key={c} type="button" onClick={() => setColor(c)} aria-label={`Farbe ${c}`} aria-pressed={color === c}
              className={`h-9 w-9 rounded-full ring-offset-2 dark:ring-offset-slate-900 ${color === c ? 'ring-2 ring-slate-900 dark:ring-white' : ''}`} style={{ backgroundColor: c }} />
          ))}
        </div>
      </div>
      <div>
        <span className="mb-1 block text-sm font-medium text-slate-600 dark:text-slate-300">Symbol</span>
        <div className="grid grid-cols-7 gap-1">
          {Object.keys(ICONS).map((i) => (
            <button key={i} type="button" onClick={() => setIcon(i)} aria-label={`Symbol ${i}`} aria-pressed={icon === i}
              className={`flex h-11 items-center justify-center rounded-xl ${icon === i ? 'bg-slate-100 ring-2 ring-brand-600 dark:bg-slate-800' : ''}`}>
              <CategoryIcon icon={i} color={color} size="sm" />
            </button>
          ))}
        </div>
      </div>
      {initial && usage + otherUse > 0 && (
        <p className="text-sm text-slate-500">
          {usage} {usage === 1 ? 'Buchung nutzt' : 'Buchungen nutzen'} diese Kategorie{otherUse > 0 ? `, dazu ${otherUse} Fixposten/Budgets` : ''}.
        </p>
      )}
      {error && <p className="text-sm font-medium text-red-600" role="alert">{error}</p>}
      <div className="flex gap-2">
        {initial && <button type="button" className={btnDanger} onClick={() => void remove()}>{usage + otherUse > 0 ? 'Archivieren' : 'Löschen'}</button>}
        <button type="button" className={`${btnPrimary} flex-1`} onClick={() => void save()}>Speichern</button>
      </div>
    </div>
  );
}

export function CategoriesEditor() {
  const categories = useList('categories') ?? [];
  const [kind, setKind] = useState<Kind>('expense');
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const ofKind = categories.filter((c) => c.kind === kind).sort((a, b) => a.sortOrder - b.sortOrder);
  const tops = ofKind.filter((c) => !c.parentId);

  const move = async (c: Category, dir: -1 | 1) => {
    const siblings = ofKind.filter((x) => x.parentId === c.parentId);
    const i = siblings.findIndex((x) => x.id === c.id);
    const other = siblings[i + dir];
    if (!other) return;
    await repo.categories.update(c.id, { sortOrder: other.sortOrder });
    await repo.categories.update(other.id, { sortOrder: c.sortOrder });
  };

  const row = (c: Category, child = false) => (
    <li key={c.id} className={`flex items-center gap-2 py-1.5 ${child ? 'pl-8' : ''}`}>
      <CategoryIcon icon={c.icon} color={c.color} size="sm" />
      <span className="flex-1 truncate text-sm font-medium">{c.name}</span>
      <button type="button" className={btnGhost} onClick={() => void move(c, -1)} aria-label={`${c.name} nach oben`}><ArrowUp size={16} /></button>
      <button type="button" className={btnGhost} onClick={() => void move(c, 1)} aria-label={`${c.name} nach unten`}><ArrowDown size={16} /></button>
      <button type="button" className={btnGhost} onClick={() => setEditing(c)} aria-label={`${c.name} bearbeiten`}><Pencil size={16} /></button>
    </li>
  );

  return (
    <Card title="Kategorien" action={<button type="button" className={btnSecondary} onClick={() => setEditing('new')}><Plus size={16} /> Neu</button>}>
      <div className={`${segmentWrap} mb-2`}>
        <button type="button" className={segment(kind === 'expense')} onClick={() => setKind('expense')}>Ausgaben</button>
        <button type="button" className={segment(kind === 'income')} onClick={() => setKind('income')}>Einnahmen</button>
      </div>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {tops.flatMap((t) => [row(t), ...ofKind.filter((c) => c.parentId === t.id).map((c) => row(c, true))])}
      </ul>
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Neue Kategorie' : 'Kategorie bearbeiten'}>
        {editing !== null && <CategoryForm initial={editing === 'new' ? undefined : editing} kind={kind} onDone={() => setEditing(null)} />}
      </Sheet>
    </Card>
  );
}
