# ADR 0001: Mobile boundaries and production-readiness gates

- **Status:** Accepted for the Day 10 demo baseline; production release is not approved.
- **Date:** 2026-12-05

## Context

FinEdge Mobile is a React Native client consuming the locally installed
`@finedge/core` package. The current core payment API uses synthetic in-memory
data. There is no production transport, authenticated tenant context, durable
storage, server idempotency, telemetry exporter, dashboard, or device E2E
driver in this repository. A client-only test must not be presented as proof of
those service guarantees or production-scale performance.

## Decision

Keep native presentation and navigation in this app; share validated domain
contracts and business operations through `@finedge/core`. Enforce that
dependency boundary and reject cycles with architecture checks. Validate the
mobile/core boundary with contract tests, and run lint, typecheck, architecture
checks, and the complete Jest suite through `npm run check`.

Treat all current API and load-test results as mock-only. Do not retry
payment-creation requests automatically until the server enforces a durable
idempotency key and the client contract supports it. A UI in-flight guard
prevents duplicate taps in one mounted screen but is not a distributed
idempotency guarantee.

The backend must derive tenant scope from authenticated identity and enforce
authorization on every read and write. The client must not select tenant
identity from untrusted request fields. Cross-tenant tests require a real
authenticated service with at least two isolated tenants; they are a release
blocker, not something the mock can prove.

## Consequences

- **Day 10 operational SLO candidate:** payment API availability of at least
  99.9% over a rolling 30 days, measured at the service boundary. The synthetic
  in-memory provider cannot measure or demonstrate this objective.
- **Day 10 failure and recovery:** a create request rejected with
  `400 VALIDATION_ERROR` remains uncreated; surface the field errors, correct
  the synthetic input, and retry only in the sandbox. Timeout-after-commit
  recovery is blocked on durable server idempotency.
- A local `@finedge/core` yalc package is still required before install and
  quality gates can run.
- Tests cover source boundaries, shared schemas, mock API behavior, UI failure
  handling, and in-flight duplicate-tap protection.
- Device E2E, server contract tests, tenant-isolation tests, durable
  idempotency/retry tests, and production observability remain required before
  a production launch.
- The reproducible load script measures only the local in-memory mock. Its
  results are not a capacity forecast or an SLO baseline.

## Revisit when

The app is connected to a versioned production API, authenticated tenant
context and idempotency semantics are documented, and release telemetry plus
device automation are available. At that point add environment-backed
contract/security tests and device E2E jobs to the required release pipeline.
