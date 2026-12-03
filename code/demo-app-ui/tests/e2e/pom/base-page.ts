import { expect, type Locator, type Page } from '@playwright/test';

export abstract class BasePage {
  protected constructor(protected readonly page: Page) {}

  protected async expectPath(pattern: RegExp): Promise<void> {
    await expect(this.page).toHaveURL(pattern);
  }

  protected locator(selector: string): Locator {
    return this.page.locator(selector);
  }
}
