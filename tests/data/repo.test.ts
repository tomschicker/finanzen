import { db } from '../../src/data/db';
import { repo, getSettings, updateSettings } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';

const giro = { name: 'Giro', type: 'checking' as const, openingBalance: 0, openingDate: '2026-11-01', archived: false };

test('add setzt Base-Felder', async () => {
  const a = await repo.accounts.add(giro);
  expect(a.id).toMatch(/^[0-9a-f-]{36}$/);
  expect(a.deletedAt).toBeNull();
  expect(a.createdAt).toBeGreaterThan(0);
  expect(await repo.accounts.get(a.id)).toEqual(a);
});

test('remove ist Soft-Delete', async () => {
  const a = await repo.accounts.add(giro);
  await repo.accounts.remove(a.id);
  expect(await repo.accounts.list()).toHaveLength(0);
  expect((await db.accounts.get(a.id))?.deletedAt).not.toBeNull();
});

test('update setzt updatedAt neu', async () => {
  const a = await repo.accounts.add(giro);
  await new Promise((r) => setTimeout(r, 5));
  await repo.accounts.update(a.id, { name: 'Girokonto' });
  const b = await repo.accounts.get(a.id);
  expect(b?.name).toBe('Girokonto');
  expect(b!.updatedAt).toBeGreaterThan(a.updatedAt);
});

test('ensureSeeded ist idempotent', async () => {
  await ensureSeeded();
  await ensureSeeded();
  const cats = await repo.categories.list();
  expect(cats.filter((c) => c.name === 'Lebensmittel')).toHaveLength(1);
  expect(cats.some((c) => c.kind === 'income' && c.name === 'Gehalt')).toBe(true);
  expect(await repo.accounts.list()).toHaveLength(1);
  const s = await getSettings();
  expect(s.forecastAvgMonths).toBe(3);
  expect(s.defaultAccountId).toBe((await repo.accounts.list())[0].id);
});

test('updateSettings', async () => {
  await ensureSeeded();
  await updateSettings({ theme: 'dark' });
  expect((await getSettings()).theme).toBe('dark');
});

test('occurrenceKey ist eindeutig', async () => {
  const t = {
    date: '2026-11-01', amount: 95000, kind: 'expense' as const, accountId: 'a1', toAccountId: null, categoryId: null,
    note: 'Miete', recurringId: 'r1', occurrenceDate: '2026-11-01', partIndex: null, occurrenceKey: 'r1|2026-11-01|0',
  };
  await repo.transactions.add(t);
  await expect(repo.transactions.add(t)).rejects.toThrow();
});

test('between liefert Zeitraum ohne gelöschte', async () => {
  const base = { amount: 100, kind: 'expense' as const, accountId: 'a', toAccountId: null, categoryId: null, note: '', recurringId: null, occurrenceDate: null, partIndex: null };
  await repo.transactions.add({ ...base, date: '2026-10-31' });
  const t = await repo.transactions.add({ ...base, date: '2026-11-05' });
  await repo.transactions.add({ ...base, date: '2026-11-30' });
  const del = await repo.transactions.add({ ...base, date: '2026-11-10' });
  await repo.transactions.remove(del.id);
  const res = await repo.transactions.between('2026-11-01', '2026-11-30');
  expect(res.map((x) => x.date).sort()).toEqual(['2026-11-05', '2026-11-30']);
  expect(res.find((x) => x.id === t.id)).toBeTruthy();
});
