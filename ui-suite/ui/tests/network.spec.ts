import { expect, test } from '../fixtures';

test('reloading the inventory while offline fails with a network error and recovers once back online', async ({
  page,
  context,
  loggedInInventoryPage,
}) => {
  await context.setOffline(true);
  await expect(page.reload()).rejects.toThrow(/ERR_INTERNET_DISCONNECTED/);

  await context.setOffline(false);
  await page.reload();

  await expect(loggedInInventoryPage.pageTitle).toHaveText('Products');
});

test('inventory stays usable when every product image request is aborted', async ({
  page,
  loginPage,
  inventoryPage,
}) => {
  await page.route(/\.(jpg|jpeg|png)(\?.*)?$/, (route) => route.abort());

  await loginPage.goto();
  await loginPage.loginAs('standard_user', 'secret_sauce');

  await expect(inventoryPage.inventoryItems).toHaveCount(6);
  await expect
    .poll(() => inventoryPage.productImages.evaluateAll((images) => images.every((image) => (image as HTMLImageElement).naturalWidth === 0)))
    .toBe(true);

  await inventoryPage.addToCart('Sauce Labs Backpack');
  await expect(inventoryPage.cartBadge).toHaveText('1');
});
