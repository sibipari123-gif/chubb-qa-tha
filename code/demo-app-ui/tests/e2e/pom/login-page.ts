import { expect, type Page } from '@playwright/test';
import { BasePage } from './base-page';

export class LoginPage extends BasePage {
  readonly emailInput = this.page.getByLabel('Email', { exact: true });
  readonly passwordInput = this.page.getByLabel('Password', { exact: true });
  readonly submitButton = this.page.getByRole('button', { name: 'Log In' });
  readonly errorAlert = this.page
    .getByRole('alert')
    .filter({ hasText: 'Invalid email or password' });

  constructor(page: Page) {
    super(page);
  }

  async open(): Promise<void> {
    await this.page.goto('/login');
    await expect(this.submitButton).toBeVisible();
  }

  async login(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  async expectInvalidCredentials(): Promise<void> {
    await expect(this.errorAlert).toContainText('Invalid email or password');
    await this.expectPath(/\/login$/);
  }
}
