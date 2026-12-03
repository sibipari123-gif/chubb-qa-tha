Prompt 1 — Environment & Architecture Analysis

"Inspect docker-compose.infra.yml, docker-compose.apps.yml, docker-compose.cdc.yml, and the startup scripts. Map the full architecture (UI → BFF → Claims Service → Postgres, Keycloak JWT auth, Redis cache, Debezium CDC → Kafka) into docs/02-architecture.md with a labeled diagram. Also give me a low-RAM startup sequence for an 8 GB host."

Prompt 2 — Test Strategy (docs/03-test-strategy.md)

"Draft a risk-based Test Strategy for this claims app covering RBAC boundaries, claim state transitions, API contracts, Redis caching, and Kafka/Debezium real-time updates. Include Risks, In-Scope/Out-of-Scope, Entry Criteria, and Exit Criteria."

Prompt 3 — Test Cases (docs/04-test-cases.md)

"Using the provided test case template, generate positive and negative test cases for Claimant and Admin roles (login, claim creation, status updates, cross-user access, admin endpoints, dashboard stats) with explicit test data."

Prompt 4 — Playwright UI Framework (code/demo-app-ui/tests/e2e)

"Build a Playwright TypeScript UI suite inside code/demo-app-ui/tests/e2e with 8 positive/negative tests. Use Page Object Models (POM), custom auth fixtures, .env.test for credentials, web-first assertions, stable locators, and zero fixed sleeps. Enable screenshots and video recording."

Prompt 5 — Playwright API Suite + Zod (code/demo-app-ui/tests/api)

"Build 16 Playwright API tests inside code/demo-app-ui/tests/api targeting http://localhost:8090. Validate all responses with Zod schemas and cover status codes, response fields, invalid inputs, missing inputs, and RBAC negative scenarios."

Prompt 6 — Defect Triage, test.fail(), & Evidence (docs/05-defect-report.md)

"We found 6 real defects during execution (DEF-001 through DEF-006). Mark the 4 failing API tests with test.fail() so the suite stays green until fixed, write scripts/capture-evidence.mjs to save UI videos/screenshots and raw API logs to docs/evidence/, and complete docs/05-defect-report.md using the defect template."

Prompt 7 — AI Journal & Submission Polish (docs/01-ai-journal.md, README.md)

"Compile every exact prompt used across all deliverables into docs/01-ai-journal.md, document the two minimal UI build fixes (use-claim-realtime-handler.ts and next.config.ts), and update README.md and SUBMISSION_CHECKLIST.md with verified run results."
