import { expect, test } from '../fixtures/auth-fixtures';
import { AdminClaimsPage } from '../pom/admin-claims-page';
import { ClaimsPage } from '../pom/claims-page';
import { LoginPage } from '../pom/login-page';

test.describe('Access control', () => {
  test('anonymous visitor is redirected from claims to login', async ({
    page,
  }) => {
    await page.goto('/claims');

    await expect(page).toHaveURL(/\/login/);
    await expect(new LoginPage(page).submitButton).toBeVisible();
  });

  test('claimant is refused access to the admin claims page', async ({
    claimantPage,
  }) => {
    await claimantPage.goto('/admin/claims');

    await expect(claimantPage).toHaveURL(/\/claims$/);
    await expect(new ClaimsPage(claimantPage).heading).toBeVisible();
    await expect(new AdminClaimsPage(claimantPage).heading).toHaveCount(0);
  });
});
