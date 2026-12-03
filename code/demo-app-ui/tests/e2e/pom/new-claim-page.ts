import { expect, type Page } from '@playwright/test';
import { BasePage } from './base-page';

export interface IncidentDetails {
  incidentDate: string;
  incidentLocation: string;
  claimAmount: number;
}

export class NewClaimPage extends BasePage {
  readonly step1 = this.page.getByTestId('wizard-step-1');
  readonly step2 = this.page.getByTestId('wizard-step-2');
  readonly step3 = this.page.getByTestId('wizard-step-3');

  readonly incidentDateInput = this.page.locator('#incidentDate');
  readonly locationInput = this.page.locator('#incidentLocation');
  readonly amountInput = this.page.locator('#claimAmount');
  readonly descriptionInput = this.page.locator('#description');

  readonly nextButton = this.page.getByRole('button', { name: 'Next', exact: true });
  // The banner also has a "Submit Claim" shortcut, so scope to the review step.
  readonly submitButton = this.step3.getByRole('button', { name: 'Submit Claim' });

  constructor(page: Page) {
    super(page);
  }

  async open(): Promise<void> {
    await this.page.goto('/claims/new');
    await expect(this.step1).toBeVisible();
  }

  async fillIncidentDetails(details: IncidentDetails): Promise<void> {
    await this.incidentDateInput.fill(details.incidentDate);
    await this.locationInput.fill(details.incidentLocation);
    await this.amountInput.fill(String(details.claimAmount));
    await expect(this.nextButton).toBeEnabled();
  }

  async fillDescription(description: string): Promise<void> {
    await this.descriptionInput.fill(description);
  }

  async goToStep2(): Promise<void> {
    await this.nextButton.click();
    await expect(this.step2).toBeVisible();
  }

  async goToStep3(): Promise<void> {
    await this.nextButton.click();
    await expect(this.step3).toBeVisible();
  }

  async expectReviewContains(value: string): Promise<void> {
    await expect(this.step3).toContainText(value);
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  async expectFieldError(fieldId: string, message: string): Promise<void> {
    await expect(this.page.locator(`#${fieldId}-error`)).toContainText(message);
  }
}
