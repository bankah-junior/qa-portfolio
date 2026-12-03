# DEF-001: Payment sync records provider reference PSK-1004 twice, so order 4 shows 45,000 USD paid against a 22,500 USD total

| Field | Value |
|---|---|
| Severity | **S2 High** (escalate to S1 if the provider confirms two captures) |
| Priority | **P1**, fix before release |
| Status | Open |
| Area | Payments |
| Found by | `sql/checks.sql` (duplicate payment references), confirmed by exploratory session |
| Date | 2026-12-02 |
| Environment | SQLite database built from `sql/seed.sql` |

## Summary
The same provider payment is stored as two successful payments. This is the signature of a webhook delivered twice and processed twice.

## Steps to reproduce
1. Create a clean SQLite file and run `sql/seed.sql`.
2. Run the first query in `sql/checks.sql` (duplicate payment references).
3. Run the second query (orders paid more than their total).

## Expected
One row per provider reference. Successful payments for an order add up to at most the order total.

## Actual
```
provider_ref | order_id | times_recorded | total_recorded
PSK-1004     | 4        | 2              | 45000.0

id | order_id | provider_ref | amount  | currency | status  | created_at
4  | 4        | PSK-1004     | 22500.0 | USD      | SUCCESS | 2026-09-14 16:21
5  | 4        | PSK-1004     | 22500.0 | USD      | SUCCESS | 2026-09-14 16:22

order_id | total_amount | successful_paid_amount
4        | 22500.0      | 45000.0
```

## Severity rationale
- **Not S3:** the record says a buyer paid twice. Any report, payout or refund built on this data is wrong by 22,500 USD, and the fix is manual reconciliation.
- **Not S1 yet:** the data shows two records, not two charges. If the provider confirms one capture, no money is lost and this is a data-integrity defect. If it confirms two, this becomes S1 (buyer overcharged, grower payout at risk).
- **P1:** the same retry path will duplicate other payments, and one extra row can already trigger a double payout.

## Impact
Buyer overcharge or a wrong ledger. Possible double payout to the grower on order 4. Revenue reports overstate income.

## Suspected cause (hypothesis, not confirmed)
No uniqueness rule on `provider_ref` and no idempotent handling of the provider callback. The 1-minute gap fits a retry.

## Suggested fix
1. Add `UNIQUE(provider_ref)`.
2. Make callback handling idempotent: look up the reference first, and return success without inserting when it already exists.
3. Reconcile `PSK-1004` with the provider, refund if it was captured twice, and delete the duplicate row.

## How to verify the fix
Replay the same callback twice. Expect one payment row, and the first two queries in `sql/checks.sql` return 0 rows.
