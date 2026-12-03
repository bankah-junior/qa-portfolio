# Offline Delivery Scenarios – Farmer Submits a Delivery Offline Then Reconnects

**Feature under test:** Harvest delivery submission with offline-first sync  
**Actor:** Grower / field agent on a low-end or mid-range Android device  
**Precondition for all scenarios:** App is installed, grower is logged in, at least one crop and delivery point exist in local cache.

---

## Scenario 1 — Submit offline, reconnect, sync: exactly one server record

**Steps:**
1. Enable airplane mode on the device.
2. Open the app and complete a delivery form (crop type, weight, delivery point).
3. Tap Submit. Confirm the app shows a "saved, will sync" status (not "submitted to server").
4. Disable airplane mode.
5. Wait for or manually trigger sync.

**Expected result:**  
Exactly one delivery record appears on the server with the correct crop, weight, and delivery point. The app updates the record status to "synced". The outbox is empty.

**Evidence to check:**
- Query the deliveries table: `SELECT COUNT(*) FROM deliveries WHERE idempotency_key = '<uuid>'` returns 1.
- Outbox table (or local sync log) is empty for this record.
- UI status badge on the delivery reads "Synced" with a timestamp.

---

## Scenario 2 — Double-tap sync: still one record

**Steps:**
1. Enable airplane mode, submit a delivery (same as Scenario 1 steps 1–3).
2. Disable airplane mode.
3. Trigger sync twice in rapid succession (tap the sync button twice, or simulate two concurrent sync calls via developer options / test harness).

**Expected result:**  
One and only one delivery record on the server. The second sync attempt receives a 200 OK (or 409 with "already processed") and does nothing. No duplicate record, no error thrown to the user.

**Evidence to check:**
- `SELECT COUNT(*) FROM deliveries WHERE idempotency_key = '<uuid>'` returns 1.
- Server logs show the idempotency key was checked on the second request and returned early.
- No duplicate entry in the deliveries table with matching crop, weight, and timestamp but a different primary key.

---

## Scenario 3 — Signal drops during sync: no loss, no duplicates, clear status

**Steps:**
1. Enable airplane mode, submit a delivery.
2. Disable airplane mode and start sync.
3. While the sync POST is in-flight (after the request leaves the device but before the server responds), re-enable airplane mode to cut the connection.
4. Restore signal and let sync retry automatically.

**Expected result:**  
One delivery record on the server. The app does not show "Synced" until it receives a confirmed server response. After the retry succeeds, status updates to "Synced". The user sees a "sync pending" or "retrying" indicator during the gap — never a false "submitted".

**Evidence to check:**
- `SELECT COUNT(*) FROM deliveries WHERE idempotency_key = '<uuid>'` returns 1.
- Server access log shows two POST requests for the same key; the second returns the idempotent OK.
- App status transitions: Saved → Syncing → (drop) → Retrying → Synced. No intermediate "Submitted" state.

---

## Scenario 4 — App killed mid-sync, reopened: queue intact

**Steps:**
1. Enable airplane mode, submit a delivery.
2. Disable airplane mode, start sync.
3. While sync is in progress, force-stop the app (Recent Apps → swipe away, or `adb shell am force-stop <package>`).
4. Reopen the app.

**Expected result:**  
The delivery is still in the outbox. The app detects it has not been confirmed by the server and queues it for the next sync attempt. After sync completes, one record on the server, outbox empty.

**Evidence to check:**
- Immediately after reopen, outbox table still contains the record with status "pending".
- After automatic or manual sync, `SELECT COUNT(*) FROM deliveries WHERE idempotency_key = '<uuid>'` returns 1.
- No record is silently dropped or stuck in a permanent "syncing" state.

---

## Scenario 5 — Same delivery edited on two devices offline: conflict handled, user told

**Steps:**
1. Log in as the same grower account on Device A and Device B.
2. Enable airplane mode on both.
3. On Device A: open delivery draft, set weight to 80 kg, tap Save.
4. On Device B: open the same delivery draft, set weight to 95 kg, tap Save.
5. Restore signal on Device A and sync. Then restore signal on Device B and sync.

**Expected result:**  
The server does not silently pick one value. Either:  
- **Last-write-wins with notification:** one weight is stored (the later timestamp), and both devices show a banner telling the grower that a conflict was detected and which value was kept, or  
- **Conflict queue:** the second sync is held pending grower review; the app presents "Device A saved 80 kg, Device B saved 95 kg — which is correct?" before writing.  

Under no circumstances is data lost silently or the app left showing different values on the two devices without explanation.

**Evidence to check:**
- `SELECT weight, updated_at, device_id FROM deliveries WHERE id = <id>` — one row, one weight, audit trail showing both attempts.
- Conflict log or audit table records both submissions with their device IDs and timestamps.
- Both devices show the same resolved value after the next pull.
- If the resolution strategy is last-write-wins, `updated_at` on the winning record matches the later device timestamp.

---

## Scenario 6 — Photo upload interrupted at 60%: resumes or restarts cleanly, no orphan record

**Steps:**
1. Attach a photo to a delivery record (simulate a 2–3 MB image).
2. Enable sync on a throttled 3G connection (use DevTools, Android emulator, or a poor signal area).
3. When the upload is approximately 60% complete (monitor in DevTools Network tab or Proxy Charles/Proxyman), cut the connection (airplane mode or network throttle to Offline).
4. Restore the connection after 30 seconds.

**Expected result:**  
The app either resumes the upload from where it stopped (chunked upload / resumable upload protocol) or restarts the full upload cleanly. The delivery record is not marked "Synced" until the photo upload is confirmed. No orphan blob exists on the server without a linked delivery record.

**Evidence to check:**
- `SELECT * FROM delivery_photos WHERE delivery_id = <id>` — one row after successful retry.
- `SELECT * FROM deliveries WHERE id = <id>` — `photo_url` is populated and resolves to a valid file (HTTP 200 on the URL).
- No row in `delivery_photos` where `delivery_id IS NULL` or `delivery_id` references a non-existent delivery (orphan check).
- Server storage (S3 / GCS) contains no incomplete multipart uploads older than the retry window.

---

## Scenario 7 — Phone clock wrong by a day: server time recorded, delivery date preserved

**Steps:**
1. In Android Developer Options (or emulator extended controls), set the device clock forward by 24 hours.
2. Enable airplane mode and submit a delivery. Note the "recorded at" timestamp shown in the app.
3. Restore signal and sync.
4. Check the delivery record on the server.

**Expected result:**  
The server stores its own `received_at` timestamp (UTC, from the server clock), not the device-supplied time. The original device timestamp is preserved separately as `device_recorded_at` for audit purposes. The delivery is not rejected or silently misfiled under the wrong date. If the system uses device time for the delivery date (e.g. "delivered on 4 Dec"), it must display a clear warning when the device clock differs from server time by more than a configurable threshold (e.g. 1 hour).

**Evidence to check:**
- `SELECT device_recorded_at, server_received_at FROM deliveries WHERE id = <id>` — `server_received_at` reflects the real server time; `device_recorded_at` reflects the skewed device clock.
- Delivery does not appear under the wrong date in any report or dashboard query that filters by date.
- If the app shows a date warning, verify it triggers at the defined threshold.

---

## Scenario 8 — Low storage: clear error before the user loses typed data

**Steps:**
1. Fill the device storage to within ~200 MB of capacity (copy large files via ADB, or use the "Fill storage" option in Android emulator extended controls).
2. Open the app, fill in a full delivery form (crop, weight, delivery point, notes, photo attached).
3. Tap Submit.

**Expected result:**  
The app detects insufficient storage before attempting to write to the local outbox. It shows a clear, actionable error message (e.g. "Not enough storage to save this record. Free up space and try again."). The form data is not lost — the user can still see what they typed. The app does not crash, hang, or silently discard the record.

**Evidence to check:**
- No new row in the local outbox or deliveries table (record was not partially written).
- Error message is visible and names the problem (storage, not a generic "something went wrong").
- After the user frees storage and returns to the app, the form is still populated (data not wiped on error).
- If a partial write did occur before the error, verify it is rolled back cleanly (no corrupt or incomplete record in the outbox).

---

## Summary table

| # | Scenario | Key risk tested | Primary evidence |
|---|---|---|---|
| 1 | Submit offline → sync | Basic idempotency | COUNT by idempotency key = 1 |
| 2 | Double-tap sync | Duplicate on rapid retry | COUNT by idempotency key = 1; server dedup log |
| 3 | Signal drops mid-sync | Duplicate after timeout retry; false "submitted" status | COUNT = 1; status transitions correct |
| 4 | App killed mid-sync | Silent data loss; stuck queue | Outbox intact on reopen; COUNT = 1 after retry |
| 5 | Same record edited on two devices | Conflict: silent data loss or wrong winner | Audit log has both attempts; resolved value shown on both devices |
| 6 | Photo upload interrupted at 60% | Orphan record; delivery marked synced without photo | No orphan blob; delivery.photo_url valid after retry |
| 7 | Phone clock wrong by a day | Wrong delivery date in reports | server_received_at correct; device_recorded_at preserved separately |
| 8 | Low storage | App crash or silent data loss before write | Clear error shown; form data preserved; no partial write |
