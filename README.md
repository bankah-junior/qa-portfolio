# QA Portfolio

[![quality-gate](https://github.com/bankah-junior/qa-portfolio/actions/workflows/quality-gate.yml/badge.svg)](https://github.com/bankah-junior/qa-portfolio/actions/workflows/quality-gate.yml)

An end-to-end QA portfolio covering API testing, UI automation, accessibility auditing, SQL data validation, security checklists, offline-first testing, exploratory testing, defect reporting, and release assessment. Each suite is self-contained and runnable locally.

## Repository layout

```
qa-portfolio/
├── api/                        # API tests: Postman collection + Newman runner
├── ui-suite/                   # UI tests: Playwright + TypeScript (login, checkout, a11y, offline)
├── sql/                        # Data validation: SQLite checks and migration reconciliation
├── mobile-field-offline/       # Offline-first: sync flow diagrams, device matrix, 8 test scenarios
├── defects/                    # Defect reports (DEF-001 – DEF-008)
├── docs/                       # Test strategy, exploratory notes, security checklist, accessibility audit
├── release/                    # Release quality report
└── .github/workflows/          # CI: quality-gate pipeline
```

---

## API suite (`api/`)

Postman collection for [Restful-Booker](https://restful-booker.herokuapp.com), run by Newman. Covers 28 requests and 63 assertions across authentication, CRUD, negative auth, idempotency, and cleanup.

```bash
cd api
npm install
npm test
```

Reports land in `reports/api/` — HTML and JUnit XML.

See [`api/README.md`](api/README.md) for the full request inventory and known API defects.

---

## UI suite (`ui-suite/`)

Playwright tests in TypeScript for [SauceDemo](https://www.saucedemo.com). Page-object pattern throughout; no `waitForTimeout` in functional tests.

| Spec | What it covers |
|---|---|
| `login.spec.ts` | Valid login, locked-out user, wrong credentials |
| `checkout.spec.ts` | Full add-to-cart → checkout flow |
| `states.spec.ts` | Cart state, sorting, product page |
| `network.spec.ts` | Network resilience — offline, slow 3G |
| `a11y.spec.ts` | axe-core WCAG 2.1 AA scan: login, inventory, cart, checkout step 1 |
| `offline-lab.spec.ts` | 4 offline bug-hunt tests (marked `test.fail()` — bugs open, see DEF-005–008) |

```bash
cd ui-suite
npm install
npx playwright install chromium
npm test
```

See [`ui-suite/README.md`](ui-suite/README.md) for the full test list.

---

## SQL data validation (`sql/`)

Integrity checks and migration reconciliation for a produce-trading platform (orders, payments, allocations, status history). Written for SQLite and runnable in DB Browser for SQLite.

| File | Purpose |
|---|---|
| `seed.sql` | Creates all tables and loads sample data |
| `checks.sql` | 11 integrity checks (duplicates, orphans, arithmetic, workflow, allocation) |
| `migration.sql` | Reconciles `legacy_orders` against `orders`: counts, sums, missing, changed, extra |

Checks that return 0 rows are healthy. The seed data contains planted defects.

See [`sql/README.md`](sql/README.md) for instructions and all 11 findings.

---

## Mobile, field and offline (`mobile-field-offline/`)

Documentation and test scenarios for offline-first field apps in a low-connectivity context (Ghana).

| File | Contents |
|---|---|
| [`sync-flow.md`](mobile-field-offline/sync-flow.md) | Mermaid diagrams of the happy-path sync flow and all 9 failure modes, with the idempotency key explained |
| [`device-network-matrix.md`](mobile-field-offline/device-network-matrix.md) | 4-tier device matrix (low-end Android → desktop), 6 network conditions, coverage map, simulation vs. real-device strategy |
| [`offline-scenarios.md`](mobile-field-offline/offline-scenarios.md) | 8 test scenarios for "farmer submits a delivery offline then reconnects" — each with steps, expected result, and SQL evidence to check |

---

## Defect reports (`defects/`)

| ID | Title | Severity | Status |
|---|---|---|---|
| [DEF-001](defects/001-sync-duplicates.md) | Payment sync records `PSK-1004` twice — 45,000 USD against a 22,500 USD order | S2 (escalate to S1) | Open |
| [DEF-002](defects/002-order-total-mismatch.md) | Order 6 total is 9,500 GHS but 30 MT × 300 GHS = 9,000 GHS | S2 | Open |
| [DEF-003](defects/003-illegal-status-transition.md) | Order 5 moves from DELIVERED back to IN_TRANSIT | S3 | Open |
| [DEF-004](defects/004-migration-loses-and-alters-orders.md) | Migration drops order 10 and changes order 2 — EUR totals differ by 4,700 | S2 | Open |
| [DEF-005](defects/005-offline-duplicate-on-double-sync.md) | Double-tap sync creates duplicate delivery records → duplicate payouts | S1 Critical | Open |
| [DEF-006](defects/006-offline-misleading-submitted-status.md) | Offline submit shows false "Delivery submitted ✓" before server contact | S2 Major | Open |
| [DEF-007](defects/007-flaky-sync-silent-data-loss.md) | Flaky 3G sync clears the queue after partial failure — records lost silently | S1 Critical | Open |
| [DEF-008](defects/008-offline-validation-skipped.md) | Offline path queues records with empty name and zero quantity that online rejects | S2 Major | Open |

DEF-005–008 each have a corresponding `test.fail()` test in `ui-suite/ui/tests/offline-lab.spec.ts` that proves the bug is reproducible and will catch a regression if the fix is incomplete.

---

## Docs (`docs/`)

| File | Contents |
|---|---|
| [`test-strategy.md`](docs/test-strategy.md) | Risk-ranked test strategy for the order, payment, and migration release |
| [`exploratory-charter-and-notes.md`](docs/exploratory-charter-and-notes.md) | 60-minute exploratory session on the data layer with PROOF debrief |
| [`security-checklist.md`](docs/security-checklist.md) | 28-item QA security checklist across RBAC, IDOR, session, input, uploads, data exposure, and audit trail |
| [`accessibility.md`](docs/accessibility.md) | Full accessibility audit of SauceDemo: axe automation + keyboard-only pass + NVDA screen reader pass. Four findings with WCAG references. |
| [`a11y-findings.md`](docs/a11y-findings.md) | Concise finding log from the axe automated scan |

---

## Release quality report (`release/`)

[`release/release-quality-report.md`](release/release-quality-report.md) — full assessment against exit criteria. Recommendation: **NO-GO**. Three open S2 defects on the money and migration paths.

---

## CI pipeline

The quality-gate workflow runs on every push, pull request, and weekday at 06:00 UTC.

| Job | What it does |
|---|---|
| `api` | Runs Newman, uploads HTML and JUnit reports |
| `ui` | Runs Playwright tests, uploads the HTML report |
| `gate` | Fails unless both jobs passed — set as a required check in branch protection |

The weekday schedule catches silent regressions from changes on the Restful-Booker or SauceDemo side.
