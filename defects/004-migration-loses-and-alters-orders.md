# DEF-004: Migration drops legacy order 10 and changes order 2 from 13,500 to 13,000, so EUR totals differ by 4,700

| Field | Value |
|---|---|
| Severity | **S2 High** |
| Priority | **P1**, blocks cutover |
| Status | Open |
| Area | Data migration |
| Found by | `sql/migration.sql` (counts, sums, missing, changed) |
| Date | 2026-12-02 |
| Environment | SQLite database built from `sql/seed.sql` |

## Summary
The migrated `orders` table has one row fewer than `legacy_orders`, and one migrated row has a different total. The two discrepancies add up exactly to the EUR difference.

## Steps to reproduce
1. Load `sql/seed.sql` into a clean SQLite file.
2. Run the row counts, total-per-currency, missing rows and changed rows queries in `sql/migration.sql`.

## Expected
Equal counts, equal sums per currency, no missing rows, no changed rows.

## Actual
```
source_rows | target_rows
10          | 9

currency | source_total | target_total
EUR      | 27700.0      | 23000.0
GHS      | 15400.0      | 15400.0
USD      | 68380.0      | 68380.0

id | buyer_id | crop   | quantity_mt | total_amount      (missing from orders)
10 | 2        | cowpea | 6.0         | 4200.0

id | source_total | target_total                          (changed)
2  | 13500.0      | 13000.0
```
Reconciliation of the EUR gap: 4,700 = 4,200 (order 10 missing) + 500 (order 2 changed).

## Severity rationale
- **Not S1:** nothing is lost for good. `legacy_orders` still holds both records, so the data can be recovered.
- **Not S3:** an order disappears without any error, and an amount changes silently. Both are wrong data on a core flow.
- **S2:** wrong data on a core flow, fixed by a manual correction and a rerun.
- **P1:** cutover cannot go ahead until the migration reconciles, because after cutover the legacy source stops being the system of record.

## Open question
Order 2: the new value (13,000) equals 25 MT x 520, so it is arithmetically correct and the legacy value is probably the wrong one. Product owner to confirm. Order 10: confirm whether the exclusion was intentional.

## Impact
A confirmed order (cowpea, buyer Noord Foods BV) would vanish from the new system. Revenue and receivables for EUR buyers would be understated by 4,700 EUR.

## Suspected cause (hypothesis, not confirmed)
A filter in the migration (for example on crop or status) excludes order 10. The changed amount looks like a recalculation during migration, not a copy.

## Suggested fix
Find the filter or transform that drops order 10. Make the migration copy values unchanged, or document recalculations and list every changed row in the migration log. Add the reconciliation script to the cutover checklist.

## How to verify the fix
`sql/migration.sql`: counts equal, per-currency sums equal, missing, changed and extra queries return 0 rows.
