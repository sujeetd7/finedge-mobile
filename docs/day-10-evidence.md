# Day 10 deliverable evidence

**Evidence date:** 2026-12-05  
**Data boundary:** Synthetic records and mock/sandbox providers only. No
production service, tenant data, or payment provider was accessed.

## Checklist status

- [~] **Screen deliverable — partial.** The app has mock sign-in, feature
  navigation, synthetic C4 architecture maps, and a feature-status dashboard.
  The navigation stack does not yet enforce an authenticated-session gate on
  every feature route, and the diagrams/dashboard show synthetic data rather
  than a deployed architecture or live operations.
- [~] **Backend/domain deliverable — partial.** The shared core has Clean
  Architecture layers and injected ports for auth, merchant dashboard, and
  platform overview. Its payment API/workflow remains mock-focused and does
  not use the same complete feature-wise layer structure. The mobile
  environment config has a placeholder URL but no complete validated
  environment schema. API contracts and quality gates exist; this is not a
  production backend.
- [~] **Production/scale evidence — validated locally, not production-scale.**
  Mobile dependency-direction/cycle checks and API contract tests passed.
  The load test measures only the local in-memory mock; it is not evidence of
  production capacity. No hosted CI job, service telemetry, or real-device E2E
  result is attached.
- [~] **Attached evidence — partial.** Test output summary, synthetic
  dashboard/map references, mock load metric, and [ADR 0001](adr/0001-mobile-boundaries-and-readiness.md)
  are recorded below and in the linked docs. No runtime screenshot or live
  operational dashboard is available.

## Validation output

### Mobile app

Command:

```text
npm run check
```

Result:

```text
ESLint: passed
TypeScript tsc --noEmit: passed
Architecture: passed — 13 source modules; no forbidden dependencies or cycles
Jest: 4 suites passed, 18 tests passed, 0 failed
```

The component tests print React's existing `react-test-renderer` deprecation
warning; it does not fail the suite.

### Shared `@finedge/core`

Commands in `C:\AgenticAI\finedge-framework`:

```text
pnpm typecheck
pnpm test
```

Result:

```text
TypeScript tsc --noEmit: passed
tsup ESM, CJS, and declaration builds: passed
Node test runner: 34 tests passed, 0 failed
```

The core test fixture providers remain synthetic. Passing these tests does not
establish real-service authorization, tenant isolation, or availability.

### Mock load measurement

From `npm run load:test` (Node v22.22.2, Windows development environment):

```text
Workload: in-memory synthetic payment create + history lookup
Iterations: 250; concurrency: 8; API operations: 500
Succeeded: 250; failed: 0
Elapsed: 1032.93 ms; throughput: 242.03 workflows/s
Combined create+lookup latency: p50 30.92 ms; p95 72.51 ms; max 99.36 ms
```

This is a local benchmark only. It has no network, backend, database, device
rendering, or production-scale implication. Full procedure and limitations:
[production-readiness](production-readiness.md).

## Screen and dashboard evidence

- [App.tsx](../App.tsx) wires the mock authentication service and native stack.
- [HomeScreen.tsx](../src/features/home/presentation/HomeScreen.tsx) links
  payment history, create request, architecture maps, and feature status.
- [ArchitectureScreen.tsx](../src/features/platform/presentation/ArchitectureScreen.tsx)
  displays sandbox-labelled synthetic C4 levels.
- [FeatureStatusScreen.tsx](../src/features/platform/presentation/FeatureStatusScreen.tsx)
  displays synthetic counts, progress, and evidence; it is not an operational
  service-health dashboard.
- [PlatformScreens.test.tsx](../__tests__/PlatformScreens.test.tsx) exercises
  map levels, feature filtering, and retry/empty states.

No device screenshot, real telemetry dashboard, or production metric
measurement is available. The selected availability SLO is a candidate only;
see [production-readiness](production-readiness.md).

## Architecture note

The recorded decision is in [ADR 0001](adr/0001-mobile-boundaries-and-readiness.md):
native presentation/navigation stays in the mobile client, shared contracts
and business operations stay in the platform-neutral core, and the mobile
source graph is checked for forbidden dependencies and cycles.
