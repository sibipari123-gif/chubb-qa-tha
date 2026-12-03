import { env, expect, test } from '../fixtures/auth-fixtures';
import { ClaimsPage } from '../pom/claims-page';
import { LoginPage } from '../pom/login-page';

test.describe('Authentication', () => {
  test('claimant can log in and lands on the claims list', async ({ page }) => {
    const loginPage = new LoginPage(page);

    await loginPage.open();
    await loginPage.login(env.users.claimant.email, env.users.claimant.password);

    await expect(page).toHaveURL(/\/claims$/);
    await expect(new ClaimsPage(page).heading).toBeVisible();
  });

  test('invalid password shows an error and keeps the user on login', async ({
    page,
  }) => {
    const loginPage = new LoginPage(page);

    await loginPage.open();
    await loginPage.login(env.users.claimant.email, 'DefinitelyWrong123!');

    await loginPage.expectInvalidCredentials();
    await expect(page.getByRole('heading', { name: 'Log In', level: 1 })).toBeVisible();
  });
});
