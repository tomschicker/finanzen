import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { db } from '../src/data/db';

beforeEach(async () => {
  db.close();
  await db.delete();
  await db.open();
});
afterEach(() => cleanup());
