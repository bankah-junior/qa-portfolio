# SQL Data Validation: Orders, Payments and Migration

Data-integrity checks and a legacy-to-new migration reconciliation for a produce-trading platform
(growers, farms, buyers, orders, allocations, payments, status history).

## Files

| File | Purpose |
|---|---|
| `seed.sql` | Creates all tables and sample data (with planted defects). Copied from the Lab's "Show seed". |
| `checks.sql` | 11 integrity checks. Each has `CHECK`, `DETECTS` and `EXPECTED` comments. |
| `migration.sql` | Reconciles `legacy_orders` against `orders`: counts, sums, missing, changed, extra. |

## How to run

1. Open DB Browser for SQLite and create a new, empty database (File > New Database, then cancel the table dialog).
2. Open the **Execute SQL** tab, load `seed.sql` and run it (Ctrl+Return). Then Write Changes (Ctrl+S).
3. Load `checks.sql`. Select one query at a time and run it with Ctrl+Return (executes the selection). Healthy data returns 0 rows.
4. Do the same with `migration.sql`.

## Findings

| # | Defect title | Check | Evidence | Severity |
|---|---|---|---|---|
| 1 | Payment webhook processed twice: `PSK-1004` recorded two times for order 4 | duplicate payment references | payments 4 and 5, one minute apart, 45,000 USD recorded for a 22,500 USD order | High |
| 2 | Buyer overcharged: order 4 has 45,000 USD in successful payments against a 22,500 USD total | orders paid more than their total | same root cause as #1; shows the financial impact | High |
| 3 | Orphaned allocation: allocation 9 references non-existent order 99 | orphaned allocations | grower 3 assigned 7 MT for an order that does not exist | Medium |
| 4 | Wrong order total: order 6 stored as 9,500 GHS but 30 MT x 300 = 9,000 | order total does not equal quantity x unit price | 500 GHS overstated; also copied faithfully into the migration (see #9) | High |
| 5 | Under-allocation: order 3 needs 20 MT but only 18 MT allocated | allocated quantity differs from ordered quantity | order is already IN_TRANSIT, so the shortfall is likely a short shipment | Medium |
| 6 | Illegal status transition: order 5 moved DELIVERED to IN_TRANSIT | invalid status transitions in history | history row 2026-09-22 09:15; not in `allowed_transitions` | Medium |
| 7 | Stale order status: order 4 is PAID but its history shows IN_TRANSIT | order status disagrees with latest history entry | `orders.status` not updated after the last history write | Medium |
| 8 | Migration dropped a row: legacy order 10 (cowpea, 4,200 EUR) missing from `orders` | row counts / missing rows | 10 source rows vs 9 target rows | High |
| 9 | Migration changed an amount: order 2 total is 13,500 in legacy but 13,000 in `orders` | changed rows | 500 EUR difference; the new value is the arithmetically correct one, so confirm which side is right | Medium |
| 10 | EUR totals do not reconcile: source 27,700 vs target 23,000 | total amount per currency | 4,700 EUR gap = 4,200 (finding 8) + 500 (finding 9) | High |
| 11 | Source error carried through migration: order 6 total matches legacy (9,500) but is wrong | migrated totals already wrong in source | the changed-rows check cannot see this; it needs the arithmetic check | Medium |

## Checks that passed (0 rows)

Order currency vs buyer currency, payment amount/currency vs order, shipped orders without a successful payment,
allocations to a grower who does not farm the crop, and extra rows in the target. They are kept so a regression shows up.

## Notes

- `legacy_orders` has no currency column, so sums are grouped by the buyer's currency. Amounts are never added across currencies.
- Findings 1 and 2 share a root cause, as do 8 to 10. They are listed separately because each check detects a different symptom.
