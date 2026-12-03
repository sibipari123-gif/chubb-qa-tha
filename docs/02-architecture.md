# Architecture

## System context

The application is a three-tier claims management system with OAuth2 authentication, dashboard caching, Kafka event streaming (direct or CDC), and WebSocket updates.

```mermaid
flowchart LR
    User[User Browser] -->|HTTP :3001| UI[Next.js UI\nReact 19]
    UI -->|REST /api/* :8090| BFF[BFF Service\nSpring Boot 4]
    BFF -->|REST :8080| Claims[Claims Service\nSpring Boot 4]
    Claims -->|JDBC| PG[(PostgreSQL\n:5432)]
    Claims -->|Dashboard cache\n:6379| Redis[(Redis)]
    Claims -->|publish events\n(cdc-enabled=false)| Kafka[(Kafka\n:9092)]
    BFF -->|consume claim-events| Kafka
    BFF -->|WebSocket /api/ws/claims| UI
    UI -->|OAuth2/OIDC login| Keycloak[Keycloak\n:8180]
    BFF -->|JWT validation / JWKS| Keycloak
    Claims -->|JWT validation / JWKS| Keycloak
    PG -->|WAL / CDC| Debezium[Debezium\n:8083]
    Debezium -->|CDC events| Kafka
```

## Components

| Component | Responsibility | Port |
|---|---|---|
| Next.js UI | Claimant and admin screens, wizard, real-time status updates | 3001 |
| BFF Service | API gateway, cookie authentication, CSRF, WebSocket hub, Kafka consumer | 8090 |
| Claims Service | Claim domain logic, validation, status transitions, persistence, event publishing | 8080 |
| Keycloak | OAuth2/OIDC identity provider, demo realm and users | 8180 |
| PostgreSQL | Users and claims persistence; WAL source for Debezium | 5432 |
| Redis | Dashboard statistics cache used by the claims service; the BFF includes the Redis starter but the tested flows do not use it | 6379 |
| Kafka | Claim event stream | 9092 |
| Debezium | Optional CDC connector for PostgreSQL changes | 8083 |
| Kafka UI | Topic inspection | 9093 |

## Key data flows

### 1. Login

```text
Browser → Next.js /api/auth/login (rewrite) → BFF /api/auth/login → Keycloak
BFF returns access_token + refresh_token as HttpOnly cookies
UI stores the user profile in localStorage (Zustand persist)
```

### 2. Claim submission

```text
Claimant → UI wizard → BFF POST /api/claims → Claims Service POST /api/claims
Claims Service validates the domain rules and writes PostgreSQL
Claims Service publishes ClaimSubmitted (direct Kafka) or Debezium publishes the CDC event
BFF consumes the event and pushes it over WebSocket to the UI
```

### 3. Admin status change

```text
Admin → UI /admin/claims → BFF PATCH /api/admin/claims/{id}/status
→ Claims Service validates the transition and updates PostgreSQL
→ ClaimStatusChanged event → Kafka → BFF → WebSocket → UI
```

## Event modes and configuration risk

The application supports two mutually exclusive event paths:

| Mode | How it works | Configuration |
|---|---|---|
| Direct Kafka | Claims Service publishes after each write | `APP_EVENTS_CDC_ENABLED=false` |
| Debezium CDC | PostgreSQL WAL → Debezium → Kafka | `APP_EVENTS_CDC_ENABLED=true` + `start-cdc.sh` |

`docker-compose.apps.yml` sets `APP_EVENTS_CDC_ENABLED: "true"`, but the normal startup path (`start-infra.sh` + `start-app.sh`) does **not** start Debezium. With that configuration, status-change events are logged as “CDC enabled” but are not published, so WebSocket updates do not arrive. Running both paths at once can also produce duplicate notifications. This is captured in the defect report.

## Trust boundaries

- The browser holds HttpOnly access and refresh cookies. The UI middleware checks cookie existence only; the BFF validates the JWT.
- The BFF is the only service exposed to the UI. The Claims Service is also reachable on `localhost:8080` in the demo stack, so it is part of the test surface.
- Keycloak is the identity source. The realm JSON is the source of truth for demo users.
- Kafka messages cross the BFF/Claims boundary and must remain schema-compatible.
