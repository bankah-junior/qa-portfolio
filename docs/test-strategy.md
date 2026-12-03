# Test Strategy: Order, Payment and Migration Release

**Author:** Bankah | **Date:** 2026-12-02 | **Version:** 1.0

**System under test:** the produce-trading platform's order, allocation, payment and status-workflow data, plus the cutover from `legacy_orders`. The reference dataset is `sql/seed.sql`.
**Out of scope for this strategy:** visual design, performance at scale, mobile devices.

## Risks, ranked

Score = likelihood (1-5) x impact (1-5). Likelihood is judged from how often the failure happens in similar systems (retries, manual edits, one-off scripts).

| Rank | Risk | L | I | Score | Why it ranks here | How we test it | Level |
|---|---|---|---|---|---|---|---|
| 1 | Duplicate or wrong payments (webhook retries, partial amounts) | 4 | 5 | 20 | Direct money loss and buyer overcharge | Duplicate reference, overpaid and payment-vs-order checks | SQL, API |
| 2 | Legacy migration drops or alters orders | 4 | 4 | 16 | One-time event, hard to undo once cut over | Counts, per-currency sums, missing / changed / extra rows | SQL |
| 3 | Wrong order amounts or currency | 3 | 5 | 15 | Wrong invoice, flows into the payment amount | Quantity x price check, buyer currency check | SQL, UI |
| 4 | Order workflow broken (illegal transitions, status out of step with history) | 3 | 4 | 12 | Wrong shipments, wrong reports | Transition check against `allowed_transitions`, status-vs-history check | SQL, API, UI |
| 5 | Allocation does not match the order (short, orphaned) | 3 | 4 | 12 | Buyer short-shipped, growers oversold | Allocated vs ordered quantity, orphan check | SQL |
| 6 | Unauthorised changes to orders and payments | 2 | 5 | 10 | Low likelihood, severe impact | Negative auth tests per endpoint | API |
| 7 | Reference data gaps (growers without farms, bad links) | 2 | 2 | 4 | Limited blast radius | Join checks | SQL |

Effort follows the ranking: risks 1 to 3 get automated checks and manual exploration. Risk 7 gets only the automated checks.

## Approach

1. **Automated data checks** (`sql/checks.sql`, `sql/migration.sql`): fast, repeatable, run on every candidate build.
2. **Exploratory sessions** (`docs/exploratory-charter-and-notes.md`): charters aimed at the top risks, to find what the checks do not know to look for.
3. **API and UI automation** (`api/`, `ui/`): regression for the flows above once an environment is available.
4. **Defect triage:** every finding gets a severity, a priority and evidence.

## Severity and priority

| Severity | Meaning |
|---|---|
| S1 Critical | Money lost or exposed, data lost, or system unusable. No workaround. |
| S2 High | Wrong money or data on a core flow. Workaround is manual. |
| S3 Medium | Wrong state or data with limited impact. Easy workaround. |
| S4 Low | Cosmetic or documentation. |

Priority: **P1** fix before release, **P2** fix in the next release, **P3** backlog.

## Entry criteria (testing can start)

- Candidate build and schema deployed to a test environment with the reference data loaded.
- `allowed_transitions` and currency rules documented and agreed.
- Smoke check passes: seed loads on a clean database and every table has rows.
- Check scripts run without syntax errors on the target database.

## Exit criteria (release can be recommended)

- 0 open S1 and 0 open S2 defects.
- Every check for risks 1 to 5 returns 0 rows, or each remaining row has an approved explanation.
- Migration reconciles exactly: equal row counts, equal sums per currency, 0 missing, 0 changed, 0 extra.
- Every open S3 has an owner and a workaround.
- At least one exploratory session per top-3 risk is debriefed.
- Regression checks are scripted and rerun on the final candidate.

If any criterion is not met, the recommendation is **no-go**, or **conditional go** with named conditions and an owner for each.
