// navigate: reaches an area by its route or through the app's menu, and waits until it has loaded. Doc:
// docs/capabilities/navigate.md.
import { expect, type Locator, type Page } from '@playwright/test';
import { adapter } from '../adapter';
import type { MenuStep } from './types';

export type NavigateCapability = {
  /** Goes to the area and waits for its `ready` locator. `via: 'menu'` clicks through the menu even when a route exists. */
  to(area: string, via?: 'route' | 'menu'): Promise<void>;
  /** The areas the adapter maps. */
  areas(): string[];
};

/** A menu step's target. A name matches whole (`exact`), so "Users" never clicks "User groups"; a link in the
 * navigation wins over a menu item, then over any other link, whatever their order on the page. */
async function stepLocator(page: Page, step: MenuStep): Promise<Locator> {
  if (typeof step === 'function') return step(page);
  const name = typeof step === 'string' ? { name: step, exact: true } : { name: step };
  // Only visible matches: an app may keep a hidden copy of its menu (a mobile one) ahead of the shown one.
  const ranked = [
    page.getByRole('navigation').getByRole('link', name),
    page.getByRole('menuitem', name),
    page.getByRole('link', name),
  ].map((l) => l.filter({ visible: true }));
  // Wait for any of them (a menu may still be opening), then take the best ranked that shows.
  await ranked[0].or(ranked[1]).or(ranked[2]).first().waitFor();
  for (const l of ranked) if (await l.first().isVisible()) return l.first();
  return ranked[2].first();
}

export function navigateFor(page: Page): NavigateCapability {
  return {
    async to(area, via) {
      const a = adapter.nav.areas[area];
      if (!a) throw new Error(`AREA_NOT_MAPPED: ${area}: add it to adapter.nav.areas (docs/capabilities/navigate.md)`);
      const how = via ?? (a.route ? 'route' : 'menu');
      if (how === 'route') {
        if (!a.route) throw new Error(`AREA_NOT_MAPPED: ${area}.route`);
        await page.goto(a.route);
      } else {
        if (!a.menu?.length) throw new Error(`AREA_NOT_MAPPED: ${area}.menu`);
        // A new context's page is blank: open the app first, so the menu exists to click.
        if (page.url() === 'about:blank') await page.goto('/');
        for (const step of a.menu) await (await stepLocator(page, step)).click();
      }
      await expect(a.ready(page)).toBeVisible();
    },
    areas: () => Object.keys(adapter.nav.areas),
  };
}
