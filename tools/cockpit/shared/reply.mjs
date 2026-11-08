// How the cockpit continues a session (plan 017 slice 3), shared by the page and the server. Pure, no I/O.
//   continueMode  where an answer to this session goes: VS Code (live there), here (ended: the server resumes it), none
//   replyLink     the extension link that opens a session with the answer typed in (it fills the box, never sends; an
//                 already open tab drops the text, so the page copies it first: ui/reply.js openLive)
//   quickAnswers  one-click answers to a numbered decision sheet, then "go ahead"
//   sheetChoices  a sheet's lettered choices, and sheetAnswer the picks as "1A 2B" (plan 023 slice 5)
//   decisionsOf   the choices to show: a linked run's structured ask first, else sheetChoices (slice 6)
// A live session is never resumed by the server: a second process on the same session writes a second history that
// its VS Code tab never shows (plan 017 D6).

export const REPLY = { maxChars: 4000, goAhead: 'Siga em frente' };

/** A session id the CLI and the extension accept: no path characters, and not starting with "-" (after `-r` the CLI
 *  would read it as a flag). */
export const safeId = (id) => typeof id === 'string' && /^[A-Za-z0-9][\w-]{0,63}$/.test(id);

export function continueMode(s, { running = false } = {}) {
  if (!s || !safeId(s.id)) return { mode: 'none', why: 'this session has no id the CLI accepts' };
  if (running) return { mode: 'none', why: 'the cockpit is continuing it now' };
  if (s.live) {
    return s.entrypoint === 'claude-vscode' ? { mode: 'vscode', why: 'open in VS Code: the answer goes into the box of its tab; press Enter there' }
      : { mode: 'none', why: 'open in a terminal: answer it there' };
  }
  if (!s.cwd) return { mode: 'none', why: 'its folder is not known' };
  return { mode: 'here', why: 'ended: the cockpit resumes it in its folder and shows the answer here' };
}

export function replyLink(id, text) {
  const t = String(text ?? '').trim().slice(0, REPLY.maxChars);
  if (!safeId(id) || !t) return null;
  return `vscode://anthropic.claude-code/open?session=${encodeURIComponent(id)}&prompt=${encodeURIComponent(t)}`;
}

/** The decisions of a numbered sheet that offer lettered choices (plan 023 slice 5), first of each number:
 *  '1. Escopo: A) seguir B) parar' → { n: '1', title: 'Escopo', choices: [{letter:'A',text:'seguir'}, {letter:'B',text:'parar'}] }. */
export function sheetChoices(ask) {
  const seen = new Set();
  const out = [];
  for (const o of ask?.options ?? []) {
    const m = /^(\d+)[.)]\s+(.*)$/.exec(String(o));
    if (!m || seen.has(m[1])) continue;
    seen.add(m[1]);
    const parts = m[2].split(/(?:^|\s)([A-Z])\)\s*/);
    const choices = [];
    for (let i = 1; i + 1 < parts.length; i += 2) {
      if (!choices.some((c) => c.letter === parts[i])) choices.push({ letter: parts[i], text: parts[i + 1].trim().replace(/[,;]$/, '').trim() });
    }
    if (choices.length) out.push({ n: m[1], title: parts[0].trim().replace(/:$/, ''), choices });
  }
  return out;
}

/** The run whose gate speaks for a session, or null: a confirmed link only (a probable one is a guess by subject and
 *  time, review 1 of plan 023 slice 6), the newest gate first. */
export function gateRunOf(s, runs = []) {
  return (s?.runs ?? []).filter((l) => l?.link === 'confirmed').map((l) => runs.find((r) => r?.id === l.run && r.waiting))
    .filter(Boolean).sort((a, b) => (Date.parse(b.waiting.since ?? '') || 0) - (Date.parse(a.waiting.since ?? '') || 0))[0] ?? null;
}

/** The decisions to pick from (plan 023 slice 6): a linked run's structured ask at its waiting gate first (run
 *  contract §4), else the session's numbered prose. runs: the snapshot's runs. */
export function decisionsOf(s, runs = []) {
  const items = gateRunOf(s, runs)?.waiting.ask?.items;
  if (!items?.length) return sheetChoices(s?.ask);
  return items.map((i) => ({ n: String(i.n), title: i.title, choices: i.choices.map((c) => ({ letter: c.letter, text: c.text })),
    ...(i.recommended ? { recommended: i.recommended } : {}) }));
}

/** The answer to a sheet from its picks ({ '1': 'A', '3': 'B' }), in sheet order: "1A 3B". A decision without a pick
 *  goes with the recommendation, so it is left out. */
export function sheetAnswer(picks) {
  return Object.entries(picks ?? {}).filter(([n, l]) => /^\d+$/.test(n) && /^[A-Z]$/.test(l))
    .sort((a, b) => Number(a[0]) - Number(b[0])).map(([n, l]) => `${n}${l}`).join(' ');
}

export function quickAnswers(ask) {
  const seen = new Set();
  const out = [];
  for (const o of ask?.options ?? []) {
    const n = /^(\d+)[.)]\s/.exec(String(o))?.[1];
    if (!n || seen.has(n)) continue;
    seen.add(n);
    const words = String(o).replace(/^\d+[.)]\s+/, '').trim();
    out.push({ text: n, title: String(o), label: `${n} · ${words.length > 40 ? `${words.slice(0, 39)}…` : words}` });
  }
  out.push({ text: REPLY.goAhead, title: 'Go ahead with the recommendations', label: REPLY.goAhead });
  return out;
}
