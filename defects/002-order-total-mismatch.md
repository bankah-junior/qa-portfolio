# DEF-002: Order 6 total is 9,500 GHS but 30 MT x 300 GHS = 9,000 GHS

| Field | Value |
|---|---|
| Severity | **S2 High** |
| Priority | **P1**, fix before the order is paid |
| Status | Open |
| Area | Orders, pricing |
| Found by | `sql/checks.sql` (order total does not equal quantity x unit price) |
| Date | 2026-12-02 |
| Environment | SQLite database built from `sql/seed.sql` |

## Summary
A stored order total does not match its own quantity and unit price. The buyer would be billed 500 GHS more than the agreed price.

## Steps to reproduce
1. Load `sql/seed.sql` into a clean SQLite file.
2. Run the "order total does not equal quantity x unit price" query in `sql/checks.sql`.
3. Run the last query in `sql/migration.sql` to see the same value in `legacy_orders`.

## Expected
`total_amount` equals `quantity_mt * unit_price` for every order.

## Actual
```
order_id | quantity_mt | unit_price | total_amount | expected_total | difference | status
6        | 30.0        | 300.0      | 9500.0       | 9000.0         | 500.0      | CONFIRMED
```
`legacy_orders` also stores 9,500 for this order, so the migration copied the error.

## Severity rationale
- **Not S1:** the order is CONFIRMED and unpaid, so no money has moved yet. It is correctable.
- **Not S3:** a wrong amount on a core flow. The overcharge is 5.6% and will pass straight into the payment request.
- **S2:** wrong money on a core flow, with a manual workaround (edit the total).
- **P1:** the fix has to land before the buyer pays, or it becomes a refund.

## Impact
Buyer (Accra Agro Processors, GHS) is overbilled by 500 GHS. Disputes and refunds. Revenue and receivables overstated.

## Suspected cause (hypothesis, not confirmed)
The total is stored as an independent value and is not derived from quantity and price. The legacy copy carries the same figure, which suggests the error started in the source system or in manual entry.

## Suggested fix
Compute `total_amount` in one place (or add a CHECK constraint so a mismatch cannot be saved), and correct order 6 after confirming the agreed price with the buyer.

## How to verify the fix
The check returns 0 rows, and the last query in `sql/migration.sql` returns 0 rows.
