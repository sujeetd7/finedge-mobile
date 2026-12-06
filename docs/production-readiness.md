# Day 10 production-readiness

## Current status

**Demo-ready checks only; not production-ready.** This repository is a React
Native client using synthetic `@finedge/core` payment data. The adjacent
FinEdge backend repository now has a Node HTTP runtime for liveness,
readiness, and OpenAPI delivery; identity and payment routes remain
contract-only. The API base URL shown in `.env.example` is a non-routable
placeholder and does not establish that a production server is configured or
being exercised. No real payment processing occurs.

## Day 10 recorded decision, SLO, and recovery

- **Architecture decision:** Keep native presentation/navigation in the mobile
  app and shared domain contracts in `@finedge/core`; enforce dependency
  direction and no import cycles with `npm run check`. Recorded in
  [ADR 0001](adr/0001-mobile-boundaries-and-readiness.md).
- **Operational metric/SLO candidate:** Payment API availability is at least
  **99.9% over a rolling 30 days**. Count successful responses over eligible
  API requests; exclude only documented caller-caused validation/auth 4xx
  responses. Measure at the service boundary. It is not measurable from this
  in-memory mock and has no production baseline.
- **Failure mode and recovery:** A synthetic create request rejected with
  `400 VALIDATION_ERROR`. Keep the request uncreated, show the field errors,
  correct the input, then resubmit in the sandbox and verify the returned
  record against the shared contract. Do not retry by changing to real
  provider data. Contract validation is covered by the API contract test;
  transport timeout-after-commit recovery remains unsupported until a real
  backend provides durable idempotency.

## Automated quality gates

After following the README's yalc setup for `@finedge/core`, run:

```powershell
npm run check
```

This runs ESLint, TypeScript `--noEmit`, the source architecture checker, and
the complete Jest suite. The checks include:

- **UI/component tests:** form validation, retryable failures, duplicate-tap
  protection, platform-screen state and retry behavior.
- **Integration tests:** the installed shared core's mock auth and RTK Query
  endpoints.
- **Contract tests:** request validation, tenant-field rejection in history
  query input, response schema validation, and normalized validation errors.
- **Architecture tests:** feature/shared dependency direction and circular
  imports across `src`.

Individual commands: `npm run test:unit`, `npm run test:integration`,
`npm run test:contract`, and `npm run test:architecture`. The architecture
command is a static TypeScript-AST scan; the unit selector is for UI/component
tests; API contract and integration tests remain separate.
The `check` command is the required local merge gate. A hosted CI job should
run it only after bootstrapping the local core package; this repository does
not currently contain an independently installable production API or core
source.

### Not currently automated

There is no native device E2E driver configured. A real device release smoke
must exercise sign-in failure/success, payment history, create-request
validation/success, and navigation on supported Android and iOS versions.
Component tests do not count as device E2E evidence.

Manual device smoke checklist (record device model, OS version, app build, and
date with release evidence):

1. Launch the app and submit incorrect demo credentials; verify Login remains
   visible and the error is actionable.
2. Sign in with the synthetic credentials displayed on Login; verify Home and
   navigation to Architecture, Feature status, and Payment history.
3. Open a history item and return; verify detail content and navigation.
4. Open Create payment, submit invalid/empty values, and verify field errors
   prevent review.
5. Submit valid synthetic details, review them, confirm once, and verify the
   result is `created` only and explicitly states that no customer is charged.
6. Confirm the test environment remains synthetic. Network outage injection
   and backend contract/tenant cases are not available in this mock app; use
   the service-level test plan below before any production integration.

The core mock does not authenticate tenants or persist records, so cross-tenant
authorization, server retries, idempotency under process restarts, and
network-failure behavior cannot be validated here. Do not release against
real tenant data until a service-level suite proves read/write isolation with
two separate authenticated tenants.

## Security and reliability release gates

- Use server-issued/authenticated identity as the tenant authority; never
  trust a tenant identifier supplied by a mobile request.
- Verify tenant A cannot list, search, read, update, or create against tenant
  B's resources, including guessed IDs and pagination/filter paths.
- Require server-side authorization on each payment operation; client-side
  navigation or filtering is not authorization.
- Add a durable idempotency key per create intent and test duplicate delivery,
  timeout-after-commit, retry, and concurrent duplicate requests against the
  real service before enabling automatic create retries.
- Verify TLS, token storage/refresh/revocation, expiry handling, and
  certificate/network error UX on supported devices before connecting real
  accounts. Never log access tokens, passwords, customer email, payment
  identifiers, or request bodies.
- Inject offline, timeout, 4xx/5xx, malformed response, and app-resume failures
  against a controllable service; confirm errors remain visible and retry
  actions do not silently turn failures into success.

## Observability candidates (not implemented)

The mobile app currently exports no structured logs, metrics, distributed
traces, or dashboards. The backend health runtime writes structured request
outcome logs with request ID, route, status, duration, and stable error code;
it has no metrics/tracing exporter or live dependencies to observe.

- **Structured event fields:** `timestamp`, `severity`, `service`, `environment`,
  `release`, `operation`, `outcome`, `error_code`, `duration_ms`,
  `trace_id`, and a non-PII opaque tenant reference when approved. Redact
  credentials, request/response bodies, customer data, and payment identifiers.
- **Metrics:** API request count by operation/status class, latency histogram,
  timeout/network error rate, client crash-free sessions, and idempotency
  conflict/replay counts. Do not use tenant IDs, payment IDs, or user input as
  metric labels.
- **Tracing:** propagate W3C `traceparent` through mobile request → gateway →
  service → persistence/provider. Sample successes; retain errors and slow
  traces under the approved privacy policy. Do not put PII in span attributes.
- **Dashboard panels:** request rate/error rate/latency percentiles, service
  availability against SLO, dependency health, create-vs-idempotent-replay
  counts, auth failures, crash-free sessions, and active release/version.
  Partition by environment and operation, not customer identity.

### Selected candidate SLO

This is a proposal only; confirm it against business requirements and
production traffic before adoption:

| Indicator | Candidate objective | Measurement needed |
| --- | --- | --- |
| Payment API availability | 99.9% successful non-client-error requests per 30 days | Server-side request outcome and denominator |

Exclude expected validation/auth rejections from availability only through
explicit, documented error classification. No current measurement can report
compliance with these targets.

## Reproducible local load check and measured result

Run after installing the yalc core package:

```powershell
npm run load:test
$env:LOAD_ITERATIONS = "250"
$env:LOAD_CONCURRENCY = "8"
npm run load:test
```

The script resets synthetic state, dispatches 250 create-payment requests and
250 matching history lookups through the Redux API at concurrency 8, and
reports elapsed time, throughput, p50/p95/max combined operation latency, and
failures as JSON. Override `LOAD_ITERATIONS` (1–5000) and
`LOAD_CONCURRENCY` (1–100) for repeatable test sizes.

**Latest recorded run (Windows development environment, Node v22.22.2; 250
iterations, concurrency 8):** 250/250 workflows succeeded; 500 API operations;
1,032.93 ms elapsed; 242.03 workflows/s; combined create+lookup latency p50
30.92 ms, p95 72.51 ms, max 99.36 ms. This measures only the in-memory mock,
with no network, server, database, device rendering, or production-scale
capacity implication. Results are hardware- and runtime-dependent.

## Runbook (demo client)

1. **Quality gate fails:** run the failed `npm run lint`, `npm run typecheck`,
   or Jest command directly. Confirm the local core yalc package is installed
   and rebuilt/pushed after framework changes; do not suppress a failed gate.
2. **App cannot reach configured API:** first confirm which provider is
   actually active. The current shared core endpoint is synthetic/in-memory;
   `API_BASE_URL` is not proof of network transport. Do not diagnose this demo
   as an outage of a production API.
3. **Create request shows an error:** retain the visible error code/message,
   do not repeatedly submit against a real service unless idempotency is
   confirmed, and check server-side request correlation once a real API is
   integrated. Current demo data is resettable and ephemeral.
4. **Suspected tenant data exposure:** stop use with real data, disable the
   affected operation at the service edge, preserve redacted request/trace
   references, notify the security owner, and investigate server-side
   authorization. Client filters are not a mitigation.
5. **Before production incident response:** add owners, on-call contacts,
   environment-specific disable/rollback controls, dashboards, alert links,
   and tested backend recovery procedures. They are intentionally unspecified
   until the real service and operators exist.
