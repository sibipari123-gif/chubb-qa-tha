import { expect, test, type APIRequestContext, request } from '@playwright/test';
import { env } from '../support/env';
import { problemDetailSchema, userResponseSchema } from './schemas';

test.describe('Authentication API', () => {
  let api: APIRequestContext;

  test.beforeEach(async () => {
    api = await request.newContext({
      baseURL: env.apiBaseURL,
      extraHTTPHeaders: { Accept: 'application/json' },
    });
  });

  test.afterEach(async () => {
    await api.dispose();
  });

  test('valid credentials return the user profile and auth cookies', async () => {
    const response = await api.post('/api/auth/login', {
      data: env.users.claimant,
    });

    expect(response.status()).toBe(200);

    const user = userResponseSchema.parse(await response.json());
    expect(user.email).toBe(env.users.claimant.email);
    expect(user.role).toBe('CLAIMANT');

    const cookies = (await api.storageState()).cookies;
    expect(cookies.some((cookie) => cookie.name === 'access_token')).toBe(true);
    expect(cookies.some((cookie) => cookie.name === 'refresh_token')).toBe(true);
  });

  test('invalid password returns 401 with a ProblemDetail body', async () => {
    const response = await api.post('/api/auth/login', {
      data: { email: env.users.claimant.email, password: 'DefinitelyWrong123!' },
    });

    expect(response.status()).toBe(401);

    const problem = problemDetailSchema.parse(await response.json());
    expect(problem.status).toBe(401);
    expect(problem.title).toBe('Authentication Failed');
  });

  test('missing password returns 400 with a ProblemDetail body', async () => {
    const response = await api.post('/api/auth/login', {
      data: { email: env.users.claimant.email },
    });

    expect(response.status()).toBe(400);

    const problem = problemDetailSchema.parse(await response.json());
    expect(problem.status).toBe(400);
  });
});
