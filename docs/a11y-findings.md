# Accessibility Findings – Sauce Demo
**Tool:** axe-core via @axe-core/playwright  
**Tags scoped:** wcag2a, wcag2aa (blocking gate) + best-practice (informational)  
**Pages tested:** login, inventory, cart, checkout step 1  
**Run date:** 2026-12-03  

No serious or critical violations were found under wcag2a/wcag2aa. Two moderate best-practice findings were identified on the login page and persist across all pages.

---

## Finding 1 – No `<h1>` on any page

| Field | Detail |
|---|---|
| **axe rule** | `page-has-heading-one` |
| **Impact** | Moderate |
| **WCAG criterion** | WCAG 2.4.6 (Level AA) – Headings and Labels; also supports 1.3.1 Info and Relationships |
| **Affected element** | `<html>` – the entire page has no `<h1>` |
| **Pages affected** | Login, Inventory, Cart, Checkout step 1 (all audited pages) |

**What axe found:**  
Every page in the app renders a visual title (e.g. "Swag Labs", "Products") as plain text or a `<div>`, with no `<h1>` in the DOM. Screen readers announce the page title on load; without an `<h1>`, users cannot jump straight to the main content region.

**Impact on users:**  
A keyboard or screen-reader user landing on any page cannot use the standard "jump to heading" shortcut (H in NVDA/JAWS) to skip navigation and reach the page's primary content. Every page visit requires tabbing through the full header and nav from the start.

**Fix:**  
Promote the main visible page title to `<h1>`. For example, on the inventory page the "Products" text inside `.title` should be an `<h1>` rather than a `<div>`.

---

## Finding 2 – Content outside landmark regions (login page)

| Field | Detail |
|---|---|
| **axe rule** | `region` |
| **Impact** | Moderate |
| **WCAG criterion** | WCAG 1.3.6 (Level AAA) – Identify Purpose; directly supports 2.4.1 Bypass Blocks (Level A) in practice |
| **Affected element** | `<div class="login_logo">Swag Labs</div>` |
| **Pages affected** | Login page |

**What axe found:**  
The "Swag Labs" logo/heading `<div>` sits outside any ARIA landmark (`<main>`, `<header>`, `<nav>`, `role="banner"`, etc.). Axe flags any visible content that is not contained within a landmark region.

**Impact on users:**  
Screen reader users who navigate by landmarks (F6 / NVDA landmark shortcut) will not reach this content because it falls outside the landmark map. It is a minor issue on the login page — the logo is decorative — but it indicates a broader pattern: the app uses no semantic landmark structure at all, which degrades navigation efficiency for screen reader users across all pages.

**Fix:**  
Wrap the login wrapper in a `<main>` element (or add `role="main"`), and place the logo inside a `<header>` or `role="banner"` container. This one change would resolve the `region` violation and lay the groundwork for fixing the same pattern on other pages.

---

## Limitations of this automated pass

axe catches roughly a third of accessibility issues. These findings were **not** assessed by this run:

- Whether the tab order through the login form and product grid is logical
- Whether the cart icon's badge ("1") is announced to screen readers (likely missing an `aria-label`)
- Whether error messages on the login form (locked-out user, wrong password) are associated with their inputs via `aria-describedby`
- Whether the product images carry meaningful `alt` text (they do have `alt` attributes; content quality was not evaluated)

A manual keyboard-only pass and a screen-reader pass (NVDA + Chrome or VoiceOver + Safari) are needed to assess those areas.
