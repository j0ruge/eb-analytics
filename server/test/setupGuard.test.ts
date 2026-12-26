import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const loadSetup = (databaseUrl: string) => {
  vi.stubEnv('TEST_DATABASE_URL', '');
  vi.stubEnv('DATABASE_URL', databaseUrl);
  return import('./helpers/setup.js');
};

describe('test database guard', () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllEnvs());

  it.each([
    ['dev database', 'postgresql://eb:eb@localhost:5432/eb_insights'],
    ['_test only in the user', 'postgresql://eb_test:eb@localhost:5432/eb_insights'],
    ['_test only in the query', 'postgresql://eb:eb@localhost:5432/eb_insights?application_name=_test'],
    ['localhost only in the query', 'postgresql://eb:eb@prod.example.com/eb_test?application_name=localhost'],
    ['malformed URL', 'eb_insights_test'],
    ['empty URL', ''],
  ])('refuses: %s', async (_name, url) => {
    await expect(loadSetup(url)).rejects.toThrow('Refusing to run tests');
  });

  it('accepts a local database with the _test suffix', async () => {
    await expect(loadSetup('postgresql://eb:eb@localhost:5432/eb_insights_test')).resolves.toBeDefined();
  });
});
