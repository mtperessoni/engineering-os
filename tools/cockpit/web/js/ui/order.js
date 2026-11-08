// The order of the ticket page. Plan 032's four answers and plan 030's story both want the first screen, so the viewer
// picks: the choice is theirs, per browser, and either order keeps every block on the page.
import { html } from '../html.js';
import { S } from '../state.js';

const ORDERS = new Map([['summary', 'Summary first'], ['story', 'Story first']]);
const HINTS = { summary: 'The four answers on top, then your move and the story', story: 'Your move and the story on top, then the four answers' };

/** The viewer's order; anything the store holds that is not an order reads as the default. */
export const ticketOrder = () => (ORDERS.has(S.ticketOrder) ? S.ticketOrder : 'summary');

export const arrange = (order, { summary, work }) => (order === 'story' ? html`${work}${summary}` : html`${summary}${work}`);

export const orderSwitch = (on) => html`<div class="seg tk-order" role="group" aria-label="Page order">${[...ORDERS].map(([id, label]) => html`<button class="${on === id ? 'on' : ''}" data-ticket-order="${id}" data-key="order-${id}" aria-pressed="${on === id ? 'true' : 'false'}" title="${HINTS[id]}">${label}</button>`)}</div>`;
