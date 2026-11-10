// The delivery pipeline drawn (plan 037): a ticket's three tags (its station, who holds it, its returns), the track with its
// return arcs and the station a click opens, and the seven dots of a card. Pure markup over row.delivery (shared/delivery.mjs).
import { plural } from '../../../shared/format.mjs';
import { ms } from '../../../shared/time.mjs';
import { DELIVERY_HOLDER_WORDS as HOLDER_WORDS, NEXT_SHORT, RETURN_WORDS, STATION_STATE_WORDS, STATION_WORDS, WORK_STATE_WORDS } from '../../../shared/vocab.mjs';
import { html } from '../html.js';
import { S } from '../state.js';
import { span } from './answers.js';
import { nextText } from './stage.js';
import { whenOf } from './task.js';

export const stationName = (k) => STATION_WORDS[k]?.[0] ?? k;
const sinceOf = (d) => (ms(d?.since) ? span(ms(d.since), Date.now()) : '');
const isDone = (d) => d.at === 'done' && d.stations.find((s) => s.key === 'done')?.state === 'passed';
const nextOf = (row) => nextText({ next: row.delivery?.next, pr: row.stage?.pr });
const EVENT_ICON = { pass: '✓', fail: '✕', return: '↺', info: '•' };

/** Its returns in words: "↺ 3 returns, 1 open". */
export function returnsWord(d) {
  if (!d?.returned) return '';
  return `↺ ${plural(d.returned, 'return')}${d.open ? `, ${d.open} open` : ', all closed'}`;
}

/** Who holds it as [css class, icon, words]: a problem first, then the holder; nothing once done. */
export function holderOf(row) {
  const d = row.delivery;
  if (row.work_state === 'problem') return ['bad', '!', 'Problem'];
  if (!d?.holder) return ['done', '✓', 'Nothing waits'];
  const [cls, icon, word] = HOLDER_WORDS[d.holder] ?? HOLDER_WORDS.nobody;
  const short = d.holder === 'you' && NEXT_SHORT[d.next];
  return [cls, icon, short ? `${word}: ${short}` : word];
}

/** The head's three tags: where it is and for how long, who holds it, how often it went back. */
export function deliveryTags(row) {
  const d = row.delivery;
  if (!d?.stations?.length) return '';
  const done = isDone(d);
  const here = d.stations.find((s) => s.key === d.at);
  const since = sinceOf(d);
  const [cls, icon, word] = holderOf(row);
  const tip = row.work_state === 'problem' ? WORK_STATE_WORDS.problem[3] : nextOf(row);
  const why = d.returns.flatMap((r) => r.why.map((w) => `${stationName(r.from)}: ${w.word}`)).join('\n');
  return html`<div class="dtags" aria-label="Where this ticket stands">
    <span class="dtag st${done ? ' done' : ''}" data-tag="station" data-tip="${STATION_WORDS[d.at]?.[1] ?? ''}"><span class="dtag-i" aria-hidden="true">${done ? '★' : '●'}</span>${done ? here.signal : stationName(d.at)}${since ? html` <small>${done ? `${since} ago` : since}</small>` : ''}</span>
    <span class="dtag ${cls}" data-tag="holder"${tip ? html` data-tip="${tip}"` : ''}><span class="dtag-i" aria-hidden="true">${icon}</span>${word}</span>
    ${d.returned ? html`<span class="dtag rw${d.open ? ' open' : ''}" data-tag="returns" data-tip="${why}">${returnsWord(d)}</span>` : ''}</div>`;
}

/** The rail into a station: green once reached, dashed into one that must pass again, grey ahead. */
const railOf = (state) => (state === 'redo' ? ' r-redo' : state === 'todo' ? '' : ' r-on');

function drawer(row, d, key) {
  const s = d.stations.find((x) => x.key === key);
  if (!s) return '';
  const back = d.returns.filter((r) => r.from === key || r.to === key);
  return html`<div class="dst-drawer" role="region" aria-label="${stationName(key)}: what happened there">
    <div class="dst-dh"><b>${stationName(key)}</b><span>${s.signal}${s.probable ? ' · probable' : ''}</span><small>${STATION_WORDS[key]?.[1] ?? ''}</small></div>
    ${s.events.length ? html`<ol class="dev">${s.events.map((e) => html`<li class="dev-i ${e.kind}${e.probable ? ' inf' : ''}"><span class="dev-k" aria-hidden="true">${EVENT_ICON[e.kind] ?? '•'}</span><span class="dev-w">${e.word}${e.count > 1 ? ` ×${e.count}` : ''}${e.probable ? ' · probable' : ''}</span><small>${e.ts ? whenOf(e.ts) : ''}</small></li>`)}</ol>`
    : html`<p class="ov-none">Nothing recorded at this station.</p>`}
    ${back.length && key === 'build' ? html`<p class="dst-note">${plural(back.reduce((n, r) => n + r.count, 0), 'return')} landed here: ${back.map((r) => `${RETURN_WORDS[r.from] ?? r.from} ×${r.count}`).join(', ')}.</p>` : ''}</div>`;
}

/** The track: one node per station, the rail between them, an arc under it for each return, one line for where it is
 *  and what comes next, and the station a click opened. */
export function deliveryTrack(row) {
  const d = row.delivery;
  if (!d?.stations?.length) return '';
  const id = `${row.project}/${row.subject}`;
  const n = d.stations.length;
  const pos = (k) => d.stations.findIndex((s) => s.key === k);
  const open = typeof S.station === 'string' && S.station.startsWith(`${id}|`) ? S.station.slice(id.length + 1) : null;
  const done = isDone(d);
  const nodes = d.stations.map((s, i) => {
    const [icon, words] = STATION_STATE_WORDS[s.state] ?? ['', s.state];
    const here = s.key === d.at && !done ? (row.work_state === 'problem' && s.state !== 'failed' ? '' : HOLDER_WORDS[d.holder]?.[2] ?? '') : '';
    return html`<li class="dst ${s.state}${s.probable ? ' prob' : ''}${i ? railOf(s.state) : ''}${open === s.key ? ' open' : ''}${s.key === d.at ? ' at' : ''}"><button class="dst-b" data-station="${id}|${s.key}" aria-expanded="${String(open === s.key)}" aria-label="${stationName(s.key)}: ${s.signal}. ${words}${s.probable ? ', probable' : ''}">${here ? html`<span class="dst-here">${here}</span>` : ''}<span class="dst-n" aria-hidden="true">${icon}</span><span class="dst-name">${stationName(s.key)}</span><span class="dst-sig">${s.signal}${s.probable ? ' · probable' : ''}</span></button></li>`;
  });
  const arcs = d.returns.map((r, i) => {
    const a = pos(r.to), b = pos(r.from);
    if (a < 0 || b <= a) return '';
    const l = ((a + 0.5) / n) * 100, w = ((b - a) / n) * 100, h = 14 + i * 22;
    return html`<div class="darc${r.open ? ' open' : ''}" style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%;height:${h}px"></div><span class="darc-l${r.open ? ' open' : ''}" style="left:${(l + w / 2).toFixed(2)}%;top:${h + 2}px" data-tip="${r.why.map((x) => `${x.word}${x.ts ? ` · ${whenOf(x.ts)}` : ''}`).join('\n')}">↺ ${RETURN_WORDS[r.from] ?? r.from} ×${r.count}${r.open ? ' · open' : ''}</span>`;
  });
  const since = sinceOf(d);
  const [hc, , hw] = holderOf(row);
  const next = done ? '' : nextOf(row);
  const where = done ? html`Done${since ? ` ${since} ago` : ''}` : html`${hw} at <b>${stationName(d.at)}</b>${since ? ` for ${since}` : ''}`;
  return html`<section class="dtrack" aria-label="Delivery pipeline">
    <ol class="dst-list" style="--n:${n}">${nodes}</ol>
    ${d.returns.length ? html`<div class="darcs" style="height:${14 + (d.returns.length - 1) * 22 + 24}px" aria-hidden="true">${arcs}</div>` : ''}
    <div class="dnow"><span class="dnow-dot ${hc}" aria-hidden="true"></span><span>${where}</span>${next ? html`<span class="sep">${next}</span>` : ''}${d.returned ? html`<span class="dtag rw sm${d.open ? ' open' : ''}">${returnsWord(d)}</span>` : ''}<span class="dnow-hint">${open ? '' : 'A station opens what happened there'}</span></div>
    ${open ? drawer(row, d, open) : ''}</section>`;
}

/** The track as seven dots, for a card or a line. */
export function miniTrack(d) {
  if (!d?.stations?.length) return '';
  return html`<span class="dmini" role="img" aria-label="At ${stationName(d.at)}${d.returned ? `, ${plural(d.returned, 'return')}` : ''}">${d.stations.map((s) => html`<i class="dm ${s.state}" title="${stationName(s.key)}: ${s.signal}"></i>`)}</span>`;
}
