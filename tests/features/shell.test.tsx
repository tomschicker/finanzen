import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../../src/App';
import { InstallHint } from '../../src/features/shell/InstallHint';
import { needsBackupReminder } from '../../src/features/shell/BackupReminder';
import { isIOS, isStandalone } from '../../src/features/shell/platform';

function mockUA(ua: string) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(ua);
}
function mockStandalone(on: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({
    matches: on && q.includes('standalone'), media: q, onchange: null,
    addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  }));
}
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

afterEach(() => vi.restoreAllMocks());

test('Plattform-Erkennung', () => {
  mockUA(IPHONE);
  mockStandalone(false);
  expect(isIOS()).toBe(true);
  expect(isStandalone()).toBe(false);
});

test('InstallHint erscheint auf iOS im Safari-Tab', () => {
  mockUA(IPHONE);
  mockStandalone(false);
  render(<InstallHint />);
  expect(screen.getByText(/Zum Home-Bildschirm/)).toBeInTheDocument();
});

test('InstallHint fehlt in installierter App', () => {
  mockUA(IPHONE);
  mockStandalone(true);
  render(<InstallHint />);
  expect(screen.queryByText(/Zum Home-Bildschirm/)).toBeNull();
});

test('InstallHint fehlt am Windows-PC', () => {
  mockUA('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0');
  mockStandalone(false);
  render(<InstallHint />);
  expect(screen.queryByText(/Zum Home-Bildschirm/)).toBeNull();
});

test('BackupReminder nach 14 Tagen', () => {
  const now = Date.UTC(2026, 10, 28);
  const day = 86_400_000;
  expect(needsBackupReminder(now - 15 * day, true, now)).toBe(true);
  expect(needsBackupReminder(now - 13 * day, true, now)).toBe(false);
  expect(needsBackupReminder(null, true, now)).toBe(true);
  expect(needsBackupReminder(null, false, now)).toBe(false);
});

test('Navigation wechselt Ansicht', async () => {
  window.location.hash = '#/';
  render(<App />);
  const user = userEvent.setup();
  await user.click((await screen.findAllByRole('link', { name: /Buchungen/ }))[0]);
  expect(await screen.findByRole('heading', { level: 1, name: 'Buchungen' })).toBeInTheDocument();
  await user.click(screen.getAllByRole('link', { name: /Einstellungen/ })[0]);
  expect(await screen.findByRole('heading', { level: 1, name: 'Einstellungen' })).toBeInTheDocument();
});
