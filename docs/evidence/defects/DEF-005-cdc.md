# DEF-005 evidence — CDC enabled without a running Debezium connector

Captured 3 December 2026 from the submission working tree.

## 1. The claims service is configured to delegate publishing to Debezium

`code/claims-service/src/main/resources/application.yml` (lines 81–86):

```yaml
app:
  error-base-url: https://api.demo-app.com/errors
  events:
    # true  = rely on Debezium CDC (requires Debezium connector healthy)
    # false = publish domain events directly to Kafka (fallback if CDC unavailable)
    cdc-enabled: true
```

The value is hard-coded, so no environment variable can switch the fallback on without editing the file.

`docker-compose.apps.yml` (lines 22–23):

```yaml
# Set to true when running docker-compose.cdc.yml alongside this stack
APP_EVENTS_CDC_ENABLED: "true"
```

## 2. The default startup path never starts Debezium

`start-app.sh` builds the two JARs and runs only the application compose file:

```bash
docker compose -f "$SCRIPT_DIR/docker-compose.apps.yml" up --build --pull never "$@"
```

`start-infra.sh` runs only `docker-compose.infra.yml` (PostgreSQL, Redis, Keycloak). Debezium lives in `docker-compose.cdc.yml` and is started by the separate `start-cdc.sh`, which the README's start instructions do not invoke.

## 3. The service confirms that it publishes nothing

`CreateClaimUseCase` log line observed while creating a claim on the default path:

```text
2026-12-03 09:52:56.225 [http-nio-8080-exec-7] INFO  c.e.d.a.usecases.CreateClaimUseCase
[correlationId=721dc3cd-2d29-44d3-b9be-54af6a65b60f]
- CDC enabled - event will be published by Debezium for claimId=6c5dea58-dbf7-4bf8-b1c2-0e27b687bad9
```

No producer record is written by the service; the comment in `application.yml` states that the direct Kafka publisher is only used when `cdc-enabled` is `false`.

## 4. Observation with Kafka running

In an earlier run where Kafka and ZooKeeper were part of the stack and no Debezium connector was registered, creating a claim left the `claim-events` topic offset at `0`. The BFF consumer therefore had nothing to relay over WebSocket, and the claimant UI only updated after a manual refresh.

## 5. What was verified, and the environment limit

- Verified: configuration values, the absence of Debezium from the default scripts, the service's own log statement, and (earlier) an empty `claim-events` topic after a claim creation.
- Not verified in the final run: a live two-browser WebSocket assertion, because the 8 GB host / 2 GB Docker VM could not run Kafka, ZooKeeper, Debezium, PostgreSQL, Redis, Keycloak and both JVMs at the same time. The configuration fault is independent of that constraint.
- The UI continues to display `Connection status: Live` because it reflects the WebSocket handshake, not whether domain events are produced.
