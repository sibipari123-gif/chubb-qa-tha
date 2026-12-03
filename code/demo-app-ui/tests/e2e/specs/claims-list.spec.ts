import { createClaim, withSession } from '../../support/bff-client';
import { expect, test } from '../fixtures/auth-fixtures';
import { ClaimsPage } from '../pom/claims-page';
import { buildClaim } from '../test-data/claim-data';

test.describe('Claims list', () => {
  test('claimant can open the detail modal for an existing claim', async ({
    claimantPage,
  }) => {
    const claim = await withSession('claimant', (api) =>
      createClaim(api, buildClaim()),
    );
    const claimsPage = new ClaimsPage(claimantPage);

    await claimsPage.open();
    await claimsPage.expectClaimVisible(claim.description);
    await claimsPage.openClaimDetails(claim.description);

    await claimsPage.expectDetailValue(claim.incidentLocation);
    await claimsPage.expectDetailValue('$1,234.56');
    await claimsPage.expectDetailValue('Submitted');
    await expect(claimsPage.detailModal).toContainText('Claim Details');

    await claimantPage.getByRole('button', { name: 'Close' }).click();
    await expect(claimsPage.detailModal).toHaveCount(0);
  });
});
