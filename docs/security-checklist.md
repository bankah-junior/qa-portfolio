# QA Security Checklist

Derived from Lesson 3. Work through each item during security-focused test passes. Mark each checkbox when verified; note the date and your name in the evidence column.

---

## Role-Based Access Control

| # | Check | Expected result | Evidence |
|---|-------|-----------------|----------|
| 1 | Log in as a **grower** and call a buyer-only endpoint (e.g. `GET /api/buyer/orders`). | `401` or `403` — not the resource. | |
| 2 | Log in as a **grower** and call an admin endpoint (e.g. `GET /api/admin/users`). | `401` or `403`. | |
| 3 | Verify that buyer and admin navigation items are **not rendered** in the grower UI (inspect the DOM, not just visual state). | Elements absent or hidden with no data returned. | |
| 4 | Repeat checks 1–3 for each role boundary (buyer → admin, etc.). | Each role is blocked from out-of-scope resources. | |

---

## Insecure Direct Object Reference (IDOR)

| # | Check | Expected result | Evidence |
|---|-------|-----------------|----------|
| 5 | With **Account A's token**, request a resource that belongs to **Account B** (e.g. `GET /api/orders/{B_order_id}`). | `403` or `404` — never the resource. | |
| 6 | With Account A's token, attempt to **modify** Account B's resource (e.g. `PATCH /api/orders/{B_order_id}`). | `403` or `404`. | |
| 7 | Confirm the same checks pass when IDs are sequential integers (easiest to guess). | No data leak on any guessable ID. | |

---

## Session Management

| # | Check | Expected result | Evidence |
|---|-------|-----------------|----------|
| 8 | **Log out** then replay the token on a protected endpoint. | `401` — token invalidated server-side. | |
| 9 | Let a token **expire** (or fast-forward expiry in a test environment) then replay it. | `401`. | |
| 10 | Inspect URLs in browser history and server logs after navigating the app. | No session token or auth credential appears in any URL. | |
| 11 | Check that tokens are stored in `httpOnly` cookies or memory, not `localStorage`, where the threat model requires it. | No token accessible via `document.cookie` or `localStorage` from the console. | |

---

## Input Handling

| # | Check | Expected result | Evidence |
|---|-------|-----------------|----------|
| 12 | Submit a text field containing `<script>alert(1)</script>` and view the saved value in the UI. | Script is not executed; value is escaped or rejected. | |
| 13 | Submit common special characters: `' " ; -- < > & \`. | Stored and displayed safely; no SQL error or broken markup. | |
| 14 | Submit a string that exceeds the documented maximum length (or 10 000 characters if undocumented). | Rejected with a validation error, or safely truncated — not a 500 error. | |
| 15 | Submit a payload in a numeric field (e.g. `{"price": "abc"}`) and an unexpected data type. | Validation error returned; application does not crash. | |

---

## File Uploads

| # | Check | Expected result | Evidence |
|---|-------|-----------------|----------|
| 16 | Upload a file **larger than the stated limit**. | Rejected with an appropriate error. | |
| 17 | Upload a file type that is not permitted (e.g. `.exe`, `.sh`). | Rejected — even if the file actually contains image data. | |
| 18 | Rename a `.exe` to `.jpg` and upload it. | Rejected (server checks content type or magic bytes, not just the extension). | |
| 19 | After a successful upload, attempt to **list the upload directory** (e.g. `GET /uploads/`). | Directory listing is disabled; `403` or `404`. | |
| 20 | Confirm uploaded files are served from a path that does not allow path traversal (e.g. `../../etc/passwd` in the filename). | File stored with a sanitized name; traversal attempt rejected. | |

---

## Data Exposure

| # | Check | Expected result | Evidence |
|---|-------|-----------------|----------|
| 21 | Inspect API responses for fields **not shown on screen** (phone numbers, internal IDs, flags, hashed passwords). | Response contains only fields the UI needs. | |
| 22 | Capture server logs (or request them from the team) after a login and a data-fetch call. | Logs contain no tokens, passwords, or personal data in plain text. | |
| 23 | Check error responses (4xx, 5xx) for stack traces, database names, or internal paths. | Generic error message only — no implementation detail. | |
| 24 | Verify that paginated list endpoints do not expose records outside the current user's scope. | Records from other accounts do not appear. | |

---

## Audit Trail

| # | Check | Expected result | Evidence |
|---|-------|-----------------|----------|
| 25 | Trigger a **payout change** and confirm an audit record is created with actor identity and timestamp. | Record exists in the audit log / admin view. | |
| 26 | Trigger a **role change** and confirm it is logged the same way. | Record exists with who changed what, and when. | |
| 27 | Attempt the same sensitive actions as a lower-privilege user and confirm the blocked attempt is also logged. | Blocked attempts are recorded (not silently dropped). | |
| 28 | Verify audit records are **immutable** — they cannot be edited or deleted through any user-facing endpoint. | `405` or `403` on `PUT`/`PATCH`/`DELETE` against audit records. | |

---

## How to use this checklist

1. Copy this file into your test run folder or link it from the relevant test plan.
2. For each item, record the **date tested**, **tester name**, **environment** (staging/prod), and a brief note or ticket number in the Evidence column.
3. Any failing check should raise a defect before the build ships.
4. Re-run checks marked with ⚠️ after the fix is deployed to confirm the issue is closed.
