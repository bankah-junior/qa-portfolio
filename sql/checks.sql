-- checks.sql: data-integrity checks. Every query should return 0 rows on healthy data.
-- Run one at a time (select the query, Ctrl+Return in DB Browser for SQLite).

-- CHECK: duplicate payment references
-- DETECTS: webhook delivered twice -> same provider_ref recorded twice -> double payout risk
-- EXPECTED: 0 rows
SELECT provider_ref, order_id, COUNT(*) AS times_recorded, SUM(amount) AS total_recorded
FROM payments
GROUP BY provider_ref
HAVING COUNT(*) > 1;

-- CHECK: orders paid more than their total
-- DETECTS: duplicate or extra successful payments -> buyer overcharged
-- EXPECTED: 0 rows
SELECT o.id AS order_id, o.total_amount, SUM(p.amount) AS successful_paid_amount
FROM orders o
JOIN payments p ON p.order_id = o.id AND p.status = 'SUCCESS'
GROUP BY o.id
HAVING SUM(p.amount) > o.total_amount;

-- CHECK: orphaned allocations
-- DETECTS: allocation points to an order that does not exist -> grower assigned volume for a phantom order
-- EXPECTED: 0 rows
SELECT a.id AS allocation_id, a.order_id, a.grower_id, a.quantity_mt
FROM allocations a
LEFT JOIN orders o ON o.id = a.order_id
WHERE o.id IS NULL;

-- CHECK: order total does not equal quantity x unit price
-- DETECTS: wrong total stored -> buyer billed incorrectly
-- EXPECTED: 0 rows
SELECT id AS order_id, quantity_mt, unit_price, total_amount,
       quantity_mt * unit_price AS expected_total,
       total_amount - quantity_mt * unit_price AS difference
FROM orders
WHERE ROUND(total_amount, 2) <> ROUND(quantity_mt * unit_price, 2);

-- CHECK: allocated quantity differs from ordered quantity
-- DETECTS: under- or over-allocation -> buyer short-shipped or growers oversold
-- EXPECTED: 0 rows (cancelled and not-yet-confirmed orders are excluded)
SELECT o.id AS order_id, o.status, o.quantity_mt AS ordered_mt,
       COALESCE(SUM(a.quantity_mt), 0) AS allocated_mt
FROM orders o
LEFT JOIN allocations a ON a.order_id = o.id
WHERE o.status NOT IN ('CANCELLED', 'PENDING')
GROUP BY o.id
HAVING ROUND(COALESCE(SUM(a.quantity_mt), 0), 3) <> ROUND(o.quantity_mt, 3);

-- CHECK: invalid status transitions in history
-- DETECTS: order moved backwards or skipped a step (e.g. DELIVERED -> IN_TRANSIT) -> broken workflow or manual DB edit
-- EXPECTED: 0 rows
SELECT h.order_id, previous.status AS from_status, h.status AS to_status, h.changed_at
FROM order_status_history h
JOIN order_status_history previous
  ON previous.order_id = h.order_id
 AND previous.id = (SELECT MAX(x.id) FROM order_status_history x
                    WHERE x.order_id = h.order_id AND x.id < h.id)
LEFT JOIN allowed_transitions t
  ON t.from_status = previous.status AND t.to_status = h.status
WHERE t.from_status IS NULL;

-- CHECK: order status disagrees with latest history entry
-- DETECTS: orders.status not updated (or history written without updating order) -> UI and reports show stale state
-- EXPECTED: 0 rows
SELECT o.id AS order_id, o.status AS order_status, h.status AS latest_history_status, h.changed_at
FROM orders o
JOIN order_status_history h
  ON h.order_id = o.id
 AND h.id = (SELECT MAX(x.id) FROM order_status_history x WHERE x.order_id = o.id)
WHERE o.status <> h.status;

-- CHECK: order currency differs from buyer currency
-- DETECTS: order created in the wrong currency -> wrong invoice and FX exposure
-- EXPECTED: 0 rows
SELECT o.id AS order_id, o.currency AS order_currency, b.currency AS buyer_currency
FROM orders o
JOIN buyers b ON b.id = o.buyer_id
WHERE o.currency <> b.currency;

-- CHECK: payment amount or currency differs from its order
-- DETECTS: partial or wrong-currency payment accepted as success -> revenue mismatch
-- EXPECTED: 0 rows
SELECT p.id AS payment_id, p.order_id, p.amount AS payment_amount, o.total_amount AS order_total,
       p.currency AS payment_currency, o.currency AS order_currency
FROM payments p
JOIN orders o ON o.id = p.order_id
WHERE p.status = 'SUCCESS'
  AND (p.amount <> o.total_amount OR p.currency <> o.currency);

-- CHECK: shipped or delivered orders with no successful payment
-- DETECTS: goods released without payment -> revenue leakage
-- EXPECTED: 0 rows
SELECT o.id AS order_id, o.status
FROM orders o
WHERE o.status IN ('PAID', 'IN_TRANSIT', 'DELIVERED')
  AND NOT EXISTS (SELECT 1 FROM payments p WHERE p.order_id = o.id AND p.status = 'SUCCESS');

-- CHECK: growers allocated a crop they do not farm
-- DETECTS: allocation to a grower with no farm for that crop -> unfulfillable commitment
-- EXPECTED: 0 rows (orphaned allocations are covered by their own check)
SELECT a.id AS allocation_id, a.order_id, a.grower_id, o.crop
FROM allocations a
JOIN orders o ON o.id = a.order_id
WHERE NOT EXISTS (SELECT 1 FROM farms f WHERE f.grower_id = a.grower_id AND f.crop = o.crop);
