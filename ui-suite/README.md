# SauceDemo UI Suite (Playwright + TypeScript)

Small, readable UI suite for https://www.saucedemo.com. Page objects hold locators and actions; tests hold the assertions.

## Run

```bash
npm install
npx playwright install chromium
npm test            # run everything
npm run report      # open the HTML report
```

## Layout

| Path | Purpose |
|---|---|
| `ui/pages/` | `LoginPage`, `InventoryPage`, `CartPage`, `CheckoutPage` (locators and actions only) |
| `ui/fixtures.ts` | Page-object fixtures and a `loggedInInventoryPage` fixture (standard user) |
| `ui/tests/login.spec.ts` | Positive and negative login |
| `ui/tests/checkout.spec.ts` | Calculation, happy path and validation errors |
| `ui/tests/states.spec.ts` | Cart badge, cart contents, sorting, logout |
| `ui/tests/network.spec.ts` | Offline reload and aborted image requests |
| `playwright.config.ts` | Base URL, `data-test` as the test id attribute, trace and screenshot on failure |

## Test list (15)

| Spec | Test |
|---|---|
| login | standard user logs in and lands on the Products page |
| login | locked out user sees a locked out error and stays on the login page |
| login | wrong password shows a username and password do not match error |
| login | empty username shows a username is required error |
| checkout | checkout overview shows item total as the sum of item prices, 8 percent tax, and a matching grand total |
| checkout | completing an order with valid details shows the order confirmation |
| checkout | checkout without a first name shows a first name is required error |
| checkout | checkout without a postal code shows a postal code is required error |
| states | cart badge counts added items and disappears when every item is removed |
| states | cart page lists exactly the products that were added |
| states | sorting by price low to high orders products from cheapest to most expensive |
| states | sorting by name Z to A orders products in reverse alphabetical order |
| states | logging out returns to the login page and blocks direct access to the inventory |
| network | reloading the inventory while offline fails with a network error and recovers once back online |
| network | inventory stays usable when every product image request is aborted |

## Design notes

- No `waitForTimeout` anywhere. Waiting is done by web-first assertions (`expect(locator)...`) and `expect.poll`.
- Sorting tests compute the expected order from the unsorted page, then poll until the page matches. No fixed delays.
- Calculation test reads prices from the inventory page rather than hard-coding them, so a price change does not break it.

## Defect reports

### DEF-001: problem_user: Last Name text is typed into the First Name field at checkout

| Field | Value |
|---|---|
| Environment | https://www.saucedemo.com, Chromium |
| User | `problem_user` / `secret_sauce` |
| Severity | High (checkout is blocked) |
| Priority | High |

**Steps to reproduce**
1. Log in as `problem_user`.
2. Add any product to the cart (Sauce Labs Fleece Jacket may not add, see note).
3. Open the cart and click Checkout.
4. Type `Ama` into First Name, `Mensah` into Last Name, `00233` into Postal Code.
5. Click Continue.

**Expected:** Each value stays in the field it was typed into. Continue opens the order overview.

**Actual:** Text typed into Last Name appears in First Name, and Last Name stays empty. Continue shows "Error: Last Name is required", so the order cannot proceed.

**Impact:** `problem_user` cannot complete any purchase.

**Evidence to attach:** screenshot of the filled form before Continue, plus the Playwright trace.

### DEF-002: error_user: Finish does not complete the order at the checkout overview

| Field | Value |
|---|---|
| Environment | https://www.saucedemo.com, Chromium |
| User | `error_user` / `secret_sauce` |
| Severity | Critical (no order can be placed) |
| Priority | High |

**Steps to reproduce**
1. Log in as `error_user`.
2. Add a product to the cart (some products do not add for this user, so pick one whose button changes to Remove).
3. Open the cart, click Checkout, enter First Name, Last Name and Postal Code.
4. Click Continue, then click Finish on the overview.

**Expected:** The confirmation page shows "Thank you for your order!".

**Actual:** The order is not completed. The page does not reach the confirmation screen.

**Impact:** `error_user` cannot place an order even with valid data and a valid cart.

**Evidence to attach:** screenshot of the overview after clicking Finish, plus the trace and console log.

**Note:** For `error_user`, the Last Name field may also reject input while Continue still succeeds. If you see that, log it as a separate defect.
