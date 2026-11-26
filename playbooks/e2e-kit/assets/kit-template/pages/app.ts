// Page objects: one place per selector, methods named after what the user does. Keep them thin; assertions stay in
// the specs. The widgets every screen repeats are in ./components; a screen object composes them. Add one class per
// area the catalog lists, and give it to `App` so a spec reaches it as `app.<area>`.
import type { Locator, Page } from '@playwright/test';
import { ConfirmDialog, Pager, Select, Table, Tabs, Toast } from './components';

export class App {
  readonly tabs: Tabs;
  readonly confirm: ConfirmDialog;
  readonly toast: Toast;
  readonly pager: Pager;
  readonly table: Table;

  constructor(readonly page: Page) {
    this.tabs = new Tabs(page);
    this.confirm = new ConfirmDialog(page);
    this.toast = new Toast(page);
    this.pager = new Pager(page);
    this.table = new Table(page);
  }

  /** Goes to an area through the app's own navigation, as a user would. */
  async openArea(name: string | RegExp): Promise<void> {
    await this.page.getByRole('navigation').getByRole('link', { name }).click();
  }

  /** Picks an option of a labelled select. */
  async choose(label: string | RegExp, option: string | RegExp): Promise<void> {
    await Select.byLabel(this.page, label).choose(option);
  }

  /** The open dialog, by its title. */
  dialog(title: string | RegExp): Locator {
    return this.page.getByRole('dialog', { name: title });
  }
}
