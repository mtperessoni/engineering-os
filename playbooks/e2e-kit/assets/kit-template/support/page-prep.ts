// What every browser context gets before the app loads: dev-server overlays hidden, the app's own "don't show again"
// flags preset, and the sessionStorage a saved login cannot keep. Past runs lost time to each: an overlay iframe that
// swallowed clicks on a local stack, a cookie banner over a drawer's buttons, a selected tenant kept only in
// sessionStorage, which Playwright's storageState does not save.
import fs from 'node:fs';
import type { BrowserContext, Page } from '@playwright/test';

/** sessionStorage keys to keep with a saved login (a selected tenant or property; a token only when the app keeps it
 * nowhere else): from the catalog, comma-separated in E2E_SESSION_KEYS. Saved under E2E_STATE_DIR beside the login. */
export const SESSION_KEYS = (process.env.E2E_SESSION_KEYS ?? '').split(',').map((k) => k.trim()).filter(Boolean);

/** localStorage flags the app reads to skip a banner or warning a spec is not about (a cookie consent, a dismissed
 * tip). Adapt per project from the catalog's Locator traps; values are flags, never credentials. */
export const LOCAL_STORAGE_PRESETS: Record<string, string> = {};

/** Overlays a local dev server draws over the app when it has a warning; they intercept clicks. */
const OVERLAYS = ['#webpack-dev-server-client-overlay', 'vite-error-overlay', 'nextjs-portal'];

export const sessionPath = (stateFile: string) => stateFile.replace(/\.json$/, '.session.json');
/** The init script the browser tool loads beside a saved login (`npm run session`, plan 071). */
export const mcpInitPath = (stateFile: string) => stateFile.replace(/\.json$/, '.mcp.js');

/** The same preparation as prepareContext, as one script the browser tool adds by path: overlays hidden, flags
 * preset, the login's sessionStorage keys restored once per tab. It may hold a session value, so it lives beside the
 * login, outside the kit, and nothing prints it. */
export function mcpInitScript(stateFile: string): string {
  let saved: { origin: string; values: Record<string, string> } | null = null;
  try {
    saved = JSON.parse(fs.readFileSync(sessionPath(stateFile), 'utf8'));
  } catch {
    saved = null;
  }
  const css = `${OVERLAYS.join(',')}{display:none!important;pointer-events:none!important}`;
  return `(() => {
  const css = ${JSON.stringify(css)};
  const add = () => { const s = document.createElement('style'); s.textContent = css; document.head?.appendChild(s); };
  if (document.head) add(); else document.addEventListener('DOMContentLoaded', add, { once: true });
  const presets = ${JSON.stringify(LOCAL_STORAGE_PRESETS)};
  try { for (const [k, v] of Object.entries(presets)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); } catch {}
  const saved = ${JSON.stringify(saved && Object.keys(saved.values ?? {}).length ? saved : null)};
  const MARK = '__e2e_kit_restored';
  if (!saved || window !== window.top || location.origin !== saved.origin || window.name.includes(MARK)) return;
  for (const [k, v] of Object.entries(saved.values)) if (sessionStorage.getItem(k) === null) sessionStorage.setItem(k, v);
  window.name = window.name ? window.name + ' ' + MARK : MARK;
})();
`;
}

/** Saves the SESSION_KEYS of a signed-in page beside its saved login (outside the kit, like the login), written aside
 * and renamed so two sessions signing in at once never read half a file. */
export async function saveSessionStorage(page: Page, stateFile: string): Promise<void> {
  if (!SESSION_KEYS.length) return;
  const values = await page.evaluate((keys) => Object.fromEntries(keys.map((k) => [k, sessionStorage.getItem(k)]).filter(([, v]) => v !== null)), SESSION_KEYS);
  const partial = `${sessionPath(stateFile)}.${process.pid}.partial`;
  fs.writeFileSync(partial, JSON.stringify({ origin: new URL(page.url()).origin, values }));
  fs.renameSync(partial, sessionPath(stateFile));
}

/** Prepares a context before any page of it loads; `stateFile` restores that login's sessionStorage. */
export async function prepareContext(context: BrowserContext, stateFile?: string): Promise<void> {
  await context.addInitScript((selectors: string[]) => {
    const css = `${selectors.join(',')}{display:none!important;pointer-events:none!important}`;
    const add = () => {
      const style = document.createElement('style');
      style.textContent = css;
      document.head?.appendChild(style);
    };
    if (document.head) add();
    else document.addEventListener('DOMContentLoaded', add, { once: true });
  }, OVERLAYS);
  if (Object.keys(LOCAL_STORAGE_PRESETS).length) {
    await context.addInitScript((presets: Record<string, string>) => {
      for (const [k, v] of Object.entries(presets)) if (localStorage.getItem(k) === null) localStorage.setItem(k, v);
    }, LOCAL_STORAGE_PRESETS);
  }
  if (!SESSION_KEYS.length || !stateFile) return;
  let saved: { origin: string; values: Record<string, string> } | null = null;
  try {
    saved = JSON.parse(fs.readFileSync(sessionPath(stateFile), 'utf8'));
  } catch {
    saved = null; // none saved yet, or being replaced right now: the app picks its default
  }
  if (!saved || !Object.keys(saved.values ?? {}).length) return;
  // Restored once per tab, in the app's own top frame only: never into a third-party iframe, and never again after
  // the app clears a key itself (a sign-out or a tenant switch a spec is testing). The tab's marker is kept in
  // window.name, which survives the tab's navigations and a sessionStorage.clear(), not in sessionStorage itself.
  await context.addInitScript((s: { origin: string; values: Record<string, string> }) => {
    const MARK = '__e2e_kit_restored';
    if (window !== window.top || location.origin !== s.origin || window.name.includes(MARK)) return;
    for (const [k, v] of Object.entries(s.values)) if (sessionStorage.getItem(k) === null) sessionStorage.setItem(k, v);
    window.name = window.name ? `${window.name} ${MARK}` : MARK;
  }, saved);
}
