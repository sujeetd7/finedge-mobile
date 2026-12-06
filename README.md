# FinEdge Mobile

Standalone React Native CLI app in `C:\AgenticAI\finedge-mobile`. Native UI and
platform tooling stay here; shared auth, validation, payment API and state
logic come from the headless `@finedge/core` package in
`C:\AgenticAI\finedge-framework`.

## Setup and run

Requires Node.js 22.11+, pnpm, Android Studio with Android SDK 36, Java 17,
and an Android emulator/device. Build and publish the local core package with
yalc before installing the mobile dependencies:

```powershell
Set-Location C:\AgenticAI\finedge-framework
pnpm install
pnpm build
pnpm dlx yalc publish

Set-Location C:\AgenticAI\finedge-mobile
pnpm dlx yalc add @finedge/core
npm install
npm run typecheck
npm test
npm run lint
npm run android
```

`.env.example` documents the optional `API_BASE_URL`; the default points to a
non-routable development placeholder. Do not put secrets in this client-side
environment file. `npm run android` starts Metro and installs the app on the
running emulator or connected device. The iOS project is generated too, but
iOS builds require macOS and Xcode.

After changing framework code, rebuild and refresh the local package:

```powershell
Set-Location C:\AgenticAI\finedge-framework
pnpm build
pnpm dlx yalc push
Set-Location C:\AgenticAI\finedge-mobile
npm install
```

The `.yalc` package copy is local and ignored by Git; run the setup commands
above after cloning before `npm install`.

## Day 08 foundation

- **Status:** IMPLEMENTED_NOT_VALIDATED until Android build and device smoke
  verification complete.
- **WHAT:** Login and Home shells with typed native-stack navigation,
  environment configuration, and integration with framework authentication
  and payment APIs.
- **WHY:** Keep business rules/contracts consistent across FinEdge clients
  without adding React Native dependencies to the shared framework.
- **HOW:** `App.tsx` provides the core Redux store and binds the shared
  in-memory auth service. Login uses the core `LoginInputSchema` and
  `AuthUser` contract; Home calls `useGetPaymentsQuery` and formats minor-unit
  amounts with the core currency helper. Local UI remains feature-based.
- **WHERE USED:** The auth feature owns the login presentation and delegates
  authentication to core. The home feature consumes the core RTK Query API and
  renders loading, retryable error, empty, and populated states.
- **Failure scenario:** Invalid email/password values show shared-schema field
  messages without authenticating. Invalid credentials remain on Login;
  payment query failures show a retry action.
- **Design trade-off:** Yalc supplies a local package copy rather than a
  workspace symlink, keeping React/Redux peer resolution in the mobile app.
  Core changes therefore require a build and `yalc push` before mobile sees
  them; publishing the package is a later release/distribution decision.

All providers and payment records are synthetic. The app does not process
funds or accept/store card credentials.

### Interview explanation

“I kept the React Native CLI app separate from the platform-neutral core, then
removed the mobile app’s duplicate login validation and demo repository. The
login screen now uses the core Zod schema and mock auth service; Home uses the
shared Redux store, RTK Query payment endpoint, and currency formatter. The
trade-off is a local yalc copy: it avoids native tooling in the core and peer
dependency collisions, but core changes must be built and pushed locally.
There are no real payment or auth providers in this foundation.”

Automated proof is `npm test` (core-backed login success, invalid input,
provider failure, normalization edge, and synthetic payment query),
`npm run typecheck`, and `npm run lint`. Manual proof: start an Android
emulator, run `npm run android`, verify Login and its validation/error states,
sign in with the displayed demo credentials, confirm synthetic payments on
Home, then sign out to Login.

## Day 11: Mobile payment history

**Status:** IMPLEMENTED_NOT_VALIDATED until the Android app is rebuilt and the
history/detail flow is smoke-tested on a device.

- **WHAT:** Added searchable, status-filtered transaction history with bounded
  FlatList pagination and a transaction detail screen with status timeline.
- **WHY:** Keep mobile rendering native while reusing the shared, validated
  payment-history contract and payment-detail data.
- **HOW:** Home links to Payment History; the history screen requests 20-item
  pages from `useGetPaymentHistoryQuery`, appends unique payment IDs, and
  virtualizes rows with a stable key extractor and bounded render window.
  Selecting a row opens Payment Detail, which calls `useGetPaymentQuery` and
  derives timeline labels through `buildPaymentStatusTimeline`.
- **WHERE USED:** The Home screen exposes the history entry point. Empty,
  loading, initial-error, retry, search, status-filter, refresh, and pagination
  states are handled in the payment feature; detail has loading, not-found,
  retryable-error, and successful timeline states.
- **Failure scenario:** A page request that fails preserves already loaded
  rows and shows a retry action; a missing payment displays a not-found state.
- **Trade-off:** Page-number pagination can shift when new records arrive, but
  works with the mock API and RTK Query page cache. A production backend with
  frequent inserts should return cursor tokens.
- **Interview explanation:** “I wired a real native history and detail flow
  instead of placing UI in the shared package. RTK Query owns each validated
  filter/page request, FlatList bounds mounted rows, and IDs deduplicate
  appended pages. The trade-off is offset pagination; cursor pagination is
  safer once concurrent inserts matter.”

The shared core update is distributed to this app through the documented
`yalc push` step. `FrameworkIntegration.test.ts` verifies the mobile app's
installed core copy returns a filtered page. Device proof still requires
`npm run android`, opening Home → Payment history → a transaction, and checking
search, status chips, pull-to-refresh, and end-of-list loading on the connected
Android device.

### Day 12: Create payment request

**Status:** VALIDATED by automated contract and screen tests. Android device
smoke testing was not performed because app launch permission was denied.

- **WHAT:** Added a payment request form, review step, and created/failed
  result state, plus a synthetic `POST /payments` API operation.
- **WHY:** Merchants need to prepare a request and inspect its customer,
  amount, currency, and method before submitting it; creation must remain
  distinct from actually charging a customer.
- **HOW:** The mobile feature validates with the shared
  `CreatePaymentInputSchema`, displays field-level errors, uses the shared
  confirmation preview, and submits through the typed RTK Query mutation. The
  mock API validates the same request schema and returns a `created`
  `PaymentRecord`; it never calls a payment provider. The confirmation handler
  uses a synchronous in-flight guard and disables its button while pending.
- **WHERE USED:** Home → Create payment request → Review payment → Request
  created or Request not created. Payment list queries are invalidated after
  successful creation.
- **Failure scenario:** Invalid amount, customer data, currency, or method
  remains on the form with the shared schema's field message. A rejected
  request shows a failure state with an explicit retry path.
- **Design trade-off:** The demo API keeps requests in memory, giving the app
  a complete contract-driven flow without a provider or persistence layer.
  The UI guard prevents repeat taps for one screen submission; production
  retries also need a server-enforced idempotency key.
- **Interview explanation:** “I used the existing platform-neutral payment
  schema and confirmation preview, then added a mock POST mutation at the
  core boundary. Native screens own form, review, pending, and result
  presentation. Creation returns status `created` only and never moves money.
  A local ref plus the disabled button blocks double taps; the trade-off is
  that durable idempotency must be implemented by the production API.”

Automated proof: `pnpm test` in `C:\AgenticAI\finedge-framework` (28 tests)
covers API creation, validation failure, and the minimum amount; mobile
`npm test -- --runInBand` (11 tests) covers form validation, success, failure,
and duplicate taps. `npm run typecheck` and `npm run lint` also pass. Device
smoke testing remains useful: from Home, create a synthetic request, review
its details, confirm once, and verify a `pay_demo_1050` created result.

## Platform overview screens

Home now links to native C4 architecture maps and a feature-status dashboard.
Both screens query the shared typed `usePlatformOverview` API, validate
feature search, and include loading, empty, retryable failure, refresh, and
loaded states. Architecture maps switch between context, container,
component, and code levels; feature status shows synthetic progress and
evidence. The core mock provider is sandbox-only and exposes no live provider
state or financial credentials. No customer screen is added.

Automated proof: `npm test -- --runInBand`, `npm run typecheck`, and
`npm run lint`. Device verification still requires opening Home →
Architecture and Home → Feature status on an Android or iOS build.

## Day 10: Quality and production-readiness checks

**Status:** Demo checks are implemented, but this is not evidence of production
readiness. The shared API is synthetic and in-memory; this repository has no
production service, native device E2E driver, or telemetry exporter.

After installing the local yalc core package, run `npm run check` for lint,
typecheck, architecture, component, integration, and API contract tests.
Test output, dashboard/metric evidence, and checklist status are in
[Day 10 evidence](docs/day-10-evidence.md). Individual test groups and
load-test scope are documented in
[production-readiness](docs/production-readiness.md); the architecture
decision is recorded in [ADR 0001](docs/adr/0001-mobile-boundaries-and-readiness.md).
The load test measures only the local mock and is not a production-capacity
claim. Tenant-isolation tests, durable idempotency, hosted service telemetry,
and real-device E2E remain release blockers.

## API explorer and app-shell API errors

**Status: IMPLEMENTED_NOT_VALIDATED.** Home links to an API explorer that
checks the configured server's liveness and readiness endpoints, reports
per-dependency status and correlation IDs, and opens the served OpenAPI YAML.
The app shell polls readiness only when `API_BASE_URL` is a non-placeholder
URL; an unavailable or degraded service produces an accessible banner with a
link to API status. Health errors are normalized and malformed health
responses are rejected rather than shown as healthy.

Automated checks: `npm test -- --runInBand` covers endpoint URL mapping,
health-schema validation, success/degraded/unavailable states, retry, contract
link failure, and shell-banner correlation details. Device navigation/network
smoke testing is still required; no device result is claimed.

The backend implementation belongs to the separate
[FinEdge backend](../finedge-backend/README.md) repository. Its current
runtime implements health and contract delivery only; payment data in this
mobile app still comes from the synthetic shared core. Health reachability is
not evidence that payments use the backend or that the system is production
ready. See [production-readiness](docs/production-readiness.md) for remaining
validation gates.

## Account overview and transaction history

**Status: IMPLEMENTED_NOT_VALIDATED.** Home → Accounts opens a native overview
of individual synthetic account balances; selecting an account opens its
transaction history. Both screens use the shared typed account API and include
loading, empty, validation, retryable failure, success, accessible controls,
and bounded paging. Search, direction, and date filters use the shared query
contract. Currency balances remain separate, and no credentials, account
numbers, or real transaction data are displayed.

Automated proof: `npm run check` (lint, typecheck, architecture checks, and 37
tests) passed. Android/iOS device smoke testing and integration with live
tenant-authorized backend routes remain outstanding; those routes are
contract-only, and the default provider is synthetic.
