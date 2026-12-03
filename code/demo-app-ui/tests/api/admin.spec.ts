import { expect, test } from '@playwright/test';
import {
  createClaim,
  getCsrfToken,
  openSession,
  withSession,
} from '../support/bff-client';
import { buildClaim } from '../e2e/test-data/claim-data';
import {
  claimResponseSchema,
  dashboardStatsSchema,
  problemDetailSchema,
} from './schemas';

test.describe('Admin API and authorisation', () => {
  test('admin can list all claims, including a claimant-created claim', async () => {
    const claim = await withSession('claimant', (api) =>
      createClaim(api, buildClaim()),
    );
    const admin = await openSession('admin');

    try {
      const response = await admin.get('/api/admin/claims');
      expect(response.status()).toBe(200);

      const claims = claimResponseSchema.array().parse(await response.json());
      expect(claims.some((item) => item.claimId === claim.claimId)).toBe(true);
    } finally {
      await admin.dispose();
    }
  });

  test('claimant is forbidden from the admin claims endpoint', async () => {
    const claimant = await openSession('claimant');

    try {
      const response = await claimant.get('/api/admin/claims');
      expect(response.status()).toBe(403);
      expect((await response.body()).length).toBe(0);
    } finally {
      await claimant.dispose();
    }
  });

  test(
    'a forbidden response still carries a ProblemDetail body (DEF-006)',
    {
      annotation: {
        type: 'defect',
        description:
          'Spring Security returns 403 without a body or Content-Type, although the OpenAPI contract documents a ProblemDetail payload for every error response.',
      },
    },
    async () => {
      test.fail();
      const claimant = await openSession('claimant');

      try {
        const response = await claimant.get('/api/admin/claims');
        expect(response.status()).toBe(403);
        expect(response.headers()['content-type']).toContain('application/problem+json');

        const problem = problemDetailSchema.parse(await response.json());
        expect(problem.status).toBe(403);
      } finally {
        await claimant.dispose();
      }
    },
  );

  test(
    'a different user cannot read another user’s claim (DEF-001)',
    {
      annotation: {
        type: 'defect',
        description:
          'BFF returns 500 instead of the documented 403 because ClaimsServiceAdapter wraps the downstream 403 in IllegalStateException.',
      },
    },
    async () => {
      test.fail();
      const claim = await withSession('claimant', (api) =>
        createClaim(api, buildClaim()),
      );
      const admin = await openSession('admin');

      try {
        const response = await admin.get(`/api/claims/${claim.claimId}`);

        expect(response.status()).toBe(403);
        const problem = problemDetailSchema.parse(await response.json());
        expect(problem.status).toBe(403);
      } finally {
        await admin.dispose();
      }
    },
  );

  test(
    'an invalid status transition returns 400 ProblemDetail (DEF-004)',
    {
      annotation: {
        type: 'defect',
        description:
          'The claims service throws InvalidStatusTransitionException without a handler, so the BFF returns 500 instead of the documented 400.',
      },
    },
    async () => {
      test.fail();
      const claim = await withSession('claimant', (api) =>
        createClaim(api, buildClaim()),
      );
      const admin = await openSession('admin');

      try {
        const token = await getCsrfToken(admin);
        const response = await admin.patch(
          `/api/admin/claims/${claim.claimId}/status`,
          {
            headers: { 'X-XSRF-TOKEN': token },
            data: { newStatus: 'CLOSED' },
          },
        );

        expect(response.status()).toBe(400);
        const problem = problemDetailSchema.parse(await response.json());
        expect(problem.status).toBe(400);
      } finally {
        await admin.dispose();
      }
    },
  );

  test('dashboard stats with bypassCache include a claim created after the baseline', async () => {
    const admin = await openSession('admin');

    try {
      const token = await getCsrfToken(admin);
      const flush = await admin.post('/api/admin/dashboard/flush-cache', {
        headers: { 'X-XSRF-TOKEN': token },
      });
      expect(flush.status()).toBe(204);

      const before = dashboardStatsSchema.parse(
        await (await admin.get('/api/admin/dashboard/stats?bypassCache=true')).json(),
      );

      await withSession('claimant', (api) => createClaim(api, buildClaim()));

      const after = dashboardStatsSchema.parse(
        await (await admin.get('/api/admin/dashboard/stats?bypassCache=true')).json(),
      );

      expect(after.totalClaims).toBe(before.totalClaims + 1);
    } finally {
      await admin.dispose();
    }
  });

  test(
    'dashboard statistics cache never serves a hit (DEF-003)',
    {
      annotation: {
        type: 'defect',
        description:
          'Every Redis read misses because the cached JSON cannot be deserialised into DashboardStats. ' +
          'The cache key is also never evicted when claims change, so a fixed serializer would serve stale totals.',
      },
    },
    async () => {
      test.fail();
      const admin = await openSession('admin');

      try {
        const token = await getCsrfToken(admin);
        await admin.post('/api/admin/dashboard/flush-cache', {
          headers: { 'X-XSRF-TOKEN': token },
        });

        const first = dashboardStatsSchema.parse(
          await (await admin.get('/api/admin/dashboard/stats')).json(),
        );
        const second = dashboardStatsSchema.parse(
          await (await admin.get('/api/admin/dashboard/stats')).json(),
        );

        // The first read is a miss, so it repopulates the cache.
        expect(first.cacheHit).toBe(false);
        // The second read is inside the 10-minute TTL and must be served from Redis.
        expect(second.cacheHit).toBe(true);
        expect(second.totalClaims).toBe(first.totalClaims);
      } finally {
        await admin.dispose();
      }
    },
  );
});
