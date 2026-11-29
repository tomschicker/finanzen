import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BackupPanel } from '../../src/features/settings/BackupPanel';
import { getSettings } from '../../src/data/repo';
import { ensureSeeded } from '../../src/data/seed';
import { renderWithApp } from '../render';

afterEach(() => vi.restoreAllMocks());

function mockShare(result: 'abort' | 'ok') {
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true });
  Object.defineProperty(navigator, 'share', {
    configurable: true,
    value: () => (result === 'abort' ? Promise.reject(Object.assign(new Error('abgebrochen'), { name: 'AbortError' })) : Promise.resolve()),
  });
}

test('Review I7: abgebrochenes Teilen zählt nicht als Backup', async () => {
  await ensureSeeded();
  mockShare('abort');
  renderWithApp(<BackupPanel />);
  await userEvent.setup().click(await screen.findByRole('button', { name: /Backup erstellen/ }));
  await new Promise((r) => setTimeout(r, 50));
  expect((await getSettings()).lastBackupAt).toBeNull();
  expect(screen.queryByText('Backup erstellt')).toBeNull();
});

test('Review I7: erfolgreiches Teilen setzt lastBackupAt', async () => {
  await ensureSeeded();
  mockShare('ok');
  renderWithApp(<BackupPanel />);
  await userEvent.setup().click(await screen.findByRole('button', { name: /Backup erstellen/ }));
  await waitFor(async () => expect((await getSettings()).lastBackupAt).toBeGreaterThan(0));
});
