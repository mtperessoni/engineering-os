// @ts-check
// The focus mode's moves (plan 026 review 1): what its buttons and keys do to the UI state, apart from the DOM, so a
// test walks the queue through the same code as the page. main.js calls these and renders.
import { S, readSet, saveSet } from '../state.js';

/** Go to an item. */
export function goTo(id) { S.focusId = id; }

/** Later: the item goes to the end of the queue while it asks the same thing, and the next one comes up. */
export function skip(key, then) { S.focusSkip.add(key); S.focusId = then || null; }

/** Seen: the same mark as Now's "Seen", then the next item. */
export function markSeen(key, then) {
  S.seenMarks = readSet('cockpit.seenMarks'); S.seenMarks.add(key); saveSet('cockpit.seenMarks', S.seenMarks);
  S.focusId = then || null;
}

/** Entering #/focus. From Now or its side panel it starts at the longest wait and remembers the way back; from an
 *  item's page, the place is kept. `from`: the hash it came from. */
export function enterFocus(from) {
  const hash = from || '#/';
  if (hash !== '#/' && !hash.startsWith('#/compact')) return;
  S.focusId = null; S.focusAt = 0; S.focusFrom = hash;
}

/** The key a keydown means on the focus mode, or null: never while typing, behind the open sheet or on a held key;
 *  a letter whatever Caps Lock says. `on`: { hash, drawerOpen }. */
export function focusKey(e, { hash, drawerOpen }) {
  if (!String(hash || '').startsWith('#/focus') || drawerOpen || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return null;
  if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target?.tagName ?? '')) return null;
  return e.key.length === 1 ? e.key.toLowerCase() : e.key;
}

/** Where the keyboard goes after a redraw of the focus mode (review 2), or null to leave it: to the title on a new
 *  screen, back to its control on the same one. A field outside the page keeps it, so what is being typed in the top
 *  search never turns into focus keys. screen: the item's id, 'gone', 'done', or null off the mode; shown: the last one. */
export function focusTarget({ screen, shown, onTitle, keyed, inMain, outside }) {
  if (outside) return null;
  if (screen !== shown) return screen ? 'title' : null;
  if (onTitle) return 'title';
  if (keyed) return 'keyed';
  return screen && inMain ? 'title' : null;
}

/** The narrow side panel: #/compact, and the focus mode entered from it. */
export const compactOn = (hash, from) => String(hash || '').startsWith('#/compact')
  || (String(hash || '').startsWith('#/focus') && String(from || '').startsWith('#/compact'));
