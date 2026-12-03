/**
 * Captures the evidence committed under docs/evidence:
 *  - a narrated UI walkthrough video plus screenshots of each key screen
 *  - raw API request/response pairs for the documented and defective cases
 *
 * Usage (from code/demo-app-ui): node scripts/capture-evidence.mjs
 * Requires the SUT to be running (UI on 3001, BFF on 8090) and .env.test present.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium, request } from '@playwright/test';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const evidenceRoot = path.join(repoRoot, 'docs', 'evidence');
const apiDir = path.join(evidenceRoot, 'api');
const uiDir = path.join(evidenceRoot, 'ui');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    const [, key, raw] = match;
    if (process.env[key] === undefined) {
      process.env[key] = raw.replace(/^['"]|['"]$/g, '');
    }
  }
}

loadEnvFile(path.join(repoRoot, '.env.test'));

const baseURL = process.env.BASE_URL ?? 'http://localhost:3001';
const apiBaseURL = process.env.API_BASE_URL ?? 'http://localhost:8090';
const users = {
  admin: { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD },
  claimant: {
    email: process.env.CLAIMANT_EMAIL,
    password: process.env.CLAIMANT_PASSWORD,
  },
};

for (const [role, user] of Object.entries(users)) {
  if (!user.email || !user.password) {
    throw new Error(`Missing ${role.toUpperCase()}_EMAIL/PASSWORD in .env.test`);
  }
}

fs.mkdirSync(apiDir, { recursive: true });
fs.mkdirSync(uiDir, { recursive: true });

const summary = [];
const tag = () => Math.random().toString(16).slice(2, 10);

/** Never persist cookies or bearer tokens. */
function redactHeaders(headers) {
  const copy = { ...headers };
  if (copy['set-cookie']) {
    copy['set-cookie'] = copy['set-cookie']
      .split(/,(?=\s*[^;=]+=)/)
      .map((cookie) => `${cookie.split('=')[0].trim()}=<redacted>`)
      .join('; ');
  }
  return copy;
}

async function record(file, label, response, note = '') {
  const raw = await response.text();
  let body = raw;
  try {
    body = JSON.parse(raw);
  } catch {
    /* keep text */
  }

  const entry = {
    label,
    status: response.status(),
    headers: redactHeaders(response.headers()),
    bodyLength: raw.length,
    body,
    note,
  };

  fs.writeFileSync(path.join(apiDir, file), JSON.stringify(entry, null, 2));
  summary.push({ label, status: response.status(), note, file });
  return entry;
}

async function token(context) {
  await context.get('/api/auth/csrf');
  const state = await context.storageState();
  return state.cookies.find((cookie) => cookie.name === 'XSRF-TOKEN')?.value;
}

async function captureApiEvidence() {
  const claimant = await request.newContext({ baseURL: apiBaseURL });
  const admin = await request.newContext({ baseURL: apiBaseURL });
  const anonymous = await request.newContext({ baseURL: apiBaseURL });

  await record(
    '01-claims-unauthenticated.json',
    'GET /api/claims without a session',
    await anonymous.get('/api/claims'),
    'Expected 401 ProblemDetail.',
  );

  await record(
    '02-login-success.json',
    'POST /api/auth/login (claimant)',
    await claimant.post('/api/auth/login', { data: users.claimant }),
    'Expected 200 with the user profile; auth cookie is set.',
  );

  const list = await claimant.get('/api/claims');
  await record('03-claims-list.json', 'GET /api/claims (claimant)', list, 'Expected 200 array of claim summaries.');

  const claimTag = tag();
  const created = await claimant.post('/api/claims', {
    headers: { 'X-XSRF-TOKEN': await token(claimant) },
    data: {
      incidentDate: '2026-02-15',
      incidentLocation: `21 Marina Way, Singapore ${claimTag}`,
      description: `Kitchen flooding (ref ${claimTag}) after a pipe burst under the sink`,
      claimAmount: 1234.56,
    },
  });
  await record('04-claim-create-success.json', 'POST /api/claims (claimant)', created, 'Expected 201 ClaimResponse.');
  const claim = await created.json();

  await record(
    '05-claim-get-own.json',
    `GET /api/claims/${claim.claimId.slice(0, 8)}… (owner)`,
    await claimant.get(`/api/claims/${claim.claimId}`),
    'Expected 200 full claim.',
  );

  await record(
    '06-claim-create-invalid-amount.json',
    'POST /api/claims with claimAmount 0',
    await claimant.post('/api/claims', {
      headers: { 'X-XSRF-TOKEN': await token(claimant) },
      data: {
        incidentDate: '2026-02-15',
        incidentLocation: '21 Marina Way, Singapore',
        description: 'Amount below the documented minimum of 10',
        claimAmount: 0,
      },
    }),
    'Expected 400 ProblemDetail with title "Validation Error".',
  );

  await record(
    '07-claim-get-other-user.json',
    `GET /api/claims/${claim.claimId.slice(0, 8)}… as admin (not the owner)`,
    await admin.post('/api/auth/login', { data: users.admin }).then(() =>
      admin.get(`/api/claims/${claim.claimId}`),
    ),
    'DEF-001: expected 403 ProblemDetail, actual 500 because the downstream 403 is wrapped.',
  );

  await record(
    '08-admin-claims-forbidden.json',
    'GET /api/admin/claims as claimant',
    await claimant.get('/api/admin/claims'),
    'DEF-006: expected 403 ProblemDetail (application/problem+json), actual 403 with an empty body and no Content-Type.',
  );

  const adminClaims = await admin.get('/api/admin/claims');
  const adminBody = await adminClaims.json();
  fs.writeFileSync(
    path.join(apiDir, '09-admin-claims.json'),
    JSON.stringify(
      {
        label: 'GET /api/admin/claims (admin)',
        status: adminClaims.status(),
        count: adminBody.length,
        sample: adminBody.slice(0, 3),
        note: 'Expected 200 with every claim visible to an administrator.',
      },
      null,
      2,
    ),
  );
  summary.push({
    label: 'GET /api/admin/claims (admin)',
    status: adminClaims.status(),
    note: `Expected 200 with every claim (${adminBody.length} returned).`,
    file: '09-admin-claims.json',
  });

  await record(
    '10-status-transition-invalid.json',
    'PATCH /api/admin/claims/{id}/status SUBMITTED → CLOSED',
    await admin.patch(`/api/admin/claims/${claim.claimId}/status`, {
      headers: { 'X-XSRF-TOKEN': await token(admin) },
      data: { newStatus: 'CLOSED' },
    }),
    'DEF-004: expected 400 ProblemDetail, actual 500 on the invalid transition.',
  );

  await record(
    '11-status-transition-valid.json',
    'PATCH /api/admin/claims/{id}/status SUBMITTED → UNDER_REVIEW',
    await admin.patch(`/api/admin/claims/${claim.claimId}/status`, {
      headers: { 'X-XSRF-TOKEN': await token(admin) },
      data: { newStatus: 'UNDER_REVIEW' },
    }),
    'Expected 200 with the updated claim.',
  );

  await admin.post('/api/admin/dashboard/flush-cache', {
    headers: { 'X-XSRF-TOKEN': await token(admin) },
  });
  const firstRead = await admin.get('/api/admin/dashboard/stats');
  const first = await firstRead.json();
  const secondRead = await admin.get('/api/admin/dashboard/stats');
  const second = await secondRead.json();

  fs.writeFileSync(
    path.join(apiDir, '12-dashboard-cache-never-hits.json'),
    JSON.stringify(
      {
        label: 'Two consecutive GET /api/admin/dashboard/stats reads after a cache flush',
        status: secondRead.status(),
        firstRead: { totalClaims: first.totalClaims, cacheHit: first.cacheHit },
        secondRead: { totalClaims: second.totalClaims, cacheHit: second.cacheHit },
        note:
          'DEF-003: the first read after a flush is a miss (cacheHit=false) and the second read inside the ' +
          '10-minute TTL should be a hit. Actual cacheHit=false again because the cached JSON cannot be ' +
          'deserialised into DashboardStats (claims-service logs "LinkedHashMap cannot be cast"). No key is ' +
          'evicted when claims change either, so fixing the serializer alone would expose stale totals.',
      },
      null,
      2,
    ),
  );
  summary.push({
    label: 'Dashboard stats cache (two reads after flush)',
    status: secondRead.status(),
    note:
      `DEF-003: cacheHit first=${first.cacheHit}, second=${second.cacheHit} (expected true). ` +
      'The cache never serves a hit and is never invalidated on claim creation.',
    file: '12-dashboard-cache-never-hits.json',
  });

  for (const context of [claimant, admin, anonymous]) await context.dispose();

  const rows = summary
    .map(
      (item) =>
        `| ${item.label} | ${item.status} | ${item.note} | [${item.file}](api/${item.file}) |`,
    )
    .join('\n');

  fs.writeFileSync(
    path.join(evidenceRoot, 'api-summary.md'),
    `# API evidence\n\nCaptured by \`code/demo-app-ui/scripts/capture-evidence.mjs\`. Cookies and tokens are redacted.\n\n| Request | Status | Expected / defect | Raw evidence |\n| --- | --- | --- | --- |\n${rows}\n`,
  );
}

async function uiScreenshot(page, name) {
  await page.screenshot({ path: path.join(uiDir, name), fullPage: true });
}

async function captureUiWalkthrough() {
  const browser = await chromium.launch();
  const videoDir = path.join(evidenceRoot, 'playwright-artifacts', 'walkthrough');
  fs.mkdirSync(videoDir, { recursive: true });

  const claimantContext = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
  });
  const page = await claimantContext.newPage();

  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill(users.claimant.email);
  await page.getByLabel('Password', { exact: true }).fill(users.claimant.password);
  await page.getByRole('button', { name: 'Log In' }).click();
  await page.waitForURL(/\/claims$/);
  await page.getByRole('heading', { name: 'My Claims', level: 1 }).waitFor();
  await uiScreenshot(page, '01-claims-list.png');

  await page.getByRole('button', { name: 'View Details' }).first().click();
  await page.getByTestId('claim-detail-modal').waitFor();
  await uiScreenshot(page, '02-claim-detail-modal.png');
  await page.getByRole('button', { name: 'Close' }).click();

  const claimTag = tag();
  await page.getByRole('button', { name: 'Submit New Claim' }).click();
  await page.locator('#incidentDate').fill('2026-02-15');
  await page.locator('#incidentLocation').fill(`77 River Valley Road, Singapore ${claimTag}`);
  await page.locator('#claimAmount').fill('1234.56');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page
    .locator('#description')
    .fill(`Ceiling leak (ref ${claimTag}) damaged the study desk and carpet`);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByTestId('wizard-step-3').waitFor();
  await uiScreenshot(page, '03-claim-review.png');
  await page.getByTestId('wizard-step-3').getByRole('button', { name: 'Submit Claim' }).click();
  await page.waitForURL(/\/claims$/);
  await page.getByText(/Claim submitted successfully/).waitFor();
  await uiScreenshot(page, '04-claim-submitted.png');

  const claimantVideo = page.video();
  await claimantContext.close();
  const claimantVideoPath = await claimantVideo.path();

  const adminContext = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: videoDir, size: { width: 1280, height: 720 } },
  });
  const adminPage = await adminContext.newPage();

  await adminPage.goto('/login');
  await adminPage.getByLabel('Email', { exact: true }).fill(users.admin.email);
  await adminPage.getByLabel('Password', { exact: true }).fill(users.admin.password);
  await adminPage.getByRole('button', { name: 'Log In' }).click();
  await adminPage.waitForURL((url) => !url.pathname.startsWith('/login'));

  await adminPage.goto('/admin/claims');
  await adminPage.getByRole('heading', { name: 'Claims Management', level: 1 }).waitFor();
  await uiScreenshot(adminPage, '05-admin-claims.png');

  const freshTag = tag();
  const api = await request.newContext({ baseURL: apiBaseURL });
  await api.post('/api/auth/login', { data: users.claimant });
  await api.get('/api/auth/csrf');
  const csrf = (await api.storageState()).cookies.find((c) => c.name === 'XSRF-TOKEN')?.value;
  const created = await api.post('/api/claims', {
    headers: { 'X-XSRF-TOKEN': csrf },
    data: {
      incidentDate: '2026-02-15',
      incidentLocation: `5 Tanjong Pagar Road, Singapore ${freshTag}`,
      description: `Warehouse pallet collapse (ref ${freshTag}) damaged stock`,
      claimAmount: 4321.0,
    },
  });
  const createdClaim = await created.json();
  await api.dispose();

  // Real-time updates need Debezium/Kafka (DEF-005), so refresh the grid to pick
  // up the claim that was created directly through the API.
  await adminPage.reload();
  await adminPage.getByRole('heading', { name: 'Claims Management', level: 1 }).waitFor();

  const row = adminPage
    .getByRole('row')
    .filter({ hasText: createdClaim.claimId.substring(0, 8) });
  await row.waitFor();
  await row.getByRole('combobox').selectOption({ label: 'Under Review' });
  const dialog = adminPage.getByRole('dialog');
  await dialog.getByText('Confirm Status Change').waitFor();
  await uiScreenshot(adminPage, '06-confirm-status-change.png');
  await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  await adminPage.getByText('Claim status updated to Under Review').waitFor();
  await uiScreenshot(adminPage, '07-status-updated.png');

  const adminVideo = adminPage.video();
  await adminContext.close();
  const adminVideoPath = await adminVideo.path();
  await browser.close();

  fs.copyFileSync(claimantVideoPath, path.join(uiDir, 'walkthrough-claimant.webm'));
  fs.copyFileSync(adminVideoPath, path.join(uiDir, 'walkthrough-admin.webm'));
}

await captureApiEvidence();
if (!process.argv.includes('--api-only')) {
  await captureUiWalkthrough();
}

console.log('Evidence written to', evidenceRoot);
console.log(summary.map((row) => `${row.status}  ${row.label}`).join('\n'));
