// @ts-check
// Whose work each card is (plan 043). The source of truth decides whenever one answers: the owner's own tracker list,
// the tracker's answer for a ticket off that list (tools/tracker-sync `cited`), the code host's author of a PR
// (tools/pr-sync). The sessions decide only when no source answers: a review skill ran, so it is someone else's work;
// otherwise it is Local, the owner's by default. A mark the owner set on the card wins over all of them. Pure: the
// board, the model and their tests share it.

/** "Mine": what the source says is the owner's, and what no source can say anything of. */
export const MINE = ['you', 'local'];
export const WHO = ['you', 'local', 'other', 'unassigned'];
export const ROLES = ['owner', 'reviewer', 'support'];

/** Whether a task's sessions ran a review skill, or its runs the pr-review playbook. Answering a review of one's own PR
 *  (pr-feedback) is not one. */
export function reviewedIn({ sessions = [], runs = [] } = {}) {
  return sessions.some((s) => (s?.skills ?? []).some((k) => /review/i.test(String(k?.name ?? ''))))
    || runs.some((r) => r?.playbook === 'pr-review');
}

/** Every source's cited tickets by upper-case id, with the source that answered. An id read with no answer is left out. */
export function citedIndex(sources) {
  const out = new Map();
  for (const src of sources ?? []) for (const c of src?.cited ?? []) if (c?.id && c.assignee) out.set(String(c.id).toUpperCase(), { ...c, source: src.source });
  return out;
}

const local = { who: 'local', name: null, role: 'owner', from: 'none', source: null };

/** Your part in someone else's work: support when you committed to it, a review when you only reviewed it. */
function partIn(row, { reviewDefault }) {
  const prs = row?.remote?.prs ?? [];
  if (Number(row?.commits) > 0 || prs.some((p) => p?.role === 'committer')) return 'support';
  if (row?.reviewed || prs.some((p) => p?.role === 'reviewer')) return 'reviewer';
  return reviewDefault ? 'reviewer' : 'support';
}

function fromSources({ row, task, source, cited }) {
  if (task && source && source !== 'plans') return { who: 'you', name: null, role: 'owner', from: 'tracker', source };
  if (!row || (task && source === 'plans')) return local;
  if (row.kind === 'ticket') {
    const c = cited.get(String(row.subject).toUpperCase());
    if (c?.assignee === 'me') return { who: 'you', name: null, role: 'owner', from: 'tracker', source: c.source };
    if (c?.assignee === 'other' || c?.assignee === 'none') {
      return { who: c.assignee === 'other' ? 'other' : 'unassigned', name: c.assignee === 'other' ? c.owner ?? null : null, role: partIn(row, { reviewDefault: false }), from: 'tracker', source: c.source };
    }
  }
  // The code host, for any row the tracker did not answer for: a `pr-<repo>-<n>` folder takes its own PR; any other
  // row is yours when one of its PRs is, and someone else's when every PR the host could tell is theirs.
  const prs = row.remote?.prs ?? [];
  const n = row.kind === 'pr' ? /-(\d+)$/.exec(String(row.subject))?.[1] : null;
  const own = n ? prs.find((p) => String(p?.number) === n) ?? prs[0] : null;
  const told = own ? [own] : prs.filter((p) => typeof p?.mine === 'boolean');
  if (told.some((p) => p?.mine === true)) return { who: 'you', name: null, role: 'owner', from: 'host', source: null };
  if (told.length && told.every((p) => p?.mine === false)) {
    return { who: 'other', name: told.find((p) => p.author)?.author ?? null, role: partIn(row, { reviewDefault: row.kind === 'pr' }), from: 'host', source: null };
  }
  if (row.reviewed) return { who: 'other', name: null, role: partIn(row, { reviewDefault: true }), from: 'session', source: null };
  return local;
}

/**
 * Whose work a board item is: `who` (you, local, other, unassigned), the other person's `name`, the owner's `role`
 * (owner, reviewer, support), `from` (mark, tracker, host, session, none) and the tracker `source` that answered.
 * @param {{row?: any, task?: any, source?: string|null, cited?: Map<string, any>}} input
 */
export function ownershipOf({ row = null, task = null, source = null, cited = new Map() }) {
  const base = fromSources({ row, task, source, cited });
  const m = row?.owner_mark;
  if (!m || !WHO.includes(m.who)) return base;
  const mine = MINE.includes(m.who);
  const role = mine ? 'owner' : ROLES.includes(m.role) && m.role !== 'owner' ? m.role : base.role !== 'owner' ? base.role : 'support';
  return { who: m.who, name: m.who === 'other' ? m.name ?? (base.who === 'other' ? base.name : null) : null, role, from: 'mark', source: base.source };
}

/** One key per group of the Responsible filter: a person by name, case and spaces aside (plan 043 D5). */
export const ownerKey = (o) => (o?.who === 'other' ? `other:${String(o.name ?? '').trim().toLowerCase()}` : String(o?.who ?? 'local'));

const LABELS = { you: 'You', local: 'Local', 'other:': 'Someone else', unassigned: 'Unassigned in source' };

/** The Responsible filter's options from the items on screen: You, Local, each person by name (A to Z), Someone else,
 *  Unassigned; each with its count. A person keeps the first spelling seen. */
export function ownerOptions(list) {
  const seen = new Map();
  for (const o of list ?? []) {
    const key = ownerKey(o);
    const label = LABELS[key] ?? String(o.name).trim();
    const x = seen.get(key) ?? seen.set(key, { key, label, count: 0 }).get(key);
    x.count++;
  }
  const rank = (k) => (k === 'you' ? 0 : k === 'local' ? 1 : k === 'other:' ? 3 : k === 'unassigned' ? 4 : 2);
  return [...seen.values()].sort((a, b) => rank(a.key) - rank(b.key) || a.label.localeCompare(b.label));
}

/** Whether an item stays: each group picked must hold (who and role); a group with nothing picked keeps all. */
export function ownerPasses(o, sel = {}) {
  if (sel.who?.length && !sel.who.includes(ownerKey(o))) return false;
  if (sel.role?.length && !sel.role.includes(o?.role)) return false;
  return true;
}
