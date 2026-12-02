// Component objects for the widgets apps repeat. Each finds its widget by role and accessible name, so it works on most
// UI libraries; a project whose library breaks a default (a select rendered in a portal, a list that is virtualized)
// changes it here once, with the catalog's trap line. Methods are what a user does; assertions stay in the specs.
import { expect, type Locator, type Page } from '@playwright/test';

/** Tabs: `role=tab` buttons; the selected one has aria-selected="true". */
export class Tabs {
  constructor(readonly page: Page, readonly scope: Locator | Page = page) {}
  tab(name: string | RegExp): Locator {
    return this.scope.getByRole('tab', { name, exact: typeof name === 'string' });
  }
  async open(name: string | RegExp): Promise<void> {
    await this.tab(name).click();
    await expect(this.tab(name)).toHaveAttribute('aria-selected', 'true');
  }
}

/** A confirm: a dialog or alertdialog with a question and its buttons. Scoping to it keeps "Close" and "Close
 * ticket" or "Delete" and "Delete all" behind it from matching. */
export class ConfirmDialog {
  constructor(readonly page: Page) {}
  get root(): Locator {
    return this.page.getByRole('alertdialog').or(this.page.getByRole('dialog')).last();
  }
  async confirm(button: string | RegExp = /^(ok|yes|confirm|delete|save)$/i): Promise<void> {
    await this.root.getByRole('button', { name: button }).click();
  }
  async cancel(): Promise<void> {
    await this.root.getByRole('button', { name: /^cancel$/i }).click();
  }
}

/** A toast or notification. It can vanish in 2 to 5 s: assert it with a web-first assertion right after the action,
 * never after a fixed wait, and never as the only proof that a write took (read the record back too). */
export class Toast {
  constructor(readonly page: Page) {}
  locator(text: string | RegExp): Locator {
    return this.page.getByRole('status').or(this.page.getByRole('alert')).filter({ hasText: text });
  }
  async expectShown(text: string | RegExp, timeout = 5_000): Promise<void> {
    await expect(this.locator(text).first()).toBeVisible({ timeout });
  }
}

/** A pager with next and previous buttons and a "page x of y" label. */
export class Pager {
  constructor(readonly page: Page, readonly scope: Locator | Page = page) {}
  async next(): Promise<void> {
    await this.scope.getByRole('button', { name: /next/i }).click();
  }
  async previous(): Promise<void> {
    await this.scope.getByRole('button', { name: /prev/i }).click();
  }
  label(): Locator {
    return this.scope.getByText(/page \d+ of \d+/i);
  }
}

/** A virtualized list or table: only the rows in view exist in the DOM. Find a row by scrolling the container until
 * it renders, never by index; prefer narrowing the list (search, filter) to scrolling when the app offers it. */
export class VirtualList {
  constructor(readonly page: Page, readonly container: Locator, readonly rowRole: 'listitem' | 'row' = 'listitem') {}
  row(text: string | RegExp): Locator {
    return this.container.getByRole(this.rowRole).filter({ hasText: text });
  }
  async scrollTo(text: string | RegExp, maxSteps = 50): Promise<Locator> {
    const row = this.row(text);
    await this.container.evaluate((el) => (el.scrollTop = 0));
    for (let i = 0; i < maxSteps; i++) {
      if (await row.count()) return row;
      const moved = await this.container.evaluate((el) => {
        const before = el.scrollTop;
        el.scrollTop += el.clientHeight * 0.8;
        return el.scrollTop !== before;
      });
      if (!moved) break;
    }
    throw new Error(`row "${text}" not rendered after scrolling the list to its end`);
  }
}

/** A select or combobox. Many libraries render the options in a portal at the end of the page, outside the field:
 * the option is looked up on the page, not inside the field, and only among the options the user sees. */
export class Select {
  /** Where the open options are. A library that gives `role=option` only to an offscreen accessibility copy (the
   * skill's ui-traps.md, Select) sets this once in `support/page-prep.ts` to the visible items' locator. */
  static options: (page: Page) => Locator = (page) => page.getByRole('option');
  constructor(readonly page: Page, readonly field: Locator) {}
  static byLabel(page: Page, label: string | RegExp): Select {
    return new Select(page, page.getByRole('combobox', { name: label }));
  }
  async choose(option: string | RegExp): Promise<void> {
    await this.field.click();
    await Select.options(this.page).filter({ hasText: option }).filter({ visible: true }).first().click();
  }
}

/** A table or grid: rows by the text they contain (the spec's own tagged record), cells by column header. A cell is
 * any of cell, gridcell and rowheader, in document order, so a row header or an ARIA grid keeps the columns aligned. */
export class Table {
  constructor(readonly page: Page, readonly root: Locator = page.getByRole('table').or(page.getByRole('grid'))) {}
  row(text: string | RegExp): Locator {
    return this.root.getByRole('row').filter({ hasText: text });
  }
  async cell(rowText: string | RegExp, column: string): Promise<Locator> {
    const headers = await this.root.getByRole('columnheader').allInnerTexts();
    const index = headers.findIndex((h) => h.trim() === column);
    if (index < 0) throw new Error(`no column "${column}" in ${headers.join(', ')}`);
    const row = this.row(rowText);
    return row.getByRole('cell').or(row.getByRole('gridcell')).or(row.getByRole('rowheader')).nth(index);
  }
}
