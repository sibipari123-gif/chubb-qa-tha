# Submission Checklist

**Assessment:** Chubb APAC QA take-home
**Repository:** <https://github.com/sibipari123-gif/chubb-qa-tha> (public, branch `main`)
**Submitted:** 3 December 2026, ahead of the Friday first-half deadline
**System under test:** the Next.js 16 / React 19 UI, Spring Boot 4 BFF and claims-service, PostgreSQL, Redis, Keycloak, Kafka/CDC stack included in this repository

## The seven deliverables

| # | Deliverable | Status | Location | Notes |
|---|---|---|---|---|
| 1 | AI Journal | ✅ Complete | [`docs/01-ai-journal.md`](docs/01-ai-journal.md) | All four user prompts copied verbatim, with the accepted/challenged/overridden decisions and the execution log |
| 2 | Architecture | ✅ Complete | [`docs/02-architecture.md`](docs/02-architecture.md) | Mermaid context diagram; every component, port, and connection labelled; data flows and trust boundaries described |
| 3 | Test Strategy | ✅ Complete | [`docs/03-test-strategy.md`](docs/03-test-strategy.md) | Risks R-01…R-08, in/out of scope, entry and exit criteria, prioritisation, test data, defect management |
| 4 | Test Cases | ✅ Complete | [`docs/04-test-cases.md`](docs/04-test-cases.md) | 10 UI + 16 API + 3 manual cases using the standard template fields; positive and negative cases; test data listed |
| 5 | Playwright UI Tests | ✅ Complete | [`code/demo-app-ui/tests/e2e`](code/demo-app-ui/tests/e2e) | 8 tests, POM, role-aware fixtures, assertions in every test, screenshots and video, no fixed sleeps, no hard-coded credentials |
| 6 | API Tests | ✅ Complete | [`code/demo-app-ui/tests/api`](code/demo-app-ui/tests/api) | 16 tests with Zod schema validation, status codes, field checks, invalid input and missing input |
| 7 | Defect Report | ✅ Complete | [`docs/05-defect-report.md`](docs/05-defect-report.md) | 5 defects with severity, priority, environment, steps, expected/actual, root cause, fix, and linked evidence |

## Requirement-by-requirement check

### 1. AI Journal
- [x] Every prompt recorded across all deliverables.
- [x] Prompts copied exactly as written, not summarised.
- [x] Decisions and reasoning captured (accepted / challenged / overridden).

### 2. Architecture
- [x] Short architecture diagram included (Mermaid, renders on GitHub).
- [x] Main components and connections labelled with protocols and ports.

### 3. Test Strategy
- [x] Risks listed and mapped to coverage.
- [x] Scope defined (in scope / out of scope).
- [x] Entry criteria defined.
- [x] Exit criteria defined.

### 4. Test Cases
- [x] Written using the standard template fields (ID, title, priority, type, preconditions, steps, expected, automation).
- [x] Positive test cases included.
- [x] Negative test cases included.
- [x] Test data listed.

### 5. Playwright UI Tests
- [x] Tests written for the claims application.
- [x] 8 tests (within the 5–10 range) covering positive and negative scenarios.
- [x] Page Object Model implemented (`tests/e2e/pom`).
- [x] Fixtures used for setup and shared objects (`tests/e2e/fixtures/auth-fixtures.ts`).
- [x] Assertions present in every test.
- [x] Screenshots captured (`docs/evidence/ui/*.png`, plus Playwright per-test screenshots).
- [x] Video recording captured (`docs/evidence/ui/walkthrough-claimant.webm`, `walkthrough-admin.webm`).
- [x] No fixed sleeps — all waits are web-first assertions or URL/response waits.
- [x] Stable locators — roles, labels, and deliberate `data-testid`s; no brittle CSS or XPath.
- [x] Clear test names.
- [x] No hard-coded credentials — `.env.test` + `tests/support/env.ts`; `.env.test` is git-ignored.

### 6. API Tests
- [x] Schema validation included (Zod schemas for `ClaimResponse`, `ClaimSummary`, `UserResponse`, `DashboardStats`, `ProblemDetail`).
- [x] Status codes validated (`200`, `201`, `204`, `400`, `401`, `403`, `500` defect paths).
- [x] Response fields validated.
- [x] Invalid input scenarios included (amount below minimum, invalid status transition).
- [x] Missing input scenarios included (missing password, missing location).
- [x] Authorisation scenarios included (anonymous, claimant, admin, cross-user).

### 7. Defect Report
- [x] Defects logged using the standard template fields.
- [x] Every field completed.
- [x] Screenshot/video or raw request/response evidence attached.
- [x] Reproduction steps and retest instructions included.

## Verification run

Executed 3 December 2026 against the running stack:

| Suite | Tests | Passed | Failed | Expected failures |
|---|---|---|---|---|
| UI (`ui-chromium`) | 8 | 8 | 0 | 0 |
| API (`api`) | 16 | 16 | 0 | 4 (`test.fail()`) |
| **Total** | **24** | **24** | **0** | **4** |

- Full run log: [`docs/evidence/playwright-run.txt`](docs/evidence/playwright-run.txt)
- API request/response evidence: [`docs/evidence/api`](docs/evidence/api) and [`api-summary.md`](docs/evidence/api-summary.md)
- UI screenshots and videos: [`docs/evidence/ui`](https://github.com/sibipari123-gif/chubb-qa-tha/tree/main/docs/evidence/ui)
- Defect-specific evidence: [`docs/evidence/defects`](docs/evidence/defects)

The four defect tests execute real assertions and genuinely fail; `test.fail()` only classifies those failures as expected so a new regression cannot hide behind a permanently red suite. Removing the annotation after a fix turns each one into a normal passing test.

The four API tests marked as expected failures document DEF-001, DEF-003, DEF-004 and DEF-006. They will turn into normal failing tests once the corresponding fix lands, so a regression cannot be hidden. DEF-005 is documented from configuration and service-log evidence because the verification host could not run Kafka, ZooKeeper and Debezium alongside the rest of the stack.

## How to reproduce

```bash
git clone https://github.com/sibipari123-gif/chubb-qa-tha.git
cd chubb-qa-tha
cp .env.example .env.test     # fill in the two demo accounts (defaults are in the README)

./start-infra.sh              # or the memory-constrained instructions in the README
./start-app.sh

cd code/demo-app-ui
npm ci
npx playwright install chromium
npm test
```

Expected result: 24 passed, 0 failed, ~20 s with one worker. The README documents the exact host/JVM configuration used for this run, including the production UI build and the two environment variables that point the browser at the BFF.

## Upload package

For portals that accept files rather than a repository link, an upload-ready bundle mirrors the requested set: the five documents and this checklist, `playwright.config.ts`, `tests/e2e`, `tests/api`, `tests/support` (imported by both suites), and the JSON API evidence. Videos, screenshots, `node_modules`, `target` and `.git` are excluded; the public repository remains the authoritative copy with the full evidence and history.

## Known limitations and disclosures

- The Docker VM on the verification host was capped at ~2 GB, so Kafka/ZooKeeper/Debezium were not part of the final run. DEF-005 evidence is configuration- and log-based, with an earlier Kafka observation recorded.
- Two minimal UI source changes were needed to build outside `next dev`: removal of an unsupported toast `onClick` and disabling the dev overlay. Both are disclosed in the README and journal.
- The reference solution was used only for the application source and scenario inventory; no reference test code or documentation was copied.
- The repository is public so the panel can open the link without an invitation.
