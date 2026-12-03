# Test Cases

Template fields: ID, title, priority, type, preconditions, steps, expected result, automation reference. Shared test data is listed below; case-specific values are stated in the steps.

## Test data

| Key | Value |
|---|---|
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Demo admin from `.env.test` (realm default `admin@demo.com` / `Admin123!`) |
| `CLAIMANT_EMAIL` / `CLAIMANT_PASSWORD` | Demo claimant from `.env.test` (realm default `claimant@demo.com` / `Claimant123!`) |
| Valid claim | Incident date `2026-02-15`, location `12 Harbour Street, Singapore <unique>`, description `Water damage (ref <unique>) to the basement caused by a burst pipe`, amount `1234.56` |
| Future date | Today + 1 day, generated at runtime |
| Invalid amount | `0` |
| Short description | `Too short` (9 characters) |
| Invalid transition | `SUBMITTED → CLOSED` |

## UI test cases

| ID | Title | Priority | Type | Preconditions | Steps | Expected result | Automation |
|---|---|---|---|---|---|---|---|
| TC-UI-01 | Claimant logs in with valid credentials | P0 | Positive | Stack running; claimant exists | 1. Open `/login`.<br>2. Enter claimant email and password.<br>3. Click **Log In**. | Redirect to `/claims`; **My Claims** heading visible; auth cookies set. | `tests/e2e/specs/login.spec.ts` |
| TC-UI-02 | Login with invalid password is rejected | P0 | Negative | Stack running | 1. Open `/login`.<br>2. Enter valid email and `DefinitelyWrong123!`.<br>3. Click **Log In**. | Error `Invalid email or password`; user stays on `/login`; no auth cookie. | `tests/e2e/specs/login.spec.ts` |
| TC-UI-03 | Anonymous user is redirected from a protected route | P0 | Negative | No auth cookies | 1. Navigate directly to `/claims`. | Redirect to `/login`; login form visible. | `tests/e2e/specs/access-control.spec.ts` |
| TC-UI-04 | Claimant cannot open the admin claims page | P0 | Negative | Logged in as claimant | 1. Navigate directly to `/admin/claims`. | User is returned to `/claims`; **Claims Management** heading is not rendered. | `tests/e2e/specs/access-control.spec.ts` |
| TC-UI-05 | Claimant submits a valid claim through the wizard | P0 | Positive | Logged in as claimant | 1. Open `/claims`.<br>2. Click **Submit New Claim**.<br>3. Complete incident date, location and amount.<br>4. Click **Next**.<br>5. Enter a description of at least 10 characters.<br>6. Click **Next**.<br>7. Review and click **Submit Claim**. | Redirect to `/claims`; success toast includes the claim ID; the new claim is listed with status **Submitted**. | `tests/e2e/specs/claim-submission.spec.ts` |
| TC-UI-06 | Wizard rejects a future incident date | P1 | Negative | Logged in as claimant | 1. Open `/claims/new`.<br>2. Set incident date to tomorrow.<br>3. Fill location and amount. | Error `Incident date cannot be in the future`; **Next** disabled. | `tests/e2e/specs/claim-submission.spec.ts` |
| TC-UI-07 | Wizard rejects a too-short description | P1 | Negative | Logged in as claimant | 1. Advance to step 2.<br>2. Enter `Too short`. | Error `Description must be at least 10 characters`; **Next** disabled. | `tests/e2e/specs/claim-submission.spec.ts` |
| TC-UI-08 | Claimant views full details of an existing claim | P1 | Positive | Claim created for the claimant | 1. Open `/claims`.<br>2. Locate the claim row.<br>3. Click **View Details**. | Modal shows claim ID, status **Submitted**, incident date, location, description, amount and timestamps. | `tests/e2e/specs/claims-list.spec.ts` |
| TC-UI-09 | Admin changes a claim from Submitted to Under Review | P0 | Positive | Claim exists with status `SUBMITTED`; logged in as admin | 1. Open `/admin/claims`.<br>2. Locate the claim row.<br>3. Select **Under Review** in the status dropdown.<br>4. Confirm the dialog. | Toast `Claim status updated to Under Review`; row badge changes to **Under Review**. | `tests/e2e/specs/admin-claims.spec.ts` |
| TC-UI-10 | Claim detail modal closes on Close | P2 | Positive | Claim exists | 1. Open claim details.<br>2. Click **Close**. | Modal is removed from the DOM; claims list remains visible. | `tests/e2e/specs/claims-list.spec.ts` (same test as TC-UI-08) |

## API test cases

| ID | Title | Priority | Type | Preconditions | Steps | Expected result | Automation |
|---|---|---|---|---|---|---|---|
| TC-API-01 | Login returns user profile and cookies | P0 | Positive | BFF healthy | POST `/api/auth/login` with claimant credentials. | `200`; body matches `UserResponse`; `access_token` and `refresh_token` cookies set. | `tests/api/auth.spec.ts` |
| TC-API-02 | Login with invalid password | P0 | Negative | BFF healthy | POST `/api/auth/login` with wrong password. | `401`; `ProblemDetail` schema; title `Authentication Failed`. | `tests/api/auth.spec.ts` |
| TC-API-03 | Login with missing password | P1 | Negative | BFF healthy | POST `/api/auth/login` with email only. | `400`; `ProblemDetail` schema. | `tests/api/auth.spec.ts` |
| TC-API-04 | Create a valid claim | P0 | Positive | Claimant session; CSRF token | POST `/api/claims` with valid data and `X-XSRF-TOKEN`. | `201`; body matches `ClaimResponse`; status `SUBMITTED`; fields echo the request. | `tests/api/claims.spec.ts` |
| TC-API-05 | List claims returns summary records | P1 | Positive | At least one claim exists | GET `/api/claims`. | `200`; array matches `ClaimSummaryResponse`; created claim present. | `tests/api/claims.spec.ts` |
| TC-API-06 | Get claim by ID | P1 | Positive | Claimant owns a claim | GET `/api/claims/{claimId}`. | `200`; body matches `ClaimResponse`; `userId` matches the caller. | `tests/api/claims.spec.ts` |
| TC-API-07 | Reject claim amount below minimum | P1 | Negative | Claimant session; CSRF token | POST `/api/claims` with `claimAmount: 0`. | `400`; `ProblemDetail`; title `Validation Error`. | `tests/api/claims.spec.ts` |
| TC-API-08 | Reject claim with missing location | P1 | Negative | Claimant session; CSRF token | POST `/api/claims` without `incidentLocation`. | `400`; `ProblemDetail`. | `tests/api/claims.spec.ts` |
| TC-API-09 | Unauthenticated claim listing is rejected | P0 | Negative | No cookies | GET `/api/claims`. | `401`. | `tests/api/claims.spec.ts` |
| TC-API-10 | Claimant cannot list all claims | P0 | Negative | Claimant session | GET `/api/admin/claims`. | `403`; the error-body contract is covered by TC-API-16. | `tests/api/admin.spec.ts` |
| TC-API-11 | Admin lists all claims | P1 | Positive | Admin session; at least one claim | GET `/api/admin/claims`. | `200`; array of `ClaimResponse`; claimant-created claim present. | `tests/api/admin.spec.ts` |
| TC-API-12 | Another user cannot read a claim | P0 | Negative | Claim owned by claimant; admin session | GET `/api/claims/{claimId}` as a different user. | `403`; `ProblemDetail`. **Known defect DEF-001**: actual `500`, test marked expected failure. | `tests/api/admin.spec.ts` |
| TC-API-13 | Invalid status transition is rejected | P1 | Negative | Claim in `SUBMITTED`; admin session; CSRF token | PATCH `/api/admin/claims/{claimId}/status` with `newStatus: CLOSED`. | `400`; `ProblemDetail`. **Known defect DEF-004**: actual `500`, test marked expected failure. | `tests/api/admin.spec.ts` |
| TC-API-14 | Dashboard bypasses cache | P1 | Positive | Admin session; CSRF token | 1. Flush cache.<br>2. Read stats with `bypassCache=true`.<br>3. Create a claim.<br>4. Read stats again with `bypassCache=true`. | `totalClaims` increases by exactly 1. | `tests/api/admin.spec.ts` |
| TC-API-15 | Dashboard statistics cache serves a hit on a warm read | P1 | Negative | Admin session; CSRF token | 1. Flush the cache.<br>2. Read stats (miss; this populates the cache).<br>3. Read stats again inside the 5-minute TTL. | Second read returns `cacheHit: true` with the same `totalClaims`. **Known defect DEF-003**: actual `cacheHit: false`; the cached JSON cannot be deserialised, so every read falls back to PostgreSQL. The key is also never evicted on claim creation, so a fixed serializer would serve stale totals. Test marked expected failure. | `tests/api/admin.spec.ts` |
| TC-API-16 | Forbidden response carries a ProblemDetail body | P2 | Negative | Claimant session | GET `/api/admin/claims`; inspect status, `Content-Type` and body. | `403`; `Content-Type: application/problem+json`; body matches `ProblemDetail`. **Known defect DEF-006**: actual `403` with `Content-Length: 0` and no `Content-Type`. Test marked expected failure. | `tests/api/admin.spec.ts` |

## Manual / exploratory cases

| ID | Title | Priority | Type | Steps | Expected result |
|---|---|---|---|---|---|
| TC-MAN-01 | Session expiry handling | P2 | Negative | Log in, wait for the 5-minute access cookie to expire, then navigate to `/claims`. | User is redirected to `/login?session_expired=true` and sees the expiry message; no crash loop. |
| TC-MAN-02 | Claim status cannot be changed after CLOSED | P2 | Negative | Move a claim to `CLOSED` as admin, reload `/admin/claims`. | No status options are offered for the closed claim (`--` or disabled control). |
| TC-MAN-03 | Real-time status update | P2 | Negative | With the default `start-infra.sh` + `start-app.sh` path, change a claim status in a second browser while the claimant watches `/claims`. | Claimant row updates without a manual refresh. Known configuration defect DEF-005: events are not published because CDC is enabled without Debezium. |

## Execution summary

Executed 3 December 2026 against the running stack (Chromium, one worker):

| Area | Cases | Passed | Expected failures | Notes |
|---|---|---|---|---|
| UI automated | 8 tests (cover TC-UI-01 … TC-UI-10) | 8 | 0 | TC-UI-08 and TC-UI-10 share the claims-list test; all eight tests passed |
| API automated | 16 tests (TC-API-01 … TC-API-16) | 12 | 4 | TC-API-12, 13, 15 and 16 assert DEF-001, DEF-004, DEF-003 and DEF-006 respectively and are marked `test.fail()` |
| Manual | TC-MAN-01 … TC-MAN-03 | — | — | TC-MAN-03 was observed during defect analysis and supports DEF-005; TC-MAN-01 and TC-MAN-02 are documented for follow-up |

The full run log is at [`docs/evidence/playwright-run.txt`](evidence/playwright-run.txt).
