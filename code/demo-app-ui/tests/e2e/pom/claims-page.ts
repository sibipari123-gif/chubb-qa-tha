import { expect, type Page } from '@playwright/test';
import { BasePage } from './base-page';

export class ClaimsPage extends BasePage {
  readonly heading = this.page.getByRole('heading', { name: 'My Claims', level: 1 });
  readonly submitNewClaimButton = this.page.getByRole('button', {
    name: 'Submit New Claim',
  });
  readonly detailModal = this.page.getByTestId('claim-detail-modal');

  constructor(page: Page) {
    super(page);
  }

  async open(): Promise<void> {
    await this.page.goto('/claims');
    await expect(this.heading).toBeVisible();
  }

  rowByDescription(description: string): ReturnType<Page['getByRole']> {
    // The table truncates long descriptions, so match on a unique prefix.
    return this.page.getByRole('row').filter({ hasText: description.slice(0, 40) });
  }

  async expectClaimVisible(description: string): Promise<void> {
    await expect(this.rowByDescription(description)).toBeVisible();
  }

  async openNewClaim(): Promise<void> {
    await this.submitNewClaimButton.click();
    await expect(this.page).toHaveURL(/\/claims\/new$/);
  }

  async openClaimDetails(description: string): Promise<void> {
    const row = this.rowByDescription(description);
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'View Details' }).click();
    await expect(this.detailModal).toBeVisible();
  }

  async expectDetailValue(value: string): Promise<void> {
    await expect(this.detailModal.getByText(value, { exact: false }).first()).toBeVisible();
  }
}
