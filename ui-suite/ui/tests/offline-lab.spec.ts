/**
 * Offline lab – bug hunt automation
 *
 * Tests run against the local lab file. Each test targets one planted bug.
 * Tests that assert a bug is present are marked test.fail() so CI stays green
 * while the defect is open; remove test.fail() once the fix ships.
 *
 * Lab URL: file:///D:/Coding/QA%20Journey/qa-prep/index.html#/m/offline/lab-bughunt
 */

import { test, expect } from '@playwright/test';

const LAB = 'file:///D:/Coding/QA%20Journey/qa-prep/index.html#/m/offline/lab-bughunt';

// ─── helpers ──────────────────────────────────────────────────────────────────

/** Navigate to the lab and wait until the UI has rendered. */
async function openLab(page: import('@playwright/test').Page) {
  await page.goto(LAB);
  // The lab is a JS-rendered hash route — wait for the network toggle to appear
  await page.getByTestId('net-offline').waitFor({ state: 'visible', timeout: 15000 });
}

async function goOfflineAndSubmit(
  page: import('@playwright/test').Page,
  overrides: { name?: string; qty?: string; date?: string } = {},
) {
  await openLab(page);
  await page.getByTestId('net-offline').click();
  await page.getByTestId('bh-name').fill(overrides.name ?? 'Ama Mensah');
  await page.getByTestId('bh-qty').fill(overrides.qty ?? '10');
  await page.getByTestId('bh-date').fill(overrides.date ?? '2026-12-01');
  await page.getByTestId('bh-submit').click();
}

// ─── BUG-01  Double-tap sync creates duplicate server records ─────────────────
// Defect: defects/005-offline-duplicate-on-double-sync.md
// Severity: S1 Critical  — duplicate deliveries → duplicate payouts

test.fail(
  true,
  'BUG-01 open – double-tap sync duplicates the delivery (see defects/005-offline-duplicate-on-double-sync.md)',
);
test('BUG-01 double-tapping sync must not duplicate a delivery', async ({ page }) => {
  await goOfflineAndSubmit(page);

  await page.getByTestId('net-online').click();
  await page.getByTestId('bh-sync').click();
  await page.getByTestId('bh-sync').click(); // impatient double-tap

  // Allow both requests to settle
  await page.waitForTimeout(1500);

  await expect(page.getByTestId('bh-queue')).toContainText('0');
  await expect(page.getByTestId('server-row')).toHaveCount(1); // FAILS: bug produces 2
});

// ─── BUG-02  Submit offline shows false "Delivery submitted ✓" ───────────────
// Defect: defects/006-offline-misleading-submitted-status.md
// Severity: S2 Major  — farmer believes delivery is confirmed when it is only queued

test.fail(
  true,
  'BUG-02 open – offline submit shows confirmed status before server contact (see defects/006-offline-misleading-submitted-status.md)',
);
test('BUG-02 offline submit must show "saved, will sync" not a confirmed status', async ({ page }) => {
  await openLab(page);
  await page.getByTestId('net-offline').click();
  await page.getByTestId('bh-name').fill('Kofi Asante');
  await page.getByTestId('bh-qty').fill('20');
  await page.getByTestId('bh-date').fill('2026-12-01');
  await page.getByTestId('bh-submit').click();

  // Status must NOT contain the confirmed checkmark or "submitted".
  // It must indicate queued / pending sync.
  const msg = page.locator('#bhMsg');
  await expect(msg).not.toContainText('✓');           // FAILS: bug shows ✓
  await expect(msg).not.toContainText('submitted');
});

// ─── BUG-03  Flaky 3G sync silently loses data ────────────────────────────────
// Defect: defects/007-flaky-sync-silent-data-loss.md
// Severity: S1 Critical  — records removed from queue but never reach server

test.fail(
  true,
  'BUG-03 open – flaky sync clears queue but loses records silently (see defects/007-flaky-sync-silent-data-loss.md)',
);
test('BUG-03 flaky sync must not clear the queue until server confirms', async ({ page }) => {
  await openLab(page);
  await page.getByTestId('net-offline').click();

  // Queue two deliveries
  for (const [name, qty] of [['Abena Boateng', '15'], ['Yaw Darko', '25']]) {
    await page.getByTestId('bh-name').fill(name);
    await page.getByTestId('bh-qty').fill(qty);
    await page.getByTestId('bh-date').fill('2026-12-01');
    await page.getByTestId('bh-submit').click();
  }
  await expect(page.getByTestId('bh-queue')).toContainText('2');

  // Switch to Flaky 3G — every 2nd request fails
  await page.getByTestId('net-flaky').click();
  await page.getByTestId('bh-sync').click();
  await page.waitForTimeout(2500);

  // serverCount + remaining queue must equal 2 — nothing can vanish
  const serverCount = await page.getByTestId('server-row').count();
  const queueText   = await page.getByTestId('bh-queue').textContent();
  const queued      = parseInt(queueText ?? '0', 10);
  expect(serverCount + queued).toBe(2); // FAILS: bug drops failed items silently
});

// ─── BUG-04  Validation skipped when offline ─────────────────────────────────
// Defect: defects/008-offline-validation-skipped.md
// Severity: S2 Major  — invalid records (empty name, zero qty) reach server

test.fail(
  true,
  'BUG-04 open – offline path accepts empty/invalid records that online rejects (see defects/008-offline-validation-skipped.md)',
);
test('BUG-04 offline submit must reject empty name and zero quantity', async ({ page }) => {
  await openLab(page);
  await page.getByTestId('net-offline').click();

  // Submit with empty name and zero qty — both rejected online
  await page.getByTestId('bh-name').fill('');
  await page.getByTestId('bh-qty').fill('0');
  await page.getByTestId('bh-date').fill('2026-12-01');
  await page.getByTestId('bh-submit').click();

  // Queue must remain at 0 — invalid record must not be accepted
  await expect(page.getByTestId('bh-queue')).toContainText('0'); // FAILS: bug queues it
});
