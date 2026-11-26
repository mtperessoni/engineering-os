// Page and component objects: one place per selector, methods named after what the user does. Keep them thin;
// assertions stay in the specs. Wrap each widget the app repeats (select, table, modal, date picker, pager) once here.
import { expect, type Locator, type Page } from '@playwright/test';

export class App {
  constructor(readonly page: Page) {}

  /** Goes to an area through the app's own navigation, as a user would. */
  async openArea(name: string | RegExp): Promise<void> {
    await this.page.getByRole('navigation').getByRole('link', { name }).click();
  }

  /** Picks an option of a labelled select. */
  async choose(label: string | RegExp, option: string | RegExp): Promise<void> {
    await this.page.getByRole('combobox', { name: label }).click();
    await this.page.getByRole('option', { name: option }).click();
  }

  /** A table row, found by text it contains (the spec's own tagged record, never an index). */
  row(text: string | RegExp): Locator {
    return this.page.getByRole('row').filter({ hasText: text });
  }

  /** The open dialog, by its title. */
  dialog(title: string | RegExp): Locator {
    return this.page.getByRole('dialog', { name: title });
  }

  async expectToast(text: string | RegExp): Promise<void> {
    await expect(this.page.getByRole('alert').filter({ hasText: text })).toBeVisible();
  }
}
