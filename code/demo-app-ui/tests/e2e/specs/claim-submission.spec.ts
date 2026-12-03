import { expect, test } from '../fixtures/auth-fixtures';
import { ClaimsPage } from '../pom/claims-page';
import { NewClaimPage } from '../pom/new-claim-page';
import { buildClaim, tomorrowAsIsoDate } from '../test-data/claim-data';

test.describe('Claim submission', () => {
  test('claimant submits a valid claim through the three-step wizard', async ({
    claimantPage,
  }) => {
    const claim = buildClaim();
    const claimsPage = new ClaimsPage(claimantPage);
    const wizard = new NewClaimPage(claimantPage);

    await claimsPage.open();
    await claimsPage.openNewClaim();

    await wizard.fillIncidentDetails(claim);
    await wizard.goToStep2();

    await wizard.fillDescription(claim.description);
    await expect(wizard.nextButton).toBeEnabled();
    await wizard.goToStep3();

    await wizard.expectReviewContains(claim.incidentLocation);
    await wizard.expectReviewContains('$1,234.56');
    await wizard.submit();

    await expect(claimantPage).toHaveURL(/\/claims$/, { timeout: 30_000 });
    await claimsPage.expectClaimVisible(claim.description);
  });

  test('wizard blocks a future incident date and a too-short description', async ({
    claimantPage,
  }) => {
    const wizard = new NewClaimPage(claimantPage);

    await wizard.open();
    await wizard.incidentDateInput.fill(tomorrowAsIsoDate());
    await wizard.locationInput.fill('12 Harbour Street, Singapore');
    await wizard.amountInput.fill('100');

    await wizard.expectFieldError('incidentDate', 'Incident date cannot be in the future');
    await expect(wizard.nextButton).toBeDisabled();

    await wizard.incidentDateInput.fill('2026-02-15');
    await expect(wizard.nextButton).toBeEnabled();
    await wizard.goToStep2();

    await wizard.fillDescription('Too short');
    await wizard.expectFieldError('description', 'Description must be at least 10 characters');
    await expect(wizard.nextButton).toBeDisabled();
  });
});
