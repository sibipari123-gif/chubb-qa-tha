import {
  expect,
  test as base,
  type Browser,
  type BrowserContext,
  type Page,
} from '@playwright/test';
import { env, type Role } from '../../support/env';

/**
 * Logs in through the real BFF, then seeds the persisted Zustand auth store so
 * the app header and role-aware UI behave exactly as after a manual login.
 */
async function authenticatedPage(
  browser: Browser,
  role: Role,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: env.baseURL,
    viewport: { width: 1440, height: 900 },
  });

  const response = await context.request.post('/api/auth/login', {
    data: env.users[role],
  });

  if (response.status() !== 200) {
    throw new Error(
      `API login failed for ${role}: HTTP ${response.status()} ${await response.text()}`,
    );
  }

  const user = await response.json();

  await context.addInitScript((profile) => {
    window.localStorage.setItem(
      'auth-storage',
      JSON.stringify({
        state: { user: profile, isAuthenticated: true },
        version: 0,
      }),
    );
  }, user);

  const page = await context.newPage();
  return { context, page };
}

export const test = base.extend<{
  claimantPage: Page;
  adminPage: Page;
}>({
  claimantPage: async ({ browser }, use) => {
    const { context, page } = await authenticatedPage(browser, 'claimant');
    await use(page);
    await context.close();
  },

  adminPage: async ({ browser }, use) => {
    const { context, page } = await authenticatedPage(browser, 'admin');
    await use(page);
    await context.close();
  },
});

export { expect, env };
