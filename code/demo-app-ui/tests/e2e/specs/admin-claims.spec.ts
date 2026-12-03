import { createClaim, withSession } from '../../support/bff-client';
import { expect, test } from '../fixtures/auth-fixtures';
import { AdminClaimsPage } from '../pom/admin-claims-page';
import { buildClaim } from '../test-data/claim-data';

test.describe('Admin claim management', () => {
  test('admin can move a submitted claim to Under Review', async ({ adminPage }) => {
    const claim = await withSession('claimant', (api) =>
      createClaim(api, buildClaim()),
    );
    const adminClaims = new AdminClaimsPage(adminPage);

    await adminClaims.open();
    await adminClaims.expectClaimVisible(claim.claimId);
    await adminClaims.expectStatus(claim.claimId, 'Submitted');

    await adminClaims.changeStatus(claim.claimId, 'Under Review');

    await expect(adminPage.getByText('Claim status updated to Under Review')).toBeVisible();
    await adminClaims.expectStatus(claim.claimId, 'Under Review');
  });
});
