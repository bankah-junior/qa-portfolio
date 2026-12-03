/**
 * Accessibility audit – Sauce Demo
 *
 * Uses @axe-core/playwright with wcag2a/wcag2aa tags.
 * Fails the build on serious or critical violations.
 * Logs every violation (including moderate) to stdout so findings
 * appear in the Playwright HTML report.
 *
 * Pages covered: login, inventory, cart, checkout step 1.
 */

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

async function login(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page.getByTestId('username').fill('standard_user');
  await page.getByTestId('password').fill('secret_sauce');
  await page.getByTestId('login-button').click();
  await expect(page).toHaveURL(/inventory/);
}

function logViolations(violations: any[]) {
  for (const v of violations) {
    console.log(
      `\n  [${(v.impact ?? '?').toUpperCase()}] ${v.id}` +
      `\n    ${v.description}` +
      `\n    WCAG: ${v.tags.filter((t: string) => t.startsWith('wcag')).join(', ')}` +
      `\n    ${v.helpUrl}`,
    );
    for (const node of v.nodes.slice(0, 2)) {
      console.log(`    > ${node.target}  —  ${node.failureSummary?.split('\n')[1]?.trim() ?? ''}`);
    }
  }
}

test.describe('Sauce Demo – axe (wcag2a / wcag2aa)', () => {

  test('login page has no serious a11y violations', async ({ page }) => {
    await page.goto('/');

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    if (results.violations.length) {
      console.log(`\n=== AXE: login page – ${results.violations.length} violation(s) ===`);
      logViolations(results.violations);
    }

    expect(
      results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
  });

  test('inventory page has no serious a11y violations', async ({ page }) => {
    await login(page);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    if (results.violations.length) {
      console.log(`\n=== AXE: inventory page – ${results.violations.length} violation(s) ===`);
      logViolations(results.violations);
    }

    expect(
      results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
  });

  test('cart page has no serious a11y violations', async ({ page }) => {
    await login(page);
    await page.getByTestId('add-to-cart-sauce-labs-backpack').click();
    await page.getByTestId('shopping-cart-link').click();
    await expect(page).toHaveURL(/cart/);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    if (results.violations.length) {
      console.log(`\n=== AXE: cart page – ${results.violations.length} violation(s) ===`);
      logViolations(results.violations);
    }

    expect(
      results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
  });

  test('checkout step 1 has no serious a11y violations', async ({ page }) => {
    await login(page);
    await page.getByTestId('add-to-cart-sauce-labs-backpack').click();
    await page.getByTestId('shopping-cart-link').click();
    await page.getByTestId('checkout').click();
    await expect(page).toHaveURL(/checkout-step-one/);

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    if (results.violations.length) {
      console.log(`\n=== AXE: checkout step 1 – ${results.violations.length} violation(s) ===`);
      logViolations(results.violations);
    }

    expect(
      results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
  });

});
