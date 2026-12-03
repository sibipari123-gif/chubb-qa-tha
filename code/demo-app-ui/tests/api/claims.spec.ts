import {
  expect,
  test,
  type APIRequestContext,
  request,
} from '@playwright/test';
import {
  createClaim,
  getCsrfToken,
  openSession,
  submitClaim,
} from '../support/bff-client';
import { env } from '../support/env';
import { buildClaim } from '../e2e/test-data/claim-data';
import {
  claimResponseSchema,
  claimSummaryListSchema,
  problemDetailSchema,
} from './schemas';

test.describe('Claims API', () => {
  let api: APIRequestContext;

  test.beforeEach(async () => {
    api = await openSession('claimant');
  });

  test.afterEach(async () => {
    await api.dispose();
  });

  test('submitting a valid claim returns 201 and the ClaimResponse schema', async () => {
    const input = buildClaim();
    const response = await submitClaim(api, input);

    expect(response.status()).toBe(201);

    const claim = claimResponseSchema.parse(await response.json());
    expect(claim.incidentLocation).toBe(input.incidentLocation);
    expect(claim.description).toBe(input.description);
    expect(claim.claimAmount).toBe(input.claimAmount);
    expect(claim.status).toBe('SUBMITTED');
  });

  test('listing claims returns only summary fields for the current user', async () => {
    const claim = await createClaim(api, buildClaim());
    const response = await api.get('/api/claims');

    expect(response.status()).toBe(200);

    const claims = claimSummaryListSchema.parse(await response.json());
    const created = claims.find((item) => item.claimId === claim.claimId);

    expect(created, 'the newly created claim should be listed').toBeDefined();
    expect(created?.description).toBe(claim.description);
  });

  test('getting a claim by id returns the full claim', async () => {
    const claim = await createClaim(api, buildClaim());
    const response = await api.get(`/api/claims/${claim.claimId}`);

    expect(response.status()).toBe(200);

    const body = claimResponseSchema.parse(await response.json());
    expect(body.claimId).toBe(claim.claimId);
    expect(body.userId).toBe(claim.userId);
  });

  test('a claim amount below the minimum returns 400 ProblemDetail', async () => {
    const response = await submitClaim(api, buildClaim({ claimAmount: 0 }));

    expect(response.status()).toBe(400);

    const problem = problemDetailSchema.parse(await response.json());
    expect(problem.status).toBe(400);
    expect(problem.title).toBe('Validation Error');
  });

  test('a missing incident location returns 400 ProblemDetail', async () => {
    const token = await getCsrfToken(api);
    const response = await api.post('/api/claims', {
      headers: { 'X-XSRF-TOKEN': token },
      data: {
        incidentDate: '2026-02-15',
        description: 'A valid description for a missing location test',
        claimAmount: 100,
      },
    });

    expect(response.status()).toBe(400);

    const problem = problemDetailSchema.parse(await response.json());
    expect(problem.status).toBe(400);
  });

  test('unauthenticated claim listing returns 401', async () => {
    const anonymous = await request.newContext({ baseURL: env.apiBaseURL });

    try {
      const response = await anonymous.get('/api/claims');
      expect(response.status()).toBe(401);
    } finally {
      await anonymous.dispose();
    }
  });
});
