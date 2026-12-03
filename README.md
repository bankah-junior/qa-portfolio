# QA Portfolio

[![quality-gate](https://github.com/bankah-junior/qa-portfolio/actions/workflows/quality-gate.yml/badge.svg)](https://github.com/bankah-junior/qa-portfolio/actions/workflows/quality-gate.yml)

A end-to-end QA portfolio covering API testing, UI automation, SQL data validation, exploratory testing, defect reporting, and release assessment. Each suite is self-contained and runnable locally.

## Repository layout

```
qa-portfolio/
├── api/                        # API tests: Postman collection + Newman runner
├── ui-suite/                   # UI tests: Playwright + TypeScript
├── sql/                        # Data validation: SQLite checks and migration reconciliation
├── defects/                    # Filed defect reports
├── docs/                       # Test strategy and exploratory session notes
├── release/                    # Release quality report
└── .github/workflows/          # CI: quality-gate pipeline
```

---

## API suite (`api/`)

Postman collection for [Restful-Booker](https://restful-booker.herokuapp.com), run by Newman. Covers 28 requests and 63 assertions across authentication, CRUD, negative auth, idempotency, and cleanup.

```bash
cd api
npm install
npm run api:test
```

Reports are written to `reports/api/` — an HTML report and a JUnit XML file.

See [`api/README.md`](api/README.md) for the full request inventory and known API defects.

---

## UI suite (`ui-suite/`)

Playwright tests in TypeScript for [SauceDemo](https://www.saucedemo.com). 15 tests across login, checkout, cart state, sorting, and network resilience. Page-object pattern throughout; no `waitForTimeout` anywhere.

```bash
cd ui-suite
npm install
npx playwright install chromium
npm test
```

See [`ui-suite/README.md`](ui-suite/README.md) for the full test list and filed UI defects.

---

## SQL data validation (`sql/`)

Integrity checks and migration reconciliation for a produce-trading platform (orders, payments, allocations, status history). Written for SQLite and runnable in DB Browser for SQLite.

| File | Purpose |
|---|---|
| `seed.sql` | Creates all tables and loads sample data |
| `checks.sql` | 11 integrity checks (duplicates, orphans, arithmetic, workflow, allocation) |
| `migration.sql` | Reconciles `legacy_orders` against `orders`: counts, sums, missing, changed, extra |

Checks that return 0 rows are healthy. The seed data contains planted defects — see `sql/README.md` for the full findings table.

See [`sql/README.md`](sql/README.md) for instructions and all 11 findings.

---

## Defect reports (`defects/`)

| ID | Title | Severity | Status |
|---|---|---|---|
| [DEF-001](defects/001-sync-duplicates.md) | Payment sync records `PSK-1004` twice — 45,000 USD paid against a 22,500 USD order | S2 (escalate to S1 if provider confirms two captures) | Open |
| [DEF-002](defects/002-order-total-mismatch.md) | Order 6 total is 9,500 GHS but 30 MT × 300 GHS = 9,000 GHS | S2 | Open |
| [DEF-003](defects/003-illegal-status-transition.md) | Order 5 moves from DELIVERED back to IN_TRANSIT — transition not allowed | S3 | Open |
| [DEF-004](defects/004-migration-loses-and-alters-orders.md) | Migration drops order 10 and changes order 2 — EUR totals differ by 4,700 | S2 | Open |

---

## Docs (`docs/`)

- [`docs/test-strategy.md`](docs/test-strategy.md) — risk-ranked test strategy for the order, payment, and migration release. Covers approach, severity/priority definitions, and entry/exit criteria.
- [`docs/exploratory-charter-and-notes.md`](docs/exploratory-charter-and-notes.md) — 60-minute exploratory session on the data layer: charter, session notes, and a PROOF debrief.

---

## Release quality report (`release/`)

[`release/release-quality-report.md`](release/release-quality-report.md) — full assessment of the release candidate against the exit criteria in the test strategy. Recommendation: **NO-GO**. Three open S2 defects sit on the money and migration paths.

---

## CI pipeline

The quality-gate workflow runs on every push, pull request, and weekday morning at 06:00 UTC (to catch drift in the external APIs).

| Job | What it does |
|---|---|
| `api` | Installs Newman globally, runs the Postman collection, uploads HTML and JUnit reports |
| `ui` | Installs dependencies, installs Chromium, runs Playwright tests, uploads the HTML report |
| `gate` | Fails unless both jobs passed — set this as a required check in branch protection |

The weekday schedule catches silent regressions caused by changes on the Restful-Booker or SauceDemo side, not in this codebase.
