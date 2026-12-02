# API Suite: Restful-Booker (Postman + Newman)

[![quality-gate](https://github.com/bankah-junior/qa-portfolio/actions/workflows/quality-gate.yml/badge.svg)](https://github.com/bankah-junior/qa-portfolio/actions/workflows/quality-gate.yml)

Postman collection for https://restful-booker.herokuapp.com, run by Newman locally and on every push by GitHub Actions. The pipeline runs this API suite and the Playwright UI suite, then uploads both reports as artifacts.

## What is covered

28 requests, 63 assertions, every request has at least two. Folders run in order and pass state (token, booking ids) through collection variables.

| Folder | Requests | What it proves |
|---|---|---|
| 01 Health and auth | `GET /ping`, `POST /auth` valid, wrong password, unknown username | Service is up; token is issued; bad credentials never yield a token |
| 02 Create and read | create, list, filter by last name, read by id | Created data is echoed and persisted; the response matches a JSON schema |
| 03 Validation | unknown id, missing `firstname`, missing `bookingdates` | 404 for missing resources; missing fields are rejected (see API-002) |
| 04 Negative auth | PUT, PATCH, DELETE with no credentials; PUT with a bad token; read after | Writes are refused with 403 and the booking is left unchanged |
| 05 Update | PUT with token, PATCH with token, PUT with Basic auth, read after | Full and partial updates work; unsent fields keep their values; both auth styles work |
| 06 Idempotency | PUT twice, GET twice, POST twice | Repeated PUT and GET give identical results; repeated POST creates a new booking |
| 07 Delete and cleanup | DELETE, read after, DELETE again, cleanup | Deleted booking is gone; the suite leaves no data behind (see API-001, API-004) |

Schema checks use `pm.response.to.have.jsonSchema` against schemas defined once in the collection-level pre-request script.

Requests whose names start with `[KNOWN DEFECT ...]` assert the API's current behaviour so the gate stays green, and say in the test name what the correct behaviour would be. When the API is fixed, those tests fail and tell you to update them.

## Run locally

```bash
npm install
npm run api:test
```

This runs `api/run-newman.js`, which writes `reports/api/newman-report.html` and `reports/api/newman-junit.xml` and exits non-zero if any assertion fails.

The environment file holds no secrets: `baseUrl`, `username`, and an empty `password` that is supplied at run time. The runner reads `RB_USERNAME` and `RB_PASSWORD` and defaults to the public sandbox credentials from the Restful-Booker documentation (`admin` / `password123`). Set `RB_BASE_URL` to point at another host. In CI the password comes from the optional `RB_PASSWORD` repository secret and falls back to the same public value.

## CI

`.github/workflows/quality-gate.yml` runs on every push and pull request:

| Job | What it does | Artifact |
|---|---|---|
| `api` | `npm run api:test` runs the collection with Newman | `api-report` (HTML and JUnit) |
| `ui` | Playwright runs the UI suite | `ui-report` (HTML report and traces) |
| `gate` | Fails unless both jobs passed | none |

To make the badge work, replace `OWNER/REPO` above with your repository path, push, and let the first run finish. Mark the `Quality gate` job as a required check in branch protection if you want it to block merges.

## Known API defects

### API-001: DELETE /booking/:id returns 201 Created

| Field | Value |
|---|---|
| Endpoint | `DELETE /booking/{id}` with a valid token |
| Severity | Low |
| Covered by | `[KNOWN DEFECT API-001] DELETE /booking/:id returns 201 Created` |

**Steps**
```bash
TOKEN=$(curl -s -X POST https://restful-booker.herokuapp.com/auth \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"password123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')
curl -i -X DELETE https://restful-booker.herokuapp.com/booking/1 -H "Cookie: token=$TOKEN"
```
Use the id of a booking you created yourself.

**Expected:** `204 No Content` (or `200 OK`). A successful delete creates nothing.

**Actual:** `201 Created` with the body `Created`.

**Impact:** A client that treats 201 as "a resource was created" will mis-handle deletes, and generic HTTP tooling and contract checks flag it. Retry logic that reads 2xx codes inconsistently can also behave differently.

### API-002: POST /booking with a missing required field returns 500

| Field | Value |
|---|---|
| Endpoint | `POST /booking` |
| Severity | Medium |
| Covered by | `[KNOWN DEFECT API-002] POST /booking without firstname returns 500` and `... without bookingdates returns 500` |

**Steps**
```bash
curl -i -X POST https://restful-booker.herokuapp.com/booking \
  -H 'Content-Type: application/json' -H 'Accept: application/json' \
  -d '{"lastname":"Mensah","totalprice":100,"depositpaid":true,"bookingdates":{"checkin":"2026-12-10","checkout":"2026-12-15"}}'
```

**Expected:** `400 Bad Request` with a message naming the missing field. Nothing is created.

**Actual:** `500 Internal Server Error` with the body `Internal Server Error`. No indication of what was wrong. Omitting `bookingdates` behaves the same way.

**Impact:** The caller made a mistake but the response says the server failed. Clients cannot tell a bad request from an outage, they may retry a request that will never succeed, and genuine 5xx alerts get polluted with client errors.

### Other behaviours worth knowing

| ID | Behaviour | Why it matters |
|---|---|---|
| API-003 | `POST /auth` with wrong credentials returns `200` and `{"reason":"Bad credentials"}` | Clients that check only the status code will think login worked. Asserted by the two auth negative requests. |
| API-004 | `DELETE` on an already-deleted booking returns `405 Method Not Allowed` instead of `404` | Misleading code; asserted in the repeat-delete request. |
