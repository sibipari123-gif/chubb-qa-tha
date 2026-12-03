# Test Strategy

## Objective

Provide meaningful confidence in the claims workflow without attempting exhaustive coverage. The suite focuses on the highest-risk behaviour: authentication and authorisation, claim validation, status transitions, API contract, and error handling.

## Risks

| ID | Risk | Why it matters | Likelihood | Impact | Coverage |
|---|---|---|---|---|---|
| R-01 | A claimant can read or change another user’s claim | Cross-tenant data exposure in an insurance system | Medium | Critical | API access-control test, UI admin-route test |
| R-02 | A non-admin can change claim status | Unauthorised financial decision | Medium | Critical | API 403 test, UI redirect test |
| R-03 | Invalid claim data is accepted | Bad claims enter the workflow | Medium | High | UI validation, API 400 tests |
| R-04 | Invalid status transition is accepted | Claim can skip mandatory review | Medium | High | API invalid-transition test, UI transition options |
| R-05 | BFF/Claims contract drifts | UI receives missing or mistyped fields | Medium | High | Zod schema validation on API responses |
| R-06 | Real-time events are missing or duplicated | Admin/claimant sees stale or duplicate state | High | Medium | Defect report; UI reload assertions |
| R-07 | Dashboard statistics cache is ineffective or stale | Admins see old counts or pay the database cost on every poll | High | Medium | Cache API test, defect report |
| R-08 | Error responses leak implementation details | Poor UX and possible information disclosure | Low | Medium | Problem-detail schema tests |

## In scope

- Claimant login, logout, and invalid-login handling.
- Claim submission through the three-step wizard.
- Claim list and claim detail retrieval.
- Admin claim list and status transitions.
- Role-based access control for claimant and admin routes.
- API status codes, response fields, and schema validation.
- Invalid input and missing input handling.
- Five confirmed defects, each reproduced with evidence and, where practical, an expected-failure test.
- Manual test cases for the above.

## Out of scope

- Load, stress, and soak testing.
- Visual regression testing.
- Penetration testing and deep security review.
- Keycloak administration and identity-provider hardening.
- Debezium CDC end-to-end verification.
- Mobile/responsive layout and cross-browser matrix beyond Chromium.
- Accessibility audit beyond the locators used by the tests.
- Email, notification, or external payment integrations (none exist).

## Entry criteria

1. Official starter application is present in the repository.
2. Docker Compose stack is running and healthy:
   - UI `http://localhost:3001`
   - BFF `http://localhost:8090/actuator/health`
   - Claims `http://localhost:8080/actuator/health`
3. Demo users exist:
   - Admin: `admin@demo.com`
   - Claimant: `claimant@demo.com`
4. `.env.test` contains `BASE_URL`, `API_BASE_URL`, and the two user credential pairs.
5. Chromium is installed for Playwright.
6. Test data can be created without destructive cleanup; each run uses unique values.

## Exit criteria

1. All 24 automated tests (8 UI, 16 API) are green in Chromium; the four defect tests are deliberately marked as expected failures so the suite stays actionable.
2. API tests cover status codes, response fields, schema validation, invalid input, and missing input.
3. Every open Critical/High defect has a documented workaround or demonstrated containment; none is silently ignored.
4. Defect report contains reproducible defects with screenshots, video, and raw API evidence.
5. All seven deliverables are present and linked from `SUBMISSION_CHECKLIST.md`.
6. The suite runs from a fresh clone using the README commands.
7. Screenshots and at least one execution video are committed.

## Prioritisation

| Priority | Area | Rationale |
|---|---|---|
| P0 | Authentication and RBAC | A defect here exposes or corrupts claims |
| P0 | Claim submission validation | The primary user journey and financial data |
| P1 | Status transitions | Controls the claim lifecycle |
| P1 | API contract/schema | The UI depends on the BFF contract |
| P2 | Claim detail and list | Important but lower risk than write paths |
| P3 | Dashboard cache and real-time | Important operational concerns; documented as defects |

## Test levels

| Level | Tool | Scope |
|---|---|---|
| UI E2E | Playwright + POM + fixtures | Login, claim wizard, list, admin status, access control |
| API | Playwright `request` + Zod | Auth, claims, admin, validation, schemas |
| Manual/exploratory | Documented test cases | Edge cases not worth automating in the timebox |

## Test data

| Data | Value |
|---|---|
| Admin user | `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env.test` |
| Claimant user | `CLAIMANT_EMAIL` / `CLAIMANT_PASSWORD` from `.env.test` |
| Second user | Admin demo account (a different `userId` from the claimant) |
| Valid claim | Past date, 5–200 character location, 10–1000 character description, amount 0.01–1,000,000 |
| Future date | Today + 1 day |
| Short description | 9 characters or fewer |
| Invalid amount | `0`, `-1`, `1000000.01` |
| Invalid transition | `APPROVED → SUBMITTED`, `CLOSED → APPROVED` |

## Environment

- Infrastructure (PostgreSQL, Redis, Keycloak) runs in Docker; the two Spring Boot services and the UI can run either in Docker or directly on the host. The verification run used the host processes because the Docker VM was capped at 2 GB RAM.
- Chromium only; `workers: 1` because the host has 8 GB RAM.
- No fixed sleeps. All waits are web-first assertions or response waits.
- Credentials are read from environment variables; no credentials are committed in test code.
- The UI is served by `next start` (production build) during the verification run to keep the runtime footprint low; `next dev` also works when memory allows.

## Defect management

- Every confirmed defect is logged in `docs/05-defect-report.md`.
- The report includes severity, priority, environment, steps, expected/actual, evidence, root cause, and suggested fix.
- A failing automated test is linked where possible.
- Known configuration issues that are not fixed in the timebox are documented with a workaround.
