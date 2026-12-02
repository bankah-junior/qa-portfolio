import type { Locator, Page } from '@playwright/test';

export interface BuyerInformation {
  firstName: string;
  lastName: string;
  postalCode: string;
}

export class CheckoutPage {
  readonly firstNameInput: Locator;
  readonly lastNameInput: Locator;
  readonly postalCodeInput: Locator;
  readonly continueButton: Locator;
  readonly finishButton: Locator;
  readonly errorMessage: Locator;
  readonly itemTotalLabel: Locator;
  readonly taxLabel: Locator;
  readonly grandTotalLabel: Locator;
  readonly confirmationHeader: Locator;

  constructor(page: Page) {
    this.firstNameInput = page.getByTestId('firstName');
    this.lastNameInput = page.getByTestId('lastName');
    this.postalCodeInput = page.getByTestId('postalCode');
    this.continueButton = page.getByTestId('continue');
    this.finishButton = page.getByTestId('finish');
    this.errorMessage = page.getByTestId('error');
    this.itemTotalLabel = page.getByTestId('subtotal-label');
    this.taxLabel = page.getByTestId('tax-label');
    this.grandTotalLabel = page.getByTestId('total-label');
    this.confirmationHeader = page.getByTestId('complete-header');
  }

  // Empty strings are skipped so negative tests can leave a field untouched.
  async fillBuyerInformation(buyer: Partial<BuyerInformation>): Promise<void> {
    if (buyer.firstName) await this.firstNameInput.fill(buyer.firstName);
    if (buyer.lastName) await this.lastNameInput.fill(buyer.lastName);
    if (buyer.postalCode) await this.postalCodeInput.fill(buyer.postalCode);
  }

  async continueToOverview(): Promise<void> {
    await this.continueButton.click();
  }

  async finishOrder(): Promise<void> {
    await this.finishButton.click();
  }

  async getItemTotal(): Promise<number> {
    return CheckoutPage.readAmount(this.itemTotalLabel);
  }

  async getTax(): Promise<number> {
    return CheckoutPage.readAmount(this.taxLabel);
  }

  async getGrandTotal(): Promise<number> {
    return CheckoutPage.readAmount(this.grandTotalLabel);
  }

  // "Item total: $39.98" -> 39.98
  private static async readAmount(label: Locator): Promise<number> {
    const labelText = await label.innerText();
    return parseFloat(labelText.replace(/[^0-9.]/g, ''));
  }
}
