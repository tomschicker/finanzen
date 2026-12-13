import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuickAdd } from '../../src/features/quickadd/QuickAdd';
import { repo } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { addDays, todayISO } from '../../src/logic/dates';
import { recognizeText } from '../../src/logic/ocr';
import { renderWithApp } from '../render';

vi.mock('../../src/logic/image', async (orig) => ({
  ...(await orig<typeof import('../../src/logic/image')>()),
  prepareFile: vi.fn(async () => ({ data: new Uint8Array([1, 2]).buffer, mime: 'image/jpeg', thumb: 'data:image/jpeg;base64,AA==' })),
}));
vi.mock('../../src/logic/ocr', () => ({ recognizeText: vi.fn() }));

const photo = () => new File([new Uint8Array([9])], 'bon.jpg', { type: 'image/jpeg' });
const n = (s: string | null) => (s ?? '').replace(/\u00a0/g, ' ');

afterEach(() => vi.mocked(recognizeText).mockReset());

test('Betrag, Datum und Geschäft werden vom Kassenzettel übernommen', async () => {
  const yesterday = addDays(todayISO(), -1);
  const [y, m, d] = yesterday.split('-');
  vi.mocked(recognizeText).mockResolvedValue(`EDEKA Center\nSUMME EUR 23,47\n${d}.${m}.${y} 10:12`);
  await ensureSeeded();
  renderWithApp(<QuickAdd open onClose={() => {}} />);
  const user = userEvent.setup();
  await user.upload(screen.getByLabelText('Beleg fotografieren'), photo());

  await waitFor(() => expect(screen.getByLabelText('Betrag')).toHaveValue('23,47'));
  expect(n(screen.getByTestId('scan-status').textContent)).toMatch(/Erkannt: 23,47 €.*EDEKA Center.*bitte prüfen/);
  expect(screen.getByLabelText('Notiz')).toHaveValue('EDEKA Center');

  await user.click(screen.getByRole('button', { name: 'Lebensmittel' }));
  await waitFor(async () => expect(await repo.transactions.list()).toHaveLength(1));
  const [t] = await repo.transactions.list();
  expect(t).toMatchObject({ amount: 2347, date: yesterday, note: 'EDEKA Center' });
  await waitFor(async () => expect((await repo.documents.list())[0]?.transactionId).toBe(t.id));
});

test('Schon eingetippter Betrag wird nicht überschrieben', async () => {
  vi.mocked(recognizeText).mockResolvedValue('Laden\nSumme 99,99');
  await ensureSeeded();
  renderWithApp(<QuickAdd open onClose={() => {}} />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Betrag'), '5');
  await user.upload(screen.getByLabelText('Beleg fotografieren'), photo());
  await waitFor(() => expect(screen.getByTestId('scan-status')).toHaveTextContent(/99,99/));
  expect(screen.getByLabelText('Betrag')).toHaveValue('5');
});

test('Kein Betrag erkannt: Hinweis, Beleg bleibt trotzdem dran', async () => {
  vi.mocked(recognizeText).mockResolvedValue('~~~');
  await ensureSeeded();
  renderWithApp(<QuickAdd open onClose={() => {}} />);
  await userEvent.setup().upload(screen.getByLabelText('Beleg fotografieren'), photo());
  expect(await screen.findByText(/Kein Betrag erkannt/)).toBeInTheDocument();
  expect(screen.getByText(/Beleg bereit/)).toBeInTheDocument();
});

test('Texterkennung nicht verfügbar: Beleg bleibt dran, Hinweis', async () => {
  vi.mocked(recognizeText).mockRejectedValue(new Error('offline'));
  await ensureSeeded();
  renderWithApp(<QuickAdd open onClose={() => {}} />);
  await userEvent.setup().upload(screen.getByLabelText('Beleg fotografieren'), photo());
  expect(await screen.findByText(/konnte nicht gelesen werden/)).toBeInTheDocument();
  expect(screen.getByText(/Beleg bereit/)).toBeInTheDocument();
});
