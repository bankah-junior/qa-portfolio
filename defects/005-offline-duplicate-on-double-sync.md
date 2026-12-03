# Defect 005 – Double-tap sync creates duplicate server records

| Field | Detail |
|---|---|
| **ID** | DEF-005 |
| **Title** | Double-tapping "Sync now" creates duplicate delivery records on the server |
| **Severity** | S1 Critical |
| **Priority** | P1 |
| **Component** | Offline sync – outbox queue / sync engine |
| **Found in** | Offline lab bug hunt (CF field delivery app) |
| **Automated test** | `ui-suite/ui/tests/offline-lab.spec.ts` → BUG-01 (marked `test.fail`) |

---

## Summary

When a user taps "Sync now" twice in rapid succession, two independent sync requests are dispatched for the same queued delivery. Because the queue is only cleared after a request completes, both requests fire before either has cleared the item. The server receives and stores two identical records, creating a duplicate delivery — and potentially a duplicate payout.

---

## Steps to reproduce

1. Open the CF field delivery app.
2. Switch network to **Offline**.
3. Fill in delivery: farmer name "Ama Mensah", quantity 10 kg, date 2026-12-01.
4. Tap **Submit**. Confirm queue shows 1.
5. Switch network to **Online**.
6. Tap **Sync now** twice quickly (within ~300 ms).
7. Wait 2 seconds for requests to settle.
8. Inspect the server records table.

## Expected result

One server record for Ama Mensah. The second sync tap is either ignored (button disabled during sync) or detected as a duplicate by an idempotency key and discarded.

## Actual result

Two identical server records appear for Ama Mensah. The queue shows 0 (cleared), but the server has 2 rows.

---

## Root cause

In `labs.js`, the `sync()` function:

```js
function sync() {
  if (!app.queue.length) return;
  var batch = app.queue.slice();   // snapshot of queue
  var left = batch.length;
  batch.forEach(function(r) {
    send(r, function() {
      if (--left === 0) {
        app.queue = app.queue.filter(...); // cleared only after ALL complete
      }
    });
  });
}
```

A second call to `sync()` before the first batch's callbacks fire sees `app.queue` still populated (not yet cleared) and dispatches the same records again. There is no in-flight guard and no idempotency key on the server.

---

## Fix

Two independent mitigations are needed — either alone is insufficient:

1. **Client guard:** Disable the sync button while a sync is in progress. Set a flag (`app.syncing = true`) at the start of `sync()` and clear it in the completion callback. Return early if the flag is set.
2. **Server-side idempotency:** Assign each outbox record a UUID when it is first created (not at sync time). Send the key with every request. The server must reject or ignore any request whose key has already been processed.

Both are needed because a client guard alone does not protect against retries after a crash.

---

## Impact

A duplicate delivery record triggers a duplicate payout to the farmer. On a platform processing hundreds of deliveries per day, even a small rate of double-taps results in material financial loss. This is a data integrity failure.
