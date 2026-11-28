import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { QuickAddProvider, ToastProvider } from '../src/features/shell/context';

/** Rendert eine Komponente mit Router-, Toast- und Schnellerfassungs-Kontext. */
export function renderWithApp(ui: ReactNode, { route = '/' }: { route?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <QuickAddProvider>{ui}</QuickAddProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}
