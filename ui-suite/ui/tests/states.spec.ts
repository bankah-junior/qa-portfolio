import { expect, test } from '../fixtures';

test('cart badge counts added items and disappears when every item is removed', async ({ loggedInInventoryPage }) => {
  await expect(loggedInInventoryPage.cartBadge).toBeHidden();

  await loggedInInventoryPage.addToCart('Sauce Labs Backpack');
  await expect(loggedInInventoryPage.cartBadge).toHaveText('1');

  await loggedInInventoryPage.addToCart('Sauce Labs Bike Light');
  await expect(loggedInInventoryPage.cartBadge).toHaveText('2');

  await loggedInInventoryPage.removeFromCart('Sauce Labs Backpack');
  await loggedInInventoryPage.removeFromCart('Sauce Labs Bike Light');
  await expect(loggedInInventoryPage.cartBadge).toBeHidden();
});

test('cart page lists exactly the products that were added', async ({ loggedInInventoryPage, cartPage }) => {
  await loggedInInventoryPage.addToCart('Sauce Labs Onesie');
  await loggedInInventoryPage.addToCart('Sauce Labs Fleece Jacket');
  await loggedInInventoryPage.openCart();

  await expect(cartPage.cartItems).toHaveCount(2);
  await expect(cartPage.cartItemNames).toHaveText(['Sauce Labs Onesie', 'Sauce Labs Fleece Jacket']);
});

test('sorting by price low to high orders products from cheapest to most expensive', async ({
  loggedInInventoryPage,
}) => {
  const ascendingPrices = [...(await loggedInInventoryPage.getProductPrices())].sort((a, b) => a - b);

  await loggedInInventoryPage.sortBy('lohi');

  await expect.poll(() => loggedInInventoryPage.getProductPrices()).toEqual(ascendingPrices);
});

test('sorting by name Z to A orders products in reverse alphabetical order', async ({ loggedInInventoryPage }) => {
  const reverseAlphabeticalNames = [...(await loggedInInventoryPage.getProductNames())].sort().reverse();

  await loggedInInventoryPage.sortBy('za');

  await expect.poll(() => loggedInInventoryPage.getProductNames()).toEqual(reverseAlphabeticalNames);
});

test('logging out returns to the login page and blocks direct access to the inventory', async ({
  page,
  loggedInInventoryPage,
  loginPage,
}) => {
  await loggedInInventoryPage.logout();
  await expect(loginPage.loginButton).toBeVisible();

  await page.goto('/inventory.html');

  await expect(loginPage.errorMessage).toContainText('only access');
});
