// @ts-check
// Plan 063 S3: review signals on the v2 board. A task's pull requests come from its subject folder (tools/pr-sync
// remote.yaml, aliases included) and, before any folder exists, from the open list by ticket (`_open-prs.yaml`). An open
// PR with unresolved threads by others, or with changes requested, asks to resolve them (pr-feedback); others' PRs that
// ask the owner's review (`_reviews.yaml`) are review requests (pr-review). Pure; shared by the page and the server.

/** A PR link a play may carry: Bitbucket's or GitHub's, nothing after the number. */
export const PR_URL = /^https:\/\/(bitbucket\.org\/[\w.-]+\/[\w.-]+\/pull-requests|github\.com\/[\w.-]+\/[\w.-]+\/pull)\/\d+$/;

const OPEN = new Set(['open', 'draft']);
const up = (s) => String(s ?? '').toUpperCase();

/** The task's PRs in its project: open and draft first, then by number, newest last. */
export function prsOfTask(snap, project, id) {
  const key = up(id);
  const own = (snap?.subjects ?? []).filter((s) => s.project === project && up(s.subject) === key).flatMap((s) => s.remote?.prs ?? []);
  const early = (snap?.open_prs ?? []).filter((o) => o.project === project).flatMap((o) => o.prs).filter((p) => up(p.ticket) === key);
  const seen = new Set();
  return [...own, ...early].filter((p) => { const k = `${p.repo}#${p.number}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => Number(OPEN.has(b.state)) - Number(OPEN.has(a.state)) || a.number - b.number);
}

/** The open PR the card speaks of, and whether it asks to resolve: { pr, pending, changes, resolve }; null with none. */
export function reviewSignal(prs) {
  const open = (prs ?? []).filter((p) => OPEN.has(p.state));
  if (!open.length) return null;
  const pick = open.find((p) => (p.pending ?? 0) > 0 || p.review === 'changes_requested') ?? open[0];
  const pending = Number.isInteger(pick.pending) ? pick.pending : null;
  const changes = pick.review === 'changes_requested';
  return { pr: pick, pending, changes, resolve: (pending ?? 0) > 0 || changes };
}

/** Others' open PRs that ask the owner's review, in this project. */
export const reviewRequests = (snap, project) => (snap?.reviews ?? []).filter((r) => r.project === project).flatMap((r) => r.prs);

/** Whether a PR link is one the snapshot lists (a task's, the open list's or a review request's), of `project` when
 *  one is named, so a play never runs one project's PR in another's folder. */
export function prUrlKnown(snap, url, project = null) {
  const mine = (x) => project === null || x.project === project;
  const all = [...(snap?.subjects ?? []).filter(mine).flatMap((s) => s.remote?.prs ?? []), ...(snap?.open_prs ?? []).filter(mine).flatMap((o) => o.prs), ...(snap?.reviews ?? []).filter(mine).flatMap((r) => r.prs)];
  return PR_URL.test(String(url ?? '')) && all.some((p) => p.url === url);
}
