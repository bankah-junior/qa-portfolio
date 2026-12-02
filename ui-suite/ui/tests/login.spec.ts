import { expect, PASSWORD, test, USERS } from '../fixtures';

test.beforeEach(async ({ loginPage }) => {
  await loginPage.goto();
});

test('standard user logs in and lands on the Products page', async ({ page, loginPage, inventoryPage }) => {
  await loginPage.loginAs(USERS.standard, PASSWORD);

  await expect(page).toHaveURL(/inventory\.html/);
  await expect(inventoryPage.pageTitle).toHaveText('Products');
});

test('locked out user sees a locked out error and stays on the login page', async ({ page, loginPage }) => {
  await loginPage.loginAs(USERS.lockedOut, PASSWORD);

  await expect(loginPage.errorMessage).toContainText('this user has been locked out');
  await expect(page).not.toHaveURL(/inventory\.html/);
});

test('wrong password shows a username and password do not match error', async ({ loginPage }) => {
  await loginPage.loginAs(USERS.standard, 'not_the_password');

  await expect(loginPage.errorMessage).toContainText('Username and password do not match');
});

test('empty username shows a username is required error', async ({ loginPage }) => {
  await loginPage.loginAs('', PASSWORD);

  await expect(loginPage.errorMessage).toContainText('Username is required');
});
