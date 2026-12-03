# DEF-003: Order 5 moves from DELIVERED back to IN_TRANSIT, a transition the workflow does not allow

| Field | Value |
|---|---|
| Severity | **S3 Medium** |
| Priority | **P2**, fix in the next release |
| Status | Open |
| Area | Order workflow |
| Found by | `sql/checks.sql` (invalid status transitions, order status disagrees with history) |
| Date | 2026-12-02 |
| Environment | SQLite database built from `sql/seed.sql` |

## Summary
An order that was delivered is reopened. The transition is not in `allowed_transitions`, so the application, or a manual edit, bypasses the workflow rules. A related check shows `orders.status` out of step with history for order 4.

## Steps to reproduce
1. Load `sql/seed.sql` into a clean SQLite file.
2. Run "invalid status transitions in history" in `sql/checks.sql`.
3. Run "order status disagrees with latest history entry".

## Expected
Every history step appears in `allowed_transitions`, and `orders.status` equals the latest history status.

## Actual
```
order_id | from_status | to_status  | changed_at
5        | DELIVERED   | IN_TRANSIT | 2026-09-22 09:15

order_id | order_status | latest_history_status | changed_at
4        | PAID         | IN_TRANSIT            | 2026-09-16 06:45
```
Order 5 was DELIVERED on 2026-09-21 12:00 and is IN_TRANSIT again a day later. Order 4 shows PAID, but history says it left for transit on 2026-09-16.

## Severity rationale
- **Not S2:** no money is wrong. Both orders have a correct, successful payment.
- **Not S4:** state is unreliable, so reports, buyer notifications and anything triggered by DELIVERED can fire wrongly or twice.
- **S3:** wrong state with limited impact, and an easy workaround (correct the status by hand).
- **P2:** worth fixing soon, but it does not block cutover.

## Impact
Buyers see the wrong delivery status. Delivery metrics and payout triggers tied to DELIVERED may be wrong. The order 4 mismatch means the order list and the history disagree about the same order.

## Suspected cause (hypothesis, not confirmed)
Status updates do not validate against `allowed_transitions`. For order 4, the history row was written without updating `orders.status`, or the two writes are not in one transaction.

## Suggested fix
Validate every status change against `allowed_transitions`. Write `orders.status` and the history row in one transaction. Correct orders 4 and 5 after confirming their real state with operations.

## How to verify the fix
Both queries return 0 rows. An attempt to move an order from DELIVERED to IN_TRANSIT is rejected.
