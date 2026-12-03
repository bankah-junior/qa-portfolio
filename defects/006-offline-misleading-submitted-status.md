# Defect 006 – Offline submit shows false "Delivery submitted ✓" status

| Field | Detail |
|---|---|
| **ID** | DEF-006 |
| **Title** | Submitting a delivery while offline shows a confirmed "✓" status before any server contact |
| **Severity** | S2 Major |
| **Priority** | P2 |
| **Component** | Offline submit – status messaging |
| **Found in** | Offline lab bug hunt (CF field delivery app) |
| **Automated test** | `ui-suite/ui/tests/offline-lab.spec.ts` → BUG-02 (marked `test.fail`) |

---

## Summary

When a farmer submits a delivery with the network set to Offline, the app immediately displays the same confirmation message used for a successful online submission. The delivery has only been written to the local queue — no server contact has been made. The farmer may leave the field believing the delivery has been recorded on the platform when it has not yet synced.

---

## Steps to reproduce

1. Open the CF field delivery app.
2. Switch network to **Offline**.
3. Fill in any valid delivery.
4. Tap **Submit**.
5. Read the status message below the button.

## Expected result

A message that clearly communicates the delivery is queued and pending sync, for example: **"Saved on device. Will sync when online."** No checkmark or "submitted" language.

## Actual result

The app shows **"Delivery submitted ✓"** — the same message shown after a successful server-confirmed submission. The queue counter increments, but the status message implies server confirmation.

---

## Root cause

In `submit()`, the offline branch writes to the queue and immediately calls the success message:

```js
if (app.net === "offline") {
  app.queue.push(rec);
  msg("bhMsg", t().ok, "ok");   // t().ok = "Delivery submitted ✓"
  clear();
  return;
}
```

The translation key `ok` is shared between the offline save and the online server confirmation. There is no distinct offline-queued message.

---

## Fix

Add a separate translation key for the offline-queued state, for example `t().queued = "Saved on device. Will sync when online."`. Use it in the offline branch instead of `t().ok`. Optionally append the queue count: "Saved on device (1 waiting to sync)."

---

## Impact

A farmer who submits offline and reads the confirmation may walk away without checking for sync completion. If the sync later fails (network unavailable, app killed, storage full), the delivery is never recorded. Because the status message said "submitted", the farmer has no reason to investigate. This is a silent data loss risk dressed up as a success message.
