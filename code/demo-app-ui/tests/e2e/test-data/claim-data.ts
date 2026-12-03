import { randomUUID } from 'node:crypto';
import type { ClaimInput } from '../../support/bff-client';

export function buildClaim(overrides: Partial<ClaimInput> = {}): ClaimInput {
  const suffix = randomUUID().slice(0, 8);

  return {
    incidentDate: '2026-02-15',
    incidentLocation: `12 Harbour Street, Singapore ${suffix}`,
    description: `Water damage (ref ${suffix}) to the basement caused by a burst pipe`,
    claimAmount: 1234.56,
    ...overrides,
  };
}

export function tomorrowAsIsoDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}
