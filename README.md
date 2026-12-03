# Chubb APAC QA Take-Home Assessment

QA assessment for the Chubb claims management application. The repository contains the application under test, a Playwright UI suite with page objects and fixtures, Playwright API tests with Zod schema validation, and the seven required deliverables.

## Deliverables

| # | Deliverable | Location |
|---|---|---|
| 1 | AI Journal | [`docs/01-ai-journal.md`](docs/01-ai-journal.md) |
| 2 | Architecture | [`docs/02-architecture.md`](docs/02-architecture.md) |
| 3 | Test Strategy | [`docs/03-test-strategy.md`](docs/03-test-strategy.md) |
| 4 | Test Cases | [`docs/04-test-cases.md`](docs/04-test-cases.md) |
| 5 | Playwright UI Tests | [`code/demo-app-ui/tests/e2e`](code/demo-app-ui/tests/e2e) |
| 6 | API Tests | [`code/demo-app-ui/tests/api`](code/demo-app-ui/tests/api) |
| 7 | Defect Report | [`docs/05-defect-report.md`](docs/05-defect-report.md) |

Submission checklist: [`SUBMISSION_CHECKLIST.md`](SUBMISSION_CHECKLIST.md).

## Application stack

| Tier | Technology | Port |
|---|---|---|
| UI | Next.js 16.1.6 + React 19 | 3001 |
| BFF | Spring Boot 4 + Java 21 | 8090 |
| Claims service | Spring Boot 4 + Java 21 | 8080 |
| Auth | Keycloak 26 | 8180 |
| Database | PostgreSQL 15 | 5432 |
| Cache | Redis 7 | 6379 |
| Messaging | Kafka 7.5 | 9092 |
| CDC (optional) | Debezium 2.4 | 8083 |
| Kafka UI | provectuslabs/kafka-ui | 9093 |

See [`docs/02-architecture.md`](docs/02-architecture.md) for the diagram and data flows.

## Prerequisites

- Docker Desktop with Linux containers.
- JDK 21 and Maven 3.9.x (`mvn -version` must report Java 21).
- Node.js 20+.
- Git Bash for the `.sh` scripts on Windows.
- 4 GB+ RAM for the full Compose stack. The verification run used 2 GB for Docker plus host JVMs, see [Memory-constrained run](#memory-constrained-run).

## Configure

```bash
cp .env.example .env.test
```

Fill in the demo users (the bundled Keycloak realm imports them by default):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@demo.com` | `Admin123!` |
| Claimant | `claimant@demo.com` | `Claimant123!` |

`.env.test` is git-ignored; credentials are read from the environment and are never hard-coded in the tests.

## Start the application

Standard path:

```bash
./start-infra.sh
./start-app.sh
```

- UI: <http://localhost:3001>
- BFF Swagger: <http://localhost:8090/swagger-ui.html>
- Claims Swagger: <http://localhost:8080/swagger-ui.html>
- Kafka UI: <http://localhost:9093>

### Memory-constrained run

The verification host had 8 GB RAM and a 2 GB Docker VM, so only PostgreSQL, Redis and Keycloak ran in Docker; the two JVMs and the UI ran on the host, and the UI used a production build. This is the exact shape of the recorded run:

```bash
docker compose -f docker-compose.infra.yml up -d postgres redis keycloak

mvn -q package -Dmaven.test.skip=true -Dcheckstyle.skip -Dpmd.skip -f code/claims-service/pom.xml
mvn -q package -Dmaven.test.skip=true -Dcheckstyle.skip -Dpmd.skip -f code/bff-service/pom.xml

java -Xmx384m -XX:MaxMetaspaceSize=192m -XX:+UseSerialGC \
  -jar code/claims-service/target/claims-service-*.jar &

KEYCLOAK_ADMIN_PASSWORD='Admin123!' \
KEYCLOAK_URL=http://localhost:8180 \
CLAIMS_SERVICE_URL=http://localhost:8080 \
java -Xmx448m -XX:MaxMetaspaceSize=192m -XX:+UseSerialGC \
  -jar code/bff-service/target/bff-service-*.jar &

cd code/demo-app-ui
npm ci
BFF_INTERNAL_URL=http://localhost:8090 \
NEXT_PUBLIC_BFF_URL=http://localhost:8090 \
  npm run build
BFF_INTERNAL_URL=http://localhost:8090 \
NEXT_PUBLIC_BFF_URL=http://localhost:8090 \
  npm start -- -p 3001
```

`NEXT_PUBLIC_BFF_URL` must be set at build time; without it the browser falls back to the claims-service port (8080) instead of the BFF.

## Run the tests

The Playwright project lives in the UI package because that package already owns the dependency.

```bash
cd code/demo-app-ui
npm ci
npx playwright install chromium

npm test           # all projects
npm run test:ui    # 8 UI tests
npm run test:api   # 16 API tests
npm run test:report
```

The suite does not start the application; it expects the stack described above to be running.

### Verified result

Executed 3 December 2026 on the memory-constrained run:

- UI: **8 passed**
- API: **16 passed**
- Total: **24 tests**, 0 failed, in ~20 s with 1 worker.

Four API tests are deliberate expected failures (`test.fail()`) documenting DEF-001, DEF-003, DEF-004 and DEF-006; Playwright reports them as passing while flipping to a normal failure after each bug is fixed. See the [defect report](docs/05-defect-report.md).

## Evidence

- Screenshots and walkthrough videos: [`docs/evidence/ui`](docs/evidence/ui)
- Raw API request/response pairs: [`docs/evidence/api`](docs/evidence/api)
- API summary table: [`docs/evidence/api-summary.md`](docs/evidence/api-summary.md)
- Defect-specific evidence: [`docs/evidence/defects`](docs/evidence/defects)
- Last full Playwright run log: [`docs/evidence/playwright-run.txt`](docs/evidence/playwright-run.txt)

The evidence can be regenerated:

```bash
cd code/demo-app-ui
node scripts/capture-evidence.mjs            # API + UI walkthrough
node scripts/capture-evidence.mjs --api-only # API only
```

Playwright also writes raw artifacts to `test-results/` and `playwright-report/`; both are git-ignored.

## Repository layout

```text
.
├── code/
│   ├── demo-app-ui/          # Next.js UI + Playwright tests
│   ├── bff-service/          # Spring Boot BFF
│   └── claims-service/       # Spring Boot claims service
├── docker/                   # Keycloak realm, Postgres init, Debezium config
├── docs/                     # Seven deliverables + evidence
├── docker-compose.*.yml
├── start-*.sh / stop-*.sh
├── .env.example
└── README.md
```

## Notes and known issues

- The UI source needed two minimal adjustments to build outside the dev server: an unsupported `onClick` option was removed from a toast call in `use-claim-realtime-handler.ts`, and `devIndicators` is disabled in `next.config.ts` so the dev overlay cannot intercept clicks. Both are documented in the AI journal.
- `app.events.cdc-enabled` is hard-coded to `true` and the default startup path does not launch Debezium, so real-time events do not reach the UI unless `start-cdc.sh` is also run. Documented as DEF-005.
- Dashboard statistics are written to Redis but every read misses because the cached JSON cannot be deserialised, and the key is never invalidated when claims change. Documented as DEF-003.
- A cross-user claim read returns 500 instead of 403 (DEF-001), an invalid status transition returns 500 instead of 400 (DEF-004), and the 403 from the admin endpoint has an empty body (DEF-006).
- The application is a demo environment. Its credentials are intentionally simple and must not be reused outside this assessment.
