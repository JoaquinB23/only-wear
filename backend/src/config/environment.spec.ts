import { validateEnvironment } from './environment';

describe('validateEnvironment', () => {
  it('does not require a production secret outside production', () => {
    expect(() =>
      validateEnvironment({ NODE_ENV: 'development' }),
    ).not.toThrow();
  });

  it.each([
    undefined,
    '',
    'CAMBIAR_JWT_SECRET',
    'cambiar-por-un-secreto-largo',
    'short-secret',
  ])('rejects an unsafe production JWT_SECRET (%s)', (JWT_SECRET) => {
    expect(() =>
      validateEnvironment({ NODE_ENV: 'production', JWT_SECRET }),
    ).toThrow('JWT_SECRET');
  });

  it('accepts a custom production secret with at least 32 characters', () => {
    expect(() =>
      validateEnvironment({
        NODE_ENV: 'production',
        JWT_SECRET: 'a-custom-production-secret-with-32-chars',
      }),
    ).not.toThrow();
  });
});
