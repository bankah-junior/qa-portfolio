# Defect 008 – Offline path skips validation, queuing invalid records that the online path rejects

| Field | Detail |
|---|---|
| **ID** | DEF-008 |
| **Title** | Submitting offline with an empty name, zero quantity, or missing date bypasses validation and queues the record |
| **Severity** | S2 Major |
| **Priority** | P2 |
| **Component** | Offline submit – form validation |
| **Found in** | Offline lab bug hunt (CF field delivery app) |
| **Automated test** | `ui-suite/ui/tests/offline-lab.spec.ts` → BUG-04 (marked `test.fail`) |

---

## Summary

The online submit path validates that the farmer name is not empty, the quantity is greater than zero, and the date is present. The offline submit path performs none of these checks. An invalid record is written to the outbox and later synced to the server, where it either fails at the API layer (causing a confusing late error) or is stored as corrupted data.

---

## Steps to reproduce

1. Open the CF field delivery app.
2. Switch to **Online**.
3. Leave name blank, set quantity to 0, and tap Submit.
4. Observe: the app shows validation errors and does not submit.
5. Switch to **Offline**.
6. Leave name blank, set quantity to 0, set any date, and tap Submit.
7. Observe: the app shows "Delivery submitted ✓" and queue increments to 1.
8. Switch to **Online** and tap Sync.
9. Check the server records table.

## Expected result

Step 7: The same validation errors shown in step 4. Queue remains at 0. Invalid records must not be queued.

## Actual result

Step 7: The record is accepted and queued. After sync (step 8), the server table shows a row with an empty farmer name and "NaN" in the MT column.

---

## Root cause

In `submit()`, validation only runs on the online branch. The offline branch writes to the queue before the validation block is reached:

```js
function submit() {
  var rec = { name: ..., qty: parseFloat(raw), ... };

  if (app.net === "offline") {
    app.queue.push(rec);          // ← queued before any validation
    msg("bhMsg", t().ok, "ok");
    return;
  }

  // Validation only runs here — online path only
  var e = [];
  if (!rec.name) e.push(ERR.name);
  if (!(rec.qty > 0)) e.push(ERR.qty);
  if (!rec.date) e.push(ERR.date);
  if (e.length) { msg("bhMsg", e.join(". ") + ".", "err"); return; }
  ...
}
```

---

## Fix

Move validation above the network check so it runs on all paths:

```js
function submit() {
  var rec = { name: ..., qty: parseFloat(raw), ... };

  // Validate first, regardless of network state
  var e = [];
  if (!rec.name) e.push(ERR.name);
  if (!(rec.qty > 0)) e.push(ERR.qty);
  if (!rec.date) e.push(ERR.date);
  if (e.length) { msg("bhMsg", e.join(". ") + ".", "err"); return; }

  if (app.net === "offline") {
    app.queue.push(rec);
    msg("bhMsg", t().queued, "ok");   // distinct queued message (see DEF-006)
    return;
  }
  ...
}
```

The server should also validate on receipt (defence in depth), but the client fix prevents garbage from ever entering the queue.

---

## Impact

Invalid records that reach the server create data integrity problems: NaN values in MT calculations produce wrong payout figures, and empty farmer names cannot be attributed to an account. If the server rejects them, the sync fails silently with no user-visible error (compounding DEF-007). If the server accepts them, corrupted data enters the production database.
