# Defect Report

**Project:** Chubb APAC QA take-home — claims management application
**Build under test:** `code/` at the submission commit (UI Next.js 16.1.6, BFF and claims-service Spring Boot 4, Java 21)
**Environment:** Windows 11 host, Chromium (Playwright 1.58), PostgreSQL 15, Redis 7 and Keycloak 26 in Docker; BFF `:8090`, claims-service `:8080`, UI `:3001`
**Test data:** demo claimant `claimant@demo.com`, demo admin `admin@demo.com` (credentials supplied through `.env.test`, never in code)
**Executed:** 3 December 2026

## Summary

| ID | Title | Component | Severity | Priority | Status | Evidence |
|---|---|---|---|---|---|---|
| DEF-001 | Cross-user claim read returns HTTP 500 instead of 403 | BFF → claims-service | High | P1 | Open | [`api/07`](evidence/api/07-claim-get-other-user.json) |
| DEF-003 | Dashboard statistics cache never hits and is never invalidated | claims-service / Redis | Medium | P2 | Open | [`api/12`](evidence/api/12-dashboard-cache-never-hits.json) |
| DEF-004 | Invalid status transition returns 500 instead of 400 ProblemDetail | claims-service / BFF | Medium | P2 | Open | [`api/10`](evidence/api/10-status-transition-invalid.json) |
| DEF-005 | Real-time updates are absent from the default startup path | claims-service / Kafka / CDC | High | P1 | Open | [`defects/DEF-005`](evidence/defects/DEF-005-cdc.md) |
| DEF-006 | 403 from the admin endpoint has no body and no Content-Type | BFF security filter chain | Low | P3 | Open | [`api/08`](evidence/api/08-admin-claims-forbidden.json) |

All five defects are reproduced by the committed suite. DEF-001, DEF-003, DEF-004 and DEF-006 are asserted as expected failures (`test.fail()`) so the pipeline stays green; DEF-005 is a configuration defect verified statically and by the service log because the verification host could not run Kafka, ZooKeeper and Debezium simultaneously with the rest of the stack.

DEF-002 was raised during triage as a separate cache finding. Root-cause analysis showed it was the same Redis serializer fault as DEF-003, so it was merged into DEF-003. IDs are kept stable for traceability.

## Severity and priority

- **Severity** — business/technical impact: Critical = data loss or exposure; High = a core flow or security control is wrong; Medium = a feature is degraded or the contract is wrong; Low = cosmetic or developer-experience issue.
- **Priority** — order of fix: P1 = this sprint; P2 = next sprint; P3 = backlog.

---

## DEF-001 — Cross-user claim read returns HTTP 500 instead of 403

**Status:** Open · **Severity:** High · **Priority:** P1
**Component:** BFF `ClaimsServiceAdapter.getClaim` → claims-service `GET /api/claims/{claimId}`

**Preconditions**

1. The claimant owns a claim (`claimId` returned by `POST /api/claims`).
2. An admin session exists (a different `userId` from the claim owner).

**Steps to reproduce**

1. Log in as the claimant and create a claim. Record `claimId`.
2. Log in as the admin and request `GET http://localhost:8090/api/claims/{claimId}`.
3. Observe the status code and body.

**Expected result**

`403 Forbidden` with an RFC 9457 `application/problem+json` body. The claims service already models this rule as `UnauthorizedClaimAccessException` and maps it to 403, so a 403 is the intended downstream result. (If the product decides that admins may read any claim, the expected result would be `200`; a `500` is wrong either way.)

**Actual result**

`500 Internal Server Error` with Spring's default error body:

```json
{ "timestamp": "2026-12-03T04:49:08.979Z", "status": 500, "error": "Internal Server Error",
  "path": "/api/claims/25d0d13f-2e4e-47cb-8b81-4a0c9affc6e4" }
```

**Evidence:** [`evidence/api/07-claim-get-other-user.json`](evidence/api/07-claim-get-other-user.json)
**Automated check:** `tests/api/admin.spec.ts` — “a different user cannot read another user’s claim (DEF-001)”, marked `test.fail()`.

**Root cause**

`ClaimsServiceAdapter.getClaim` catches the generated client's `ApiException` and converts *every* downstream failure into `IllegalStateException`:

```java
if (exception.getCode() == 403) {
    throw new IllegalStateException("Forbidden: not authorized to access this claim", exception);
}
```

No `@ExceptionHandler` maps `IllegalStateException`, so Spring falls back to its default 500 error page. The same block also converts a legitimate `404` into a 500, which is a latent duplicate of this defect.

**Suggested fix**

- Throw `org.springframework.security.access.AccessDeniedException` (already mapped to a ProblemDetail by `SecurityExceptionHandler`) or a dedicated domain exception for 403, and a not-found exception for 404.
- Add controller-slice tests asserting 403/404 and the `application/problem+json` content type.
- Retest with the committed expected-failure test flipped to a normal test.

---

## DEF-003 — Dashboard statistics cache never hits and is never invalidated

**Status:** Open · **Severity:** Medium · **Priority:** P2
**Component:** claims-service `DashboardStatsCache` / `RedisConfig`, `CreateClaimUseCase`, status-change use case

**Preconditions**

1. Admin session with a CSRF token.
2. Redis reachable (`demo-redis` healthy).

**Steps to reproduce**

1. `POST /api/admin/dashboard/flush-cache` (204).
2. `GET /api/admin/dashboard/stats` → miss (`cacheHit: false`), which populates Redis.
3. `GET /api/admin/dashboard/stats` again immediately, inside the 10-minute TTL.
4. Inspect the claims-service log and the Redis key `dashboard:stats`.

**Expected result**

The second read is served from Redis: `cacheHit: true` and the same `totalClaims`. After a claim is created or its status changes, the key is evicted (or refreshed), so the next read is accurate.

**Actual result**

Both reads return `cacheHit: false`. Every request falls through to PostgreSQL. The log shows a deserialisation failure on each read:

```text
WARN c.e.d.a.o.cache.DashboardStatsCache - Redis unavailable, falling back to database.
Error: class java.util.LinkedHashMap cannot be cast to class
com.example.demo.domain.dashboard.DashboardStats
```

`redis-cli GET dashboard:stats` shows valid JSON (`{"totalUsers":2,"totalClaims":54,...}`), so the write succeeds and the read fails. In addition, no code path evicts the key on claim creation or status change: the only `evict()` call is the manual flush endpoint. Once the serializer is fixed, the dashboard would serve stale totals indefinitely until an admin flushes it manually.

**Evidence:** [`evidence/api/12-dashboard-cache-never-hits.json`](evidence/api/12-dashboard-cache-never-hits.json)
**Automated check:** `tests/api/admin.spec.ts` — “dashboard statistics cache never serves a hit (DEF-003)”, marked `test.fail()`.

**Root cause**

`RedisConfig` builds `GenericJacksonJsonRedisSerializer` with the application's Jackson 3 `ObjectMapper`. That mapper does not enable polymorphic default typing, so the value is written as plain JSON with no type metadata. On read, `GenericJacksonJsonRedisSerializer` returns a `LinkedHashMap`; the unchecked cast to `DashboardStats` throws `ClassCastException`, and `DashboardStatsCache.get()` deliberately catches it as “Redis unavailable” and degrades to the database. The cache is therefore write-only. Separately, the claim use cases never call `DashboardStatsCache.evict()`.

**Suggested fix**

- Use `JacksonJsonRedisSerializer<DashboardStats>` (typed) or configure `GenericJacksonJsonRedisSerializer` with restricted default typing plus an allow-list for `DashboardStats`.
- Prefer storing an explicit DTO/JSON string and mapping it in the adapter so the cache boundary is typed.
- Evict `dashboard:stats` in `CreateClaimUseCase` and in the status-change use case (after a successful commit), not only in the admin flush endpoint.
- Add a Testcontainers Redis integration test that asserts a warm hit and invalidation after a write.

**Workaround**

`GET /api/admin/dashboard/stats?bypassCache=true` returns correct data, which is why TC-API-14 passes.

---

## DEF-004 — Invalid status transition returns 500 instead of 400 ProblemDetail

**Status:** Open · **Severity:** Medium · **Priority:** P2
**Component:** claims-service `ClaimExceptionHandler`, BFF status adapter

**Preconditions**

1. A claim exists in `SUBMITTED`.
2. Admin session with a CSRF token.

**Steps to reproduce**

1. `PATCH /api/admin/claims/{claimId}/status` with `{"newStatus":"CLOSED"}`.
2. Observe the response.

**Expected result**

`400 Bad Request` (or `409 Conflict`) with an `application/problem+json` body, as documented in `bff-service/src/main/resources/openapi/bff-api.yml` for an invalid transition.

**Actual result**

`500 Internal Server Error` with Spring's default error body (`timestamp`, `status`, `error`, `path`). The transition is correctly rejected — no data is corrupted — but the client cannot distinguish a validation error from a server fault, and every rejected attempt pollutes 5xx monitoring.

**Evidence:** [`evidence/api/10-status-transition-invalid.json`](evidence/api/10-status-transition-invalid.json)
**Automated check:** `tests/api/admin.spec.ts` — “an invalid status transition returns 400 ProblemDetail (DEF-004)”, marked `test.fail()`.

**Root cause**

`Claim.java` throws `InvalidStatusTransitionException` (a `DomainException`). `ClaimExceptionHandler` handles `UserNotFoundException`, `InvalidClaimException`, `ClaimNotFoundException` and `UnauthorizedClaimAccessException`, but not `InvalidStatusTransitionException`, so the exception escapes to the default 500 handler. The BFF then wraps the downstream failure in `IllegalStateException` as well.

**Suggested fix**

- Add `@ExceptionHandler(InvalidStatusTransitionException.class)` returning a ProblemDetail with `400` (align with the OpenAPI contract) and the allowed-target states in `detail`.
- Preserve the downstream status in the BFF instead of converting it to `IllegalStateException`.
- Cover both the direct claims-service endpoint and the BFF route.

---

## DEF-005 — Real-time updates are absent from the default startup path

**Status:** Open · **Severity:** High · **Priority:** P1
**Component:** claims-service event publishing, Kafka/Debezium configuration, UI WebSocket indicator

**Preconditions**

1. The documented default stack: `./start-infra.sh` then `./start-app.sh` (no `./start-cdc.sh`).
2. Claimant and admin sessions open.

**Steps to reproduce**

1. Start the stack with the commands in the README.
2. As the claimant, submit a claim.
3. As the admin, change its status to **Under Review**.
4. Watch the claimant's `/claims` page without refreshing.
5. Check the `claim-events` topic (or the claims-service log).

**Expected result**

The claimant row updates without a manual refresh, and a `CLAIM_STATUS_CHANGED` event appears on `claim-events`. The UI header reports `Live`.

**Actual result**

No WebSocket event arrives; the claimant page only updates after a refresh. The header still shows `Live`, so the user is told the connection is healthy while no domain events exist.

The claims-service log records that it intentionally publishes nothing:

```text
INFO c.e.d.a.usecases.CreateClaimUseCase - CDC enabled - event will be published by Debezium for claimId=6c5dea58-dbf7-4bf8-b1c2-0e27b687bad9
```

With Kafka running in an earlier run, a claim creation produced no record on `claim-events` (offset stayed `0`), consistent with the service skipping its own publisher.

**Evidence:** [`evidence/defects/DEF-005-cdc.md`](evidence/defects/DEF-005-cdc.md)
**Manual test:** TC-MAN-03.

**Root cause**

- `code/claims-service/src/main/resources/application.yml` hard-codes `app.events.cdc-enabled: true`, and `docker-compose.apps.yml` sets `APP_EVENTS_CDC_ENABLED: "true"`.
- `start-app.sh` starts only `docker-compose.apps.yml`; the Debezium connector lives in `docker-compose.cdc.yml` and is started by a separate `start-cdc.sh` that the default instructions never mention.
- Therefore the service assumes Debezium will publish, while no Debezium instance or connector is running. The BFF's Kafka consumer is healthy but receives nothing.

**Suggested fix**

- Default `cdc-enabled` to `false` for local/demo runs so the direct Kafka publisher is used (the documented fallback), or make `start-app.sh` start `docker-compose.cdc.yml`, wait for Connect, and register the connector before starting the apps.
- Fail fast at startup if `cdc-enabled=true` and the Debezium endpoint is unreachable.
- Make the UI connection indicator reflect event delivery, not just socket state.
- Add a two-session Playwright/WebSocket test once the default path is deterministic.

**Environment caveat**

The final verification host (8 GB RAM, 2 GB Docker VM) could not keep Kafka, ZooKeeper, Debezium, PostgreSQL, Redis, Keycloak and both JVMs alive at once. The defect is therefore evidenced by configuration, the service log, and the earlier Kafka observation rather than by a committed end-to-end test. The underlying configuration fault does not depend on the host.

---

## DEF-006 — 403 from the admin endpoint has no body and no Content-Type

**Status:** Open · **Severity:** Low · **Priority:** P3
**Component:** BFF Spring Security filter chain

**Preconditions**

1. A claimant session (role `CLAIMANT`) with a valid access cookie.

**Steps to reproduce**

1. `GET http://localhost:8090/api/admin/claims` as the claimant.
2. Inspect status, headers and body.

**Expected result**

`403 Forbidden`, `Content-Type: application/problem+json`, body matching the `ProblemDetail` schema (`type`, `title`, `status`, `detail`, `instance`), consistent with every other error the BFF returns.

**Actual result**

`403` with `Content-Length: 0`, no `Content-Type`, and a `WWW-Authenticate: Bearer error="insufficient_scope"` header generated by Spring Security. Clients and the UI must special-case an empty 403.

**Evidence:** [`evidence/api/08-admin-claims-forbidden.json`](evidence/api/08-admin-claims-forbidden.json)
**Automated check:** `tests/api/admin.spec.ts` — “a forbidden response still carries a ProblemDetail body (DEF-006)”, marked `test.fail()`. TC-API-10 separately verifies the 403 status itself and passes.

**Root cause**

The request is rejected by the security filter chain (method/URL authorisation) before the controller is invoked. `SecurityExceptionHandler` (`@RestControllerAdvice`) only sees exceptions thrown by controllers, so the filter chain's default `AccessDeniedHandler` writes an empty 403.

**Suggested fix**

- Register a custom `AccessDeniedHandler` (and `AuthenticationEntryPoint` for 401) on the `SecurityFilterChain` that writes a ProblemDetail JSON body with `application/problem+json`.
- Reuse the same `ProblemDetailFactory`/`ErrorTypeConstants` as the controller advice so error payloads stay consistent.
- Add a MockMvc test for the filter-chain 403 and a 401 counterpart.

---

## Defects considered and closed

| ID | Finding | Outcome |
|---|---|---|
| DEF-002 | Dashboard cache suspected of serving stale totals after a claim is created | Merged into DEF-003. The observed staleness cannot be reached because the serializer fault prevents any cache hit; the missing invalidation is recorded under DEF-003 as the latent half of the same defect. |
| OBS-01 | `next build` failed on `use-claim-realtime-handler.ts` (`onClick` is not part of the toast options type) | Fixed in the imported app by removing the unsupported `onClick` prop; documented in the README so the change is transparent. Not a product defect for this assessment. |
| OBS-02 | The Next.js dev overlay intercepted clicks during early UI runs | Test-environment issue, not a product defect. `devIndicators: false` was set and the final suite runs against `next start`. |

## Retest instructions

```bash
cd code/demo-app-ui
cp ../../.env.example ../../.env.test   # then fill in the demo credentials
npx playwright test                     # 24 tests, 4 expected failures
```

Each defect entry lists the automated check that will flip from “expected failure” to a normal passing test once the fix lands. Raw request/response evidence is committed under `docs/evidence/api/`; the capture script is `code/demo-app-ui/scripts/capture-evidence.mjs`.
