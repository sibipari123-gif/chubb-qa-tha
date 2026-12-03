import { expect, type Locator, type Page } from '@playwright/test';
import { BasePage } from './base-page';

export class AdminClaimsPage extends BasePage {
  readonly heading = this.page.getByRole('heading', {
    name: 'Claims Management',
    level: 1,
  });
  readonly statusFilter = this.page.getByLabel('Filter claims by status');

  constructor(page: Page) {
    super(page);
  }

  async open(): Promise<void> {
    await this.page.goto('/admin/claims');
    await expect(this.heading).toBeVisible();
  }

  rowForClaim(claimId: string): Locator {
    return this.page
      .getByRole('row')
      .filter({ hasText: claimId.substring(0, 8) });
  }

  async expectClaimVisible(claimId: string): Promise<void> {
    await expect(this.rowForClaim(claimId)).toBeVisible();
  }

  async changeStatus(claimId: string, statusLabel: string): Promise<void> {
    const row = this.rowForClaim(claimId);
    await expect(row).toBeVisible();
    await row.getByRole('combobox').selectOption({ label: statusLabel });

    const dialog = this.page.getByRole('dialog');
    await expect(dialog).toContainText('Confirm Status Change');
    await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
  }

  async expectStatus(claimId: string, statusLabel: string): Promise<void> {
    await expect(this.rowForClaim(claimId).getByRole('status')).toHaveText(
      statusLabel,
    );
  }
}
