import type { CartPage } from '../pages/CartPage';
import type { CheckoutPage } from '../pages/CheckoutPage';
import type { InventoryPage } from '../pages/InventoryPage';
import { expect, test } from '../fixtures';

const VALID_BUYER = { firstName: 'Ama', lastName: 'Mensah', postalCode: '00233' };
const TAX_RATE = 0.08;

async function startCheckoutWithProduct(
  inventoryPage: InventoryPage,
  cartPage: CartPage,
  productName: string,
): Promise<void> {
  await inventoryPage.addToCart(productName);
  await inventoryPage.openCart();
  await cartPage.proceedToCheckout();
}

test('checkout overview shows item total as the sum of item prices, 8 percent tax, and a matching grand total', async ({
  loggedInInventoryPage,
  cartPage,
  checkoutPage,
}) => {
  const productNames = ['Sauce Labs Backpack', 'Sauce Labs Bike Light'];
  let expectedItemTotal = 0;
  for (const productName of productNames) {
    expectedItemTotal += await loggedInInventoryPage.getPriceOf(productName);
    await loggedInInventoryPage.addToCart(productName);
  }
  await loggedInInventoryPage.openCart();
  await cartPage.proceedToCheckout();
  await checkoutPage.fillBuyerInformation(VALID_BUYER);
  await checkoutPage.continueToOverview();

  const itemTotal = await checkoutPage.getItemTotal();
  const tax = await checkoutPage.getTax();
  const grandTotal = await checkoutPage.getGrandTotal();

  expect(itemTotal).toBeCloseTo(expectedItemTotal, 2);
  expect(tax).toBeCloseTo(Math.round(expectedItemTotal * TAX_RATE * 100) / 100, 2);
  expect(grandTotal).toBeCloseTo(itemTotal + tax, 2);
});

test('completing an order with valid details shows the order confirmation', async ({
  loggedInInventoryPage,
  cartPage,
  checkoutPage,
}) => {
  await startCheckoutWithProduct(loggedInInventoryPage, cartPage, 'Sauce Labs Onesie');
  await checkoutPage.fillBuyerInformation(VALID_BUYER);
  await checkoutPage.continueToOverview();
  await checkoutPage.finishOrder();

  await expect(checkoutPage.confirmationHeader).toHaveText('Thank you for your order!');
});

test('checkout without a first name shows a first name is required error', async ({
  loggedInInventoryPage,
  cartPage,
  checkoutPage,
}) => {
  await startCheckoutWithProduct(loggedInInventoryPage, cartPage, 'Sauce Labs Backpack');
  await checkoutPage.fillBuyerInformation({ lastName: VALID_BUYER.lastName, postalCode: VALID_BUYER.postalCode });
  await checkoutPage.continueToOverview();

  await expect(checkoutPage.errorMessage).toContainText('First Name is required');
});

test('checkout without a postal code shows a postal code is required error', async ({
  loggedInInventoryPage,
  cartPage,
  checkoutPage,
}) => {
  await startCheckoutWithProduct(loggedInInventoryPage, cartPage, 'Sauce Labs Backpack');
  await checkoutPage.fillBuyerInformation({ firstName: VALID_BUYER.firstName, lastName: VALID_BUYER.lastName });
  await checkoutPage.continueToOverview();

  await expect(checkoutPage.errorMessage).toContainText('Postal Code is required');
});
