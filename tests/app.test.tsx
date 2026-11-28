import { render } from '@testing-library/react';
import App from '../src/App';

test('App rendert ohne Fehler', () => {
  render(<App />);
  expect(document.body).toBeInTheDocument();
});
