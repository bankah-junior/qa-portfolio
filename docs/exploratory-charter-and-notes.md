# Exploratory Charter and Session Notes

## Charter

**Explore** the order, allocation, payment and status-history data **with** SQL queries, comparing tables against each other and against the workflow rules, **to discover** integrity problems that would put money or fulfilment at risk in a release.

| Field | Value |
|---|---|
| Tester | Bankah |
| Date | 2026-12-02 |
| Timebox | 60 minutes, one session |
| Target risks | 1 duplicate or wrong payments, 2 migration, 3 amounts, 4 workflow, 5 allocation (see `test-strategy.md`) |
| Data | `sql/seed.sql` loaded into a clean SQLite file (9 orders, 8 payments, 9 allocations, 10 legacy orders) |
| Tools | DB Browser for SQLite, `sql/checks.sql` as a starting point |

**Test ideas used (heuristics):** duplicates (same key twice), orphans (child with no parent), boundaries and arithmetic (quantity x price), state transitions (every step against the allowed list), reconciliation (source vs target, by count and by sum), cross-table agreement (order vs history vs payment).

**Out of the session:** UI, API behaviour, provider dashboards, access control.

## Session notes

Tags: **BUG** (filed), **ISSUE** (real problem, not yet filed), **Q** (question for the product owner), **OK** (checked, fine).

**Payments**
- BUG: provider reference `PSK-1004` appears twice for order 4, one minute apart (payments 4 and 5, both SUCCESS). Recorded 45,000 USD against a 22,500 USD order. Filed as DEF-001.
- OK: every other payment matches its order on amount and currency.
- OK: every PAID, IN_TRANSIT or DELIVERED order has a successful payment.
- OK: refund on cancelled order 8 and failed payment on order 9 are consistent with their order status.
- Q: does the duplicate mean the provider charged twice, or did only our system record twice? Records alone cannot tell.

**Amounts**
- BUG: order 6 total is 9,500 GHS, but 30 MT x 300 = 9,000 GHS. Filed as DEF-002.
- Noticed that `legacy_orders` holds the same 9,500, so the error is older than the migration.
- OK: all other totals equal quantity x price. Order currency matches buyer currency for all nine orders.

**Workflow**
- BUG: order 5 goes DELIVERED to IN_TRANSIT on 2026-09-22. Not in `allowed_transitions`. Filed as DEF-003.
- BUG (related): order 4 is PAID in `orders`, but its latest history row is IN_TRANSIT. Written up inside DEF-003.
- OK: all other histories follow the allowed path.
- Q: is there a legitimate "return" flow that the transitions table is missing?

**Allocation**
- ISSUE: order 3 needs 20 MT but only 18 MT is allocated, and it is already IN_TRANSIT. Possible short shipment. Not yet filed.
- ISSUE: allocation 9 points at order 99, which does not exist (7 MT for grower 3). Not yet filed.
- OK: cancelled order 8 has no allocation, and pending order 7 is fully allocated.

**Migration**
- BUG: 10 legacy rows, 9 migrated. Legacy order 10 (cowpea, 4,200 EUR) is missing. Filed as DEF-004.
- BUG: order 2 is 13,500 in legacy and 13,000 after migration. 25 MT x 520 = 13,000, so the new value is arithmetically right. Filed inside DEF-004.
- Result: EUR totals differ by 4,700 (27,700 vs 23,000). USD and GHS reconcile exactly.
- Q: was order 10 excluded on purpose (for example, cowpea no longer sold)?

## PROOF debrief

**Past:** One session on the data layer. I started with the duplicate, orphan and arithmetic ideas, then moved to state transitions and finally to migration reconciliation, because the first checks pointed at money.

**Results:** Four defects filed (two money-path S2, one migration S2, one workflow S3), two further issues noted but not filed, and several areas confirmed clean. The strongest finding is DEF-001, because it can mean a real double charge.

**Obstacles:** No access to the provider's records, so I cannot prove whether money moved twice. No UI or API in scope, so I cannot say how the defects show up to a user. `legacy_orders` has no currency column, so reconciliation had to borrow the buyer's currency. The dataset is tiny, so volume-related defects stay invisible.

**Outlook:** Next sessions: (1) payments through the API with a replayed webhook, to confirm the cause of DEF-001; (2) workflow through the UI, trying to reproduce the backwards transition; (3) a second pass on allocation once the two unfiled issues have owners. Needs: provider logs for `PSK-1004` and a decision on order 10.

**Feelings:** Confident in the data findings, since each one has a query and output behind it. Uneasy about payments: the duplicate looks like a retry problem, and similar problems are probably waiting on paths this dataset does not cover.
