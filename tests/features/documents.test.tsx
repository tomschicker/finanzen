import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import DocumentsPage from '../../src/features/documents/DocumentsPage';
import RecurringDetail from '../../src/features/recurring/RecurringDetail';
import TransactionsPage from '../../src/features/transactions/TransactionsPage';
import { TransactionForm } from '../../src/features/transactions/TransactionForm';
import { QuickAdd } from '../../src/features/quickadd/QuickAdd';
import { repo } from '../../src/data/repo';
import { addDocument, getDocumentData } from '../../src/data/documents';
import { ensureSeeded } from '../../src/data/seed';
import { formatDateDE, todayISO } from '../../src/logic/dates';
import { renderWithApp } from '../render';

vi.mock('../../src/logic/image', async (orig) => ({
  ...(await orig<typeof import('../../src/logic/image')>()),
  prepareFile: vi.fn(async (file: File, opts: { documentMode: boolean }) => ({
    data: new Uint8Array([opts.documentMode ? 1 : 2, 3, 4]).buffer,
    mime: file.type === 'application/pdf' ? 'application/pdf' : 'image/jpeg',
    thumb: file.type === 'application/pdf' ? null : 'data:image/jpeg;base64,AA==',
  })),
}));

const photo = () => new File([new Uint8Array([9, 9, 9])], 'IMG_0001.jpeg', { type: 'image/jpeg' });

async function seededTx() {
  await ensureSeeded();
  const [giro] = await repo.accounts.list();
  return repo.transactions.add({
    date: todayISO(), amount: 2350, kind: 'expense', accountId: giro.id, toAccountId: null, categoryId: null,
    note: 'Baumarkt', recurringId: null, occurrenceDate: null, partIndex: null,
  });
}

test('Dokument über die Dokumente-Seite hochladen, finden und öffnen', async () => {
  await ensureSeeded();
  renderWithApp(<DocumentsPage />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /Dokument aufnehmen/ }));
  await user.upload(screen.getByLabelText('Datei auswählen'), photo());
  const name = await screen.findByLabelText('Name');
  expect(name).toHaveValue(`Kassenzettel ${formatDateDE(todayISO())}`);
  await user.clear(name);
  await user.type(name, 'Bohrmaschine Garantie');
  await user.selectOptions(screen.getByLabelText('Art'), 'warranty');
  await user.click(screen.getByRole('button', { name: 'Dokument speichern' }));

  await waitFor(async () => expect(await repo.documents.list()).toHaveLength(1));
  const [doc] = await repo.documents.list();
  expect(doc).toMatchObject({ name: 'Bohrmaschine Garantie', kind: 'warranty', mime: 'image/jpeg', size: 3 });
  expect([...new Uint8Array((await getDocumentData(doc.id))!)]).toEqual([1, 3, 4]);

  expect(await screen.findByText('Bohrmaschine Garantie')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Dokumente durchsuchen'), 'xyz');
  expect(screen.queryByText('Bohrmaschine Garantie')).toBeNull();
  await user.clear(screen.getByLabelText('Dokumente durchsuchen'));
  await user.click(await screen.findByRole('button', { name: /Bohrmaschine Garantie/ }));
  expect(await screen.findByRole('img', { name: 'Bohrmaschine Garantie' })).toBeInTheDocument();
});

test('Dokumentmodus lässt sich ausschalten', async () => {
  await ensureSeeded();
  renderWithApp(<DocumentsPage />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /Dokument aufnehmen/ }));
  await user.upload(screen.getByLabelText('Datei auswählen'), photo());
  await user.click(await screen.findByLabelText(/Dokumentmodus/));
  await user.click(screen.getByRole('button', { name: 'Dokument speichern' }));
  await waitFor(async () => expect(await repo.documents.list()).toHaveLength(1));
  const [doc] = await repo.documents.list();
  expect(new Uint8Array((await getDocumentData(doc.id))!)[0]).toBe(2);
});

test('Beleg an bestehende Buchung anhängen', async () => {
  const t = await seededTx();
  renderWithApp(<TransactionForm initial={t} onDone={() => {}} />);
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /Beleg hinzufügen/ }));
  await user.upload(screen.getByLabelText('Datei auswählen'), photo());
  await user.click(await screen.findByRole('button', { name: 'Dokument speichern' }));
  await waitFor(async () => expect((await repo.documents.list())[0]?.transactionId).toBe(t.id));
  const list = await screen.findByTestId('attachments');
  expect(within(list).getByText(`Kassenzettel ${formatDateDE(todayISO())}`)).toBeInTheDocument();
});

test('Schnellerfassung: Kassenzettel fotografieren und mit der Ausgabe speichern', async () => {
  await ensureSeeded();
  renderWithApp(<QuickAdd open onClose={() => {}} />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText('Beleg fotografieren'), photo());
  expect(await screen.findByText(/Beleg bereit/)).toBeInTheDocument();
  await user.type(screen.getByLabelText('Betrag'), '23,50');
  await user.click(await screen.findByRole('button', { name: 'Lebensmittel' }));
  await waitFor(async () => expect(await repo.documents.list()).toHaveLength(1));
  const [t] = await repo.transactions.list();
  const [doc] = await repo.documents.list();
  expect(doc).toMatchObject({ transactionId: t.id, kind: 'receipt' });
});

test('Buchungsliste zeigt Büroklammer bei Belegen', async () => {
  const t = await seededTx();
  await addDocument({ name: 'Beleg', kind: 'receipt', date: todayISO(), mime: 'image/jpeg', size: 1, thumb: null, transactionId: t.id, recurringId: null, note: '' }, new Uint8Array([1]).buffer);
  renderWithApp(<TransactionsPage />);
  expect(await screen.findByLabelText('Mit Beleg')).toBeInTheDocument();
});

test('Vertrag: Dokument anhängen', async () => {
  await ensureSeeded();
  const [giro] = await repo.accounts.list();
  const r = await repo.recurrings.add({
    name: 'Handyvertrag', kind: 'expense', type: 'contract', accountId: giro.id, categoryId: null, interval: 'monthly',
    startDate: '2026-01-15', endDate: null, amount: 2999, parts: [], contract: null, autoBook: false, skippedDates: [],
  });
  renderWithApp(<Routes><Route path="/vertraege/:id" element={<RecurringDetail />} /></Routes>, { route: `/vertraege/${r.id}` });
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: /Dokument hinzufügen/ }));
  await user.upload(screen.getByLabelText('Datei auswählen'), new File([new Uint8Array([1])], 'vertrag.pdf', { type: 'application/pdf' }));
  expect(await screen.findByLabelText('Art')).toHaveValue('contract');
  await user.click(screen.getByRole('button', { name: 'Dokument speichern' }));
  await waitFor(async () => expect((await repo.documents.list())[0]).toMatchObject({ recurringId: r.id, kind: 'contract', mime: 'application/pdf' }));
});
