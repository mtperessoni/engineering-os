// The delivery pipeline drawn (plan 037): a ticket's three tags (its station, who holds it, its returns), the track with its
// return arcs and the station a click opens, and the seven dots of a card. Pure markup over row.delivery (shared/delivery.mjs).
import { flowAxis } from '../../../shared/flow.mjs';
import { dur, plural } from '../../../shared/format.mjs';
import { pipelineResult } from '../../../shared/pipeline.mjs';
import { ms } from '../../../shared/time.mjs';
import { DELIVERY_HOLDER_WORDS as HOLDER_WORDS, NEXT_SHORT, PIPELINE_WORDS, RETURN_WORDS, STATION_STATE_WORDS, STATION_WORDS, WORK_STATE_WORDS } from '../../../shared/vocab.mjs';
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

/** Timeline: a row per station on one clock (long pauses squeezed to a band, shared/flow.mjs), each event a dot, each return
 *  an arrow down to Build, where it is now up to now, and the runs under it. `runs`: the ticket's, by start. */
export function stationTimeline(row, runs = []) {
  const d = row.delivery;
  if (!d?.stations?.length) return '';
  const now = Date.now();
  const events = d.stations.flatMap((s, i) => s.events.filter((e) => ms(e.ts)).map((e) => ({ ...e, at: i, t: ms(e.ts) })));
  const ran = runs.filter((r) => ms(r.started)).map((r) => ({ r, from: ms(r.started), to: Math.max(ms(r.updated) || 0, ms(r.started)) }));
  const done = isDone(d);
  const since = ms(d.since);
  const spans = [...events.map((e) => ({ from: e.t, to: e.t })), ...ran.map((x) => ({ from: x.from, to: x.to })), ...(!done && since ? [{ from: since, to: now }] : [])];
  if (!spans.length) return html`<p class="ov-none">Nothing recorded on a clock yet.</p>`;
  const ax = flowAxis(spans);
  const L = 118, W = 862, ROW = 26, TOP = 10;
  const X = (t) => L + (ax.x(t) / 100) * W;
  const Y = (i) => TOP + i * ROW + ROW / 2;
  const n = d.stations.length;
  const build = d.stations.findIndex((s) => s.key === 'build');
  const lanes = ran.slice(-6);
  const runTop = TOP + n * ROW + 12;
  const H = runTop + lanes.length * 18 + 30;
  const atIx = d.stations.findIndex((s) => s.key === d.at);
  const [hc] = holderOf(row);
  const rowsSvg = d.stations.map((s, i) => html`<line class="dtl-grid" x1="${L}" x2="${L + W}" y1="${Y(i)}" y2="${Y(i)}"></line><text class="dtl-name${i === atIx && !done ? ' at' : ''}" x="${L - 10}" y="${Y(i) + 4}" text-anchor="end">${stationName(s.key)}</text>`);
  const pauses = ax.gaps.map((g) => html`<rect class="dtl-pause" x="${(L + (g.at / 100) * W).toFixed(1)}" y="${TOP - 4}" width="${Math.max(4, (g.width / 100) * W).toFixed(1)}" height="${runTop + lanes.length * 18 - TOP + 4}" data-tip="${dur(g.minutes)} with nothing recorded"></rect>`);
  const nowBar = !done && since && atIx >= 0 ? html`<line class="dtl-now ${hc}" x1="${X(since).toFixed(1)}" x2="${X(now).toFixed(1)}" y1="${Y(atIx)}" y2="${Y(atIx)}" data-tip="At ${stationName(d.at)} since ${whenOf(d.since)}"></line>` : '';
  const backs = events.filter((e) => e.kind === 'return' && build >= 0).map((e) => {
    const x = X(e.t).toFixed(1), y0 = Y(e.at), y1 = Y(build) + (y0 > Y(build) ? 7 : -7);
    const head = y0 > Y(build) ? `${x - 5},${y1 + 7} ${x},${y1} ${+x + 5},${y1 + 7}` : `${x - 5},${y1 - 7} ${x},${y1} ${+x + 5},${y1 - 7}`;
    return html`<g class="dtl-back" data-tip="${e.word}\n${whenOf(e.ts)}"><line x1="${x}" x2="${x}" y1="${y0}" y2="${y1}"></line><polygon points="${head}"></polygon></g>`;
  });
  const dots = events.map((e) => html`<circle class="dtl-dot ${e.kind}${e.probable ? ' inf' : ''}" cx="${X(e.t).toFixed(1)}" cy="${Y(e.at)}" r="${e.kind === 'info' ? 3.5 : 5}" data-tip="${e.word}${e.count > 1 ? ` ×${e.count}` : ''}${e.probable ? ' · probable' : ''}\n${whenOf(e.ts)}"></circle>`);
  const runsSvg = lanes.map((x, k) => {
    const [cls, , word] = PIPELINE_WORDS[pipelineResult(x.r)] ?? ['', '', ''];
    const x0 = X(x.from), w = Math.max(4, X(x.to) - x0), name = `${x.r.playbook ?? 'run'} ${x.r.run ?? ''}`.trim();
    return html`<rect class="dtl-run ${cls}" x="${x0.toFixed(1)}" y="${runTop + k * 18}" width="${w.toFixed(1)}" height="14" rx="3" data-tip="${name} · ${word}"></rect>${w > 70 ? html`<text class="dtl-run-l" x="${(x0 + 5).toFixed(1)}" y="${runTop + k * 18 + 11}">${name}</text>` : ''}`;
  });
  // A label at each stretch's start, and inside a long stretch every few hours, never closer than 120px.
  const HOUR = 3600000;
  let last = -Infinity;
  const ticks = ax.blocks.flatMap((b) => {
    const perMs = (X(b.to) - X(b.from)) / Math.max(1, b.to - b.from);
    const step = [1, 3, 6, 12, 24, 48, 96, 168].map((h) => h * HOUR).find((t) => t * perMs >= 120);
    const at = [b.from];
    if (step) for (let t = Math.ceil(b.from / step) * step; t < b.to; t += step) if (t > b.from) at.push(t);
    return at.map((t) => {
      const x = X(t);
      if (x - last < 120 || x > L + W - 60) return '';
      last = x;
      return html`<text class="dtl-tick" x="${x.toFixed(1)}" y="${H - 6}">${whenOf(new Date(t).toISOString())}</text>`;
    });
  });
  return html`<div class="dtl-wrap"><svg class="dtl" viewBox="0 0 1000 ${H}" role="img" aria-label="${stationName(d.at)} now; ${plural(d.returned, 'return')} to Build">
    ${rowsSvg}${pauses}${lanes.length ? html`<text class="dtl-name sm" x="${L - 10}" y="${runTop + 11}" text-anchor="end">Runs</text>` : ''}${runsSvg}${nowBar}${backs}${dots}${ticks}</svg></div>
    <div class="dtl-keys"><span><i class="dtl-k pass"></i>passed</span><span><i class="dtl-k return"></i>sent back to Build</span><span><i class="dtl-k fail"></i>failed</span><span><i class="dtl-k inf"></i>probable</span><span class="muted">a grey band: a long pause, squeezed</span></div>`;
}
