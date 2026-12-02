-- migration.sql: reconcile legacy_orders (source) against orders (target).
-- Keys: id. Source has no currency, so sums are grouped by the buyer's currency.

-- CHECK: row counts
-- DETECTS: rows lost or added during migration
-- EXPECTED: source_rows = target_rows
SELECT (SELECT COUNT(*) FROM legacy_orders) AS source_rows,
       (SELECT COUNT(*) FROM orders)        AS target_rows,
       (SELECT COUNT(*) FROM legacy_orders) - (SELECT COUNT(*) FROM orders) AS difference;

-- CHECK: total amount per currency
-- DETECTS: money that does not reconcile (missing rows or changed amounts)
-- EXPECTED: difference = 0 for every currency
SELECT b.currency,
       SUM(l.total_amount) AS source_total,
       (SELECT COALESCE(SUM(o.total_amount), 0) FROM orders o WHERE o.currency = b.currency) AS target_total,
       SUM(l.total_amount)
         - (SELECT COALESCE(SUM(o.total_amount), 0) FROM orders o WHERE o.currency = b.currency) AS difference
FROM legacy_orders l
JOIN buyers b ON b.id = l.buyer_id
GROUP BY b.currency;

-- CHECK: missing rows (in source, not in target)
-- DETECTS: orders dropped by the migration
-- EXPECTED: 0 rows
SELECT l.*
FROM legacy_orders l
LEFT JOIN orders o ON o.id = l.id
WHERE o.id IS NULL;

-- CHECK: changed rows (same id, different values)
-- DETECTS: values altered in transit
-- EXPECTED: 0 rows
SELECT l.id,
       l.buyer_id AS source_buyer_id,       o.buyer_id AS target_buyer_id,
       l.crop AS source_crop,               o.crop AS target_crop,
       l.quantity_mt AS source_quantity_mt, o.quantity_mt AS target_quantity_mt,
       l.total_amount AS source_total,      o.total_amount AS target_total
FROM legacy_orders l
JOIN orders o ON o.id = l.id
WHERE l.buyer_id <> o.buyer_id
   OR l.crop <> o.crop
   OR l.quantity_mt <> o.quantity_mt
   OR l.total_amount <> o.total_amount;

-- CHECK: extra rows (in target, not in source)
-- DETECTS: orders that appeared from nowhere (test data, duplicates, double import)
-- EXPECTED: 0 rows
SELECT o.id, o.buyer_id, o.crop, o.quantity_mt, o.total_amount
FROM orders o
LEFT JOIN legacy_orders l ON l.id = o.id
WHERE l.id IS NULL;

-- CHECK: migrated totals that were already wrong in the source
-- DETECTS: bad source data copied faithfully (matches the source, so the changed-rows check cannot see it)
-- EXPECTED: 0 rows
SELECT o.id AS order_id, o.total_amount AS migrated_total, o.quantity_mt * o.unit_price AS expected_total
FROM orders o
JOIN legacy_orders l ON l.id = o.id
WHERE l.total_amount = o.total_amount
  AND ROUND(o.total_amount, 2) <> ROUND(o.quantity_mt * o.unit_price, 2);
