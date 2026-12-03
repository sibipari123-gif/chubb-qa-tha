import {
  APIRequestContext,
  APIResponse,
  expect,
  request,
} from '@playwright/test';
import { env, type Role } from './env';

export interface ClaimInput {
  incidentDate: string;
  incidentLocation: string;
  description: string;
  claimAmount: number;
}

export interface ClaimResponse extends ClaimInput {
  claimId: string;
  userId: string;
  status: 'SUBMITTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'CLOSED';
  createdAt: string;
  updatedAt: string;
}

export async function newBffContext(): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: env.apiBaseURL,
    extraHTTPHeaders: { Accept: 'application/json' },
  });
}

/**
 * Logs in through the BFF. Login is CSRF-exempt, so no token is needed here.
 */
export async function login(
  api: APIRequestContext,
  role: Role,
): Promise<APIRequestContext> {
  const response = await api.post('/api/auth/login', { data: env.users[role] });

  if (response.status() !== 200) {
    throw new Error(
      `Login failed for ${role}: HTTP ${response.status()} ${await response.text()}`,
    );
  }

  return api;
}

export async function openSession(role: Role): Promise<APIRequestContext> {
  return login(await newBffContext(), role);
}

/**
 * Runs a block with a logged-in context and always disposes it afterwards.
 */
export async function withSession<T>(
  role: Role,
  work: (api: APIRequestContext) => Promise<T>,
): Promise<T> {
  const api = await openSession(role);
  try {
    return await work(api);
  } finally {
    await api.dispose();
  }
}

/**
 * Spring Security's CookieCsrfTokenRepository only writes the XSRF-TOKEN cookie
 * after a non-exempt request loads the token, so ask /api/auth/csrf explicitly.
 */
export async function getCsrfToken(api: APIRequestContext): Promise<string> {
  const response = await api.get('/api/auth/csrf');
  expect(response.ok(), 'GET /api/auth/csrf should succeed').toBeTruthy();

  const state = await api.storageState();
  const token = state.cookies.find((cookie) => cookie.name === 'XSRF-TOKEN')?.value;

  if (!token) {
    throw new Error('XSRF-TOKEN cookie was not set by /api/auth/csrf');
  }

  return token;
}

export async function submitClaim(
  api: APIRequestContext,
  claim: ClaimInput,
): Promise<APIResponse> {
  const token = await getCsrfToken(api);

  return api.post('/api/claims', {
    headers: { 'X-XSRF-TOKEN': token },
    data: claim,
  });
}

/**
 * Creates a claim and returns the parsed response. Intended for test setup.
 */
export async function createClaim(
  api: APIRequestContext,
  claim: ClaimInput,
): Promise<ClaimResponse> {
  const response = await submitClaim(api, claim);
  const body = await response.text();

  expect(
    response.status(),
    `POST /api/claims should return 201, body: ${body}`,
  ).toBe(201);

  return JSON.parse(body) as ClaimResponse;
}
