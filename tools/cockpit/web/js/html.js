// @ts-check
// Markup for the page. Build every piece with html`…`: each value placed in it is escaped, unless the value is itself
// markup (the result of html`` or raw()). Escaping is the default, so a store text can never become markup
// (CKP-NFR-05). Attributes are always written in double quotes: html`<a title="${text}">`.
// A list is rendered item by item and joined; null, undefined and false render nothing; a number renders as text.

/** Markup that is already safe. Only html`` and raw() make one. */
export class Html {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** A text made safe for markup and for a double- or single-quoted attribute. */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** Trusted markup as it is: a constant of the page, never a store value. */
export const raw = (text) => new Html(String(text ?? ''));

function part(v) {
  if (v instanceof Html) return v.text;
  if (Array.isArray(v)) return v.map(part).join('');
  if (v == null || v === false) return '';
  return esc(v);
}

/** A list with a separator between its items, for html``: `${join(items, ' · ')}`. Never `.join(sep)` on markup: it
 *  turns the pieces into text, and html`` would escape them a second time. */
export const join = (list, sep) => list.flatMap((x, i) => (i ? [sep, x] : [x]));

/** Tagged template: html`<b>${value}</b>` escapes value; nested html`` stays markup. */
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) out += part(values[i]) + strings[i + 1];
  return new Html(out);
}
