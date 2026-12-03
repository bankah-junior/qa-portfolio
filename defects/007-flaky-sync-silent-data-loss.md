# Defect 007 – Flaky 3G sync clears the queue after partial failure, losing records silently

| Field | Detail |
|---|---|
| **ID** | DEF-007 |
| **Title** | On Flaky 3G, failed sync requests are still removed from the queue and "Sync complete ✓" is shown |
| **Severity** | S1 Critical |
| **Priority** | P1 |
| **Component** | Offline sync – error handling / queue management |
| **Found in** | Offline lab bug hunt (CF field delivery app) |
| **Automated test** | `ui-suite/ui/tests/offline-lab.spec.ts` → BUG-03 (marked `test.fail`) |

---

## Summary

On a flaky network (simulated by the lab's Flaky 3G mode, where every second request fails), the sync engine clears all queued items and shows "Sync complete ✓" regardless of which individual requests succeeded. Records whose requests failed are never retried. They disappear from the queue without reaching the server, and the user is told everything is fine.

---

## Steps to reproduce

1. Open the CF field delivery app.
2. Switch to **Offline**.
3. Submit two deliveries (e.g. Abena Boateng 15 kg, Yaw Darko 25 kg). Queue shows 2.
4. Switch to **Flaky 3G**.
5. Tap **Sync now**.
6. Wait ~2.5 seconds for all requests to settle.
7. Check the server records table and the queue counter.

## Expected result

- Server shows 1 record (the one that succeeded).
- Queue still shows 1 (the one that failed must be retried).
- Status message indicates partial sync: "1 of 2 synced. 1 failed — will retry."

## Actual result

- Server shows 1 record.
- Queue shows 0.
- Status message shows "Sync complete ✓".
- The second delivery is gone from both the queue and the server. Data is lost with no error.

---

## Root cause

In `sync()`, the queue is cleared inside the callback based on batch completion count (`--left === 0`), not on success:

```js
batch.forEach(function(r) {
  send(r, function(ok) {         // ok = false when request fails
    if (--left === 0) {
      app.queue = app.queue.filter(...); // clears REGARDLESS of ok
      msg("bhQMsg", t().synced, "ok");  // always shows "Sync complete ✓"
    }
  });
});
```

The `ok` parameter from `send()` is never checked. Failed items are cleared alongside successful ones.

---

## Fix

Track successes and failures separately. Only remove an item from the queue if its `send()` callback returned `ok = true`. After all callbacks complete, if any failed, show a partial-sync warning and schedule a retry:

```js
var succeeded = [];
batch.forEach(function(r) {
  send(r, function(ok) {
    if (ok) succeeded.push(r);
    if (--left === 0) {
      app.queue = app.queue.filter(x => succeeded.indexOf(x) < 0);
      var lost = batch.length - succeeded.length;
      if (lost > 0) {
        msg("bhQMsg", lost + " record(s) failed to sync. Will retry.", "err");
      } else {
        msg("bhQMsg", t().synced, "ok");
      }
    }
  });
});
```

---

## Impact

Every delivery that coincides with a failed request on a flaky connection is permanently lost. Field agents in rural areas with unstable 3G are the most affected users — the exact population for whom this feature exists. Because the app confirms success, the loss is not discovered until a discrepancy appears in a payout report, potentially days later.
