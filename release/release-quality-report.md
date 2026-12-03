# Release Quality Report

**Release candidate:** order, allocation and payment data, plus the cutover from `legacy_orders`
**Author:** Bankah | **Date:** 2026-12-02 | **Assessed against:** `docs/test-strategy.md` v1.0

## Recommendation: NO-GO

**Do not release this candidate, and do not cut over the legacy orders.** Three open S2 defects sit on the money and migration paths, and the strategy's exit criteria require zero. A GO becomes possible once the conditions at the end are met.

## Why

1. **A buyer is recorded as paying twice.** Order 4 shows 45,000 USD paid against a 22,500 USD total (DEF-001). If the provider confirms two captures, this is an S1 and a real overcharge.
2. **A wrong amount is waiting to be charged.** Order 6 is billed 9,500 GHS for goods worth 9,000 GHS (DEF-002). The order is unpaid, so it can be fixed cheaply now and only by refund later.
3. **The migration loses and alters data silently.** One order is missing and one amount changed, so EUR totals differ by 4,700 (DEF-004). The failure is invisible unless someone runs the reconciliation.
4. The pattern matters more than the sample: duplicates, a copied bad total and a dropped row come from unprotected write paths, so more of the same should be expected in production-sized data.

## Exit criteria

| Criterion | Target | Actual | Met |
|---|---|---|---|
| Open S1 defects | 0 | 0 (DEF-001 may escalate) | Yes, provisionally |
| Open S2 defects | 0 | 3 (DEF-001, 002, 004) | **No** |
| Checks for risks 1 to 5 return 0 rows | all | `checks.sql`: 7 of 11 return rows. `migration.sql`: 5 of 6 show a discrepancy | **No** |
| Migration reconciles exactly | 0 differences | Counts 10 vs 9. EUR 27,700 vs 23,000 | **No** |
| Open S3 have owner and workaround | all | 1 filed (DEF-003), 2 unfiled issues below | Partly |
| Exploratory session per top-3 risk | 3 | 1 session covering risks 1 to 5 | Partly |
| Regression scripts rerun on final candidate | yes | Scripts exist and run clean on a fresh database. No final candidate yet | Not applicable yet |

## Risk status

| Rank | Risk | Status | Basis |
|---|---|---|---|
| 1 | Duplicate or wrong payments | **Red** | DEF-001 |
| 2 | Migration | **Red** | DEF-004 |
| 3 | Wrong amounts or currency | **Red** | DEF-002. Currency checks pass |
| 4 | Order workflow | **Amber** | DEF-003, S3 |
| 5 | Allocation | **Amber** | Two unfiled S3 issues (below) |
| 6 | Unauthorised changes | **Not assessed** | No API or access-control testing in this assessment |
| 7 | Reference data | **Green** | Link and currency checks pass. Limited scope |

## Defects

| ID | Title | Severity | Priority | Status |
|---|---|---|---|---|
| DEF-001 | Payment sync records `PSK-1004` twice (45,000 USD vs 22,500 USD) | S2 | P1 | Open |
| DEF-002 | Order 6 total 9,500 GHS vs 9,000 GHS expected | S2 | P1 | Open |
| DEF-003 | Order 5 goes DELIVERED to IN_TRANSIT. Order 4 status out of step with history | S3 | P2 | Open |
| DEF-004 | Migration drops order 10, changes order 2, EUR differs by 4,700 | S2 | P1 | Open |

**Found but not yet written up (both S3):** order 3 has 18 MT allocated against 20 MT ordered while IN_TRANSIT; allocation 9 points at order 99, which does not exist.

## What was not tested (known gaps)

- UI and API behaviour of this product: no environment was available, so defects are proven at the data level only.
- Access control (risk 6), performance, and anything above sample-data volume. The dataset has 9 orders.
- Provider-side payment records. Whether `PSK-1004` was charged twice is unknown.
- Concurrency, such as two callbacks arriving at the same instant.

A clean result on these would still not make the data findings go away. A bad result would add to them.

## Conditions to move to GO

1. DEF-001, DEF-002 and DEF-004 fixed and verified, with the matching checks returning 0 rows.
2. The provider's records for `PSK-1004` reviewed. A confirmed double capture is refunded, and DEF-001 is rated S1 until then.
3. A decision recorded on legacy order 10 (migrate or exclude) and on the correct total for order 2.
4. The migration reconciliation run on the final candidate with zero differences, and attached to the release record.
5. DEF-003 and the two allocation issues assigned an owner and a target release.
6. At least one API pass on payments with a replayed callback, to confirm the DEF-001 fix.

## Options if the business needs a date

| Option | What ships | Risk left |
|---|---|---|
| A. Wait for fixes (recommended) | Full release after the conditions above | None beyond the known S3 items |
| B. Release without the legacy cutover | New orders only, with DEF-001 and DEF-002 fixed first | Two systems of record. Reporting is split |
| C. Release as is | Everything | Not recommended. Buyers can be double charged and orders lost |

Option C would need a named executive to accept the risk in writing.

## Sign-off

Prepared by: Bankah, 2026-12-02. Recommendation: **NO-GO**. Review this report again after DEF-001, 002 and 004 are marked fixed.
