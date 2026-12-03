# Accessibility Audit – Sauce Demo

**Tester:** Junior QA  
**Date:** 2026-12-03  
**App under test:** https://www.saucedemo.com  
**Method:** Automated axe scan + keyboard-only pass + NVDA screen reader pass (Chrome)  
**Standard:** WCAG 2.1 / 2.2, Levels A and AA  

---

## Method and tools

| Layer | Tool / approach | What it covers |
|---|---|---|
| Automated | axe-core via `@axe-core/playwright`, tags `wcag2a` + `wcag2aa` | Missing labels, contrast, structural markup errors |
| Keyboard | Chrome, no mouse, Tab / Shift-Tab / Enter / Space | Focus order, focus visibility, keyboard operability |
| Screen reader | NVDA 2024 + Chrome | Announced names, roles, state changes, page identity |

Automated tools find roughly a third of issues. The keyboard and screen reader passes are required to find the rest — focus visibility, meaningful announcements, and usable error handling cannot be detected by axe.

---

## Automated axe results

Scope: login, inventory, cart, and checkout step 1 pages.  
Result: **0 serious or critical violations** under wcag2a/wcag2aa.  
Two moderate best-practice findings were noted (see Finding 3 and 4 below).  

Test file: `ui-suite/ui/tests/a11y.spec.ts`

---

## Findings

### Finding 1 — No visible focus indicator (keyboard)

| | |
|---|---|
| **Severity** | High |
| **WCAG** | 2.4.7 Focus Visible (Level AA) · 2.4.11 Focus Appearance (WCAG 2.2, Level AA) |
| **Detected by** | Keyboard-only pass |
| **Pages affected** | Inventory, cart, checkout step 1 (login page passes) |

**Observed behaviour:**  
Pressing Tab moves focus through the page — the page scrolls to follow — but no visible focus ring or highlight appears on any interactive element. The login page is the exception: its inputs show a focus outline.

**Impact:**  
Any user who navigates by keyboard (motor disability, power user, switch access device) cannot tell which element is active. They cannot reliably activate buttons, links, or form fields because they cannot see where they are. This makes the entire post-login flow effectively inoperable without a mouse.

**Reproduction:**  
1. Log in as `standard_user`.  
2. On the inventory page, press Tab repeatedly.  
3. Observe: the page scrolls but no element shows a focus indicator.

**Root cause (likely):**  
A global CSS rule such as `* { outline: none; }` or `:focus { outline: 0; }` suppresses the browser default. The login page works because its inputs have an explicit focus style applied; the rest of the UI does not.

**Fix:**  
Remove the global outline suppression. At minimum, add a visible `:focus-visible` style to all interactive elements. WCAG 2.4.11 requires the focused component to have a focus indicator with an area of at least the perimeter of the component and a contrast ratio of at least 3:1 against adjacent colours.

---

### Finding 2 — Cart badge count not announced on change

| | |
|---|---|
| **Severity** | Medium |
| **WCAG** | 4.1.3 Status Messages (Level AA) |
| **Detected by** | NVDA + Chrome screen reader pass |
| **Pages affected** | Inventory page (add-to-cart action) |

**Observed behaviour:**  
Clicking "Add to cart" updates the cart badge from empty to "1" (and increments on further adds), but NVDA announces nothing. The user receives no confirmation that the action succeeded.

**Impact:**  
A screen reader user has no way to know their item was added without navigating back to the cart icon and reading its current value. For a shopping flow this is a significant usability failure: the primary feedback mechanism for the core action is silent.

**Root cause (likely):**  
The badge element (`<span class="shopping_cart_badge">`) has no `aria-live` region. When its text content changes, assistive technology receives no notification.

**Fix:**  
Add `aria-live="polite"` and `aria-atomic="true"` to the badge's container, or to a visually hidden status region that mirrors the count. Example:

```html
<span aria-live="polite" aria-atomic="true" class="shopping_cart_badge">1</span>
```

Alternatively, announce the action on the button itself using `aria-label` that updates after the click (e.g. "Sauce Labs Backpack — added to cart").

---

### Finding 3 — Page title is the same on every page

| | |
|---|---|
| **Severity** | Medium |
| **WCAG** | 2.4.2 Page Titled (Level A) |
| **Detected by** | NVDA + Chrome screen reader pass |
| **Pages affected** | All pages |

**Observed behaviour:**  
NVDA announces "Chrome legacy window" (which is the browser + `<title>` text) on every page. All pages share the same `<title>`: "Swag Labs". Navigating from inventory to cart to checkout gives no audio cue that the page has changed.

**Impact:**  
Screen reader users orient themselves by the page title when a navigation occurs. A static title means every page sounds identical on arrival. Combined with the missing `<h1>` (Finding 4), a screen reader user has no way to identify where they are in the application without reading the entire page.

**Fix:**  
Set a unique, descriptive `<title>` per route. Convention is `Page name – Site name`:

| Route | Suggested title |
|---|---|
| `/` | `Login – Swag Labs` |
| `/inventory.html` | `Products – Swag Labs` |
| `/cart.html` | `Cart – Swag Labs` |
| `/checkout-step-one.html` | `Checkout: Your details – Swag Labs` |
| `/checkout-complete.html` | `Order confirmed – Swag Labs` |

---

### Finding 4 — No `<h1>` on any page; content outside landmark regions

| | |
|---|---|
| **Severity** | Low–Medium |
| **WCAG** | 1.3.1 Info and Relationships (Level A) · 2.4.6 Headings and Labels (Level AA) |
| **Detected by** | Automated axe scan (best-practice rules) + NVDA pass |
| **Pages affected** | All pages (heading); login page (landmark) |

**Observed behaviour:**  
axe reports `page-has-heading-one` on every page: visible titles like "Products" and "Your Cart" are rendered as `<div>` elements, not heading tags. On the login page, the "Swag Labs" logo text sits outside any ARIA landmark.

NVDA confirms this: navigating by headings (H key) finds nothing. The screen reader can read elements that have a `title` attribute, but most interactive elements do not, so navigation by element type is unreliable.

**Impact:**  
Screen reader users cannot use heading navigation to jump to the page's main content. Without landmarks, the full page must be read linearly on every visit. For a user with a cognitive load limitation or who uses the app repeatedly, this significantly increases the time and effort to complete basic tasks.

**Fix:**  
- Change the main page title element on each page to `<h1>`.  
- Wrap the login form in `<main>`, the logo/header in `<header>`, and ensure the product grid on the inventory page is also inside `<main>`.  
- Add `aria-label` or `aria-labelledby` to landmark regions where the purpose isn't obvious from context.

---

## What automation cannot cover

These areas were checked manually and cannot be reliably detected by axe or Lighthouse:

| Area | Why automation misses it |
|---|---|
| Visible focus indicator | axe checks whether a focus style *exists* in CSS, not whether it is visually perceptible at runtime |
| Meaningful alt text | axe checks that `alt` is present, not whether it describes the image usefully |
| Status announcements (cart badge) | axe does not simulate user interactions; it scans static DOM |
| Focus management after navigation | axe scans a snapshot; it does not observe where focus lands after a route change |
| Error message association | axe can flag a missing `aria-describedby`, but whether the announced text actually helps the user is a human judgement |
| Page title uniqueness across routes | axe scans one page at a time and cannot compare titles across navigations |
| Logical reading order | axe checks DOM order vs visual order heuristically; actual sense requires a human listener |

---

## Summary

| # | Finding | WCAG | Severity | Found by |
|---|---|---|---|---|
| 1 | No visible focus ring on inventory, cart, checkout | 2.4.7, 2.4.11 | High | Keyboard pass |
| 2 | Cart badge silent on update | 4.1.3 | Medium | NVDA pass |
| 3 | Identical page title on every route | 2.4.2 | Medium | NVDA pass |
| 4 | No `<h1>`; content outside landmarks | 1.3.1, 2.4.6 | Low–Medium | axe + NVDA pass |

Findings 1 and 2 are the most impactful: the missing focus ring makes the post-login flow keyboard-inoperable, and the silent cart badge breaks the primary feedback loop for screen reader users.
