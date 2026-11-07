// Worktree removal list (slice 0.7). Read-only: it lists, it never removes anything. A worktree is eligible only when its
// branch is merged into a base (proven by ancestry) and `git status` is clean; git-ignored e2e specs are listed for archiving.
// Node >= 24, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export function git(cwd, args) {
  const r = spawnSync('git', ['-C', cwd, ...args], { encoding: 'utf8', timeout: 60000, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  return { ok: r.status === 0, out: (r.stdout || '').replace(/\r\n/g, '\n'), err: r.stderr || '' };
}

/** Pure: parse `git worktree list --porcelain`. The first entry is the main worktree. */
export function parseWorktrees(text) {
  return text.replace(/\r\n/g, '\n').split('\n\n').map((b) => b.trim()).filter(Boolean).map((b, i) => {
    const o = { path: '', head: '', branch: null, detached: false, bare: false, locked: false, main: i === 0 };
    for (const l of b.split('\n')) {
      if (l.startsWith('worktree ')) o.path = l.slice(9); else if (l.startsWith('HEAD ')) o.head = l.slice(5);
      else if (l.startsWith('branch ')) o.branch = l.slice(7).replace(/^refs\/heads\//, ''); else if (l === 'detached') o.detached = true;
      else if (l === 'bare') o.bare = true; else if (l.startsWith('locked')) o.locked = true;
    }
    return o;
  });
}

/** The first of `candidates` that exists as a ref in the repository. */
export function existingBase(repo, candidates) {
  for (const c of candidates) if (git(repo, ['rev-parse', '--verify', '-q', `${c}^{commit}`]).ok) return c;
  return null;
}

const E2E_SKIP = /(^|\/)(node_modules|\.auth|test-results|playwright-report|\.cache)(\/|$)|storageState/i;
/** Git-ignored files under an e2e folder (specs and harness files), never auth state or results. */
export function ignoredE2e(wt) {
  // --directory collapses an ignored folder (a real node_modules, ...) into one entry, so the walk stays cheap; only e2e folders are expanded.
  const top = git(wt, ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory']);
  if (!top.ok) return [];
  const out = [];
  for (const e of top.out.split('\n').filter(Boolean)) {
    if (!/(^|\/)e2e(\/|$)/i.test(e) || E2E_SKIP.test(e)) continue;
    if (e.endsWith('/')) { const inner = git(wt, ['ls-files', '--others', '--ignored', '--exclude-standard', '--', e]); if (inner.ok) out.push(...inner.out.split('\n').filter(Boolean)); }
    else out.push(e);
  }
  return out.filter((f) => /(^|\/)e2e\//i.test(f) && !E2E_SKIP.test(f));
}

const isJunction = (p) => { try { return fs.lstatSync(path.join(p, 'node_modules')).isSymbolicLink(); } catch { return false; } };

/** Assess one linked worktree against the bases that exist in its repository. */
export function assess(repo, wt, bases) {
  const base = existingBase(repo, bases);
  const row = { path: wt.path, branch: wt.branch, detached: wt.detached, head: wt.head.slice(0, 9), base, merged: false, clean: false, junction: false, e2e: [], eligible: false, reasons: [] };
  if (!fs.existsSync(wt.path)) { row.reasons.push('folder missing (prunable entry)'); return row; }
  if (wt.locked) row.reasons.push('locked');
  if (base) row.merged = git(repo, ['merge-base', '--is-ancestor', wt.head, base]).ok; else row.reasons.push('no base ref found');
  if (base && !row.merged) {
    row.reasons.push(`not proven merged into ${base}`);
    // Hint only, never a rule: a squash merge leaves no ancestry, and the host usually deletes the remote branch after it.
    if (wt.branch && !git(repo, ['rev-parse', '--verify', '-q', `refs/remotes/origin/${wt.branch}`]).ok) row.reasons.push('hint: origin/' + wt.branch + ' no longer exists (typical after a squash merge; confirm the PR is merged)');
  }
  const st = git(wt.path, ['status', '--porcelain']);
  row.clean = st.ok && st.out.trim() === '';
  if (!row.clean) {
    const ents = st.out.trim().split('\n');
    row.reasons.push(st.ok ? `git status not clean (${ents.length}: ${ents.slice(0, 3).map((e) => e.trim()).join(', ')}${ents.length > 3 ? ', ...' : ''})` : 'git status failed');
  }
  row.junction = isJunction(wt.path);
  row.eligible = row.merged && row.clean && !wt.locked;
  if (row.eligible) row.e2e = ignoredE2e(wt.path); // only the worktrees that may go need their ignored specs listed
  return row;
}

/** All linked worktrees of the given repositories. `repos`: [{ key, path, bases }]. */
export function removalList(repos) {
  const rows = [];
  for (const r of repos) {
    const l = git(r.path, ['worktree', 'list', '--porcelain']);
    if (!l.ok) { rows.push({ repo: r.key, error: l.err.trim() }); continue; }
    for (const wt of parseWorktrees(l.out).filter((w) => !w.main && !w.bare)) rows.push({ repo: r.key, name: path.basename(wt.path), ...assess(r.path, wt, r.bases) });
  }
  return rows;
}

/** Numbers in the folder and branch names of worktrees that stay: tickets still open. */
export function activeTokens(rows) {
  const t = new Set();
  for (const r of rows.filter((x) => !x.error && !x.eligible)) for (const s of [r.name, r.branch || '']) for (const m of String(s).matchAll(/\d{3,5}/g)) if (!/^20[12]\d$/.test(m[0])) t.add(m[0]);
  return [...t].sort();
}

const q = (s) => `\`${s}\``;
const ps = (p) => p.replace(/\//g, '\\');
/** The Vault-side markdown: eligible list, kept list with reasons, e2e files to archive, and the removal recipe. */
export function renderRemoval({ id, rows, date, recipe, e2eDest }) {
  const ok = rows.filter((r) => !r.error && r.eligible); const keep = rows.filter((r) => !r.error && !r.eligible); const errs = rows.filter((r) => r.error);
  const L = [`# Worktree removal list for project ${id} (proposal, nothing removed)`, '',
    `Generated ${date} by Core \`tools/diet/worktrees.mjs\`. Read-only: no worktree, branch or file was removed or archived. Eligible means the branch is proven merged (the worktree HEAD is an ancestor of the base) **and** \`git status --porcelain\` is empty. Anything else stays. Your yes on this list is the gate; removal then follows the recipe below, one worktree at a time.`, '',
    `**Counts:** ${rows.filter((r) => !r.error).length} linked worktrees, ${ok.length} eligible, ${keep.length} kept.`, ''];
  L.push('## Eligible for removal', '');
  if (!ok.length) L.push('None.', '');
  else {
    L.push('| Worktree | Repo | Branch | Merged into | Junction | Ignored e2e files |', '|---|---|---|---|---|---|');
    for (const r of ok) L.push(`| ${q(r.path)} | ${r.repo} | ${q(r.branch || `detached ${r.head}`)} | ${q(r.base)} | ${r.junction ? 'yes, unlink first' : 'no'} | ${r.e2e.length} |`);
    L.push('');
  }
  const withE2e = ok.filter((r) => r.e2e.length);
  L.push('## Git-ignored e2e files to archive before removal', '');
  if (!withE2e.length) L.push('None among the eligible worktrees.', '');
  else {
    L.push(`Copy each file to \`${e2eDest}\\<worktree folder>\\<same relative path>\` (copy, then verify, then remove the worktree). Auth state, \`node_modules\`, test results and reports are excluded by the lister. Run gitleaks over \`${e2eDest}\` before the archive is accepted (F19): \`gitleaks dir "${ps(e2eDest)}" --no-banner\`.`, '');
    for (const r of withE2e) { L.push(`### ${path.basename(r.path)} (${r.e2e.length} files)`, '', ...r.e2e.slice(0, 60).map((f) => `- ${q(f)}`)); if (r.e2e.length > 60) L.push(`- ... and ${r.e2e.length - 60} more`); L.push(''); }
  }
  L.push('## Kept (not eligible)', '');
  if (!keep.length) L.push('None.', '');
  else { L.push('| Worktree | Repo | Branch | Why it stays |', '|---|---|---|---|'); for (const r of keep) L.push(`| ${q(r.path)} | ${r.repo} | ${q(r.branch || `detached ${r.head}`)} | ${r.reasons.join('; ') || 'n/a'} |`); L.push(''); }
  if (errs.length) L.push('## Repositories that could not be read', '', ...errs.map((e) => `- ${e.repo}: ${e.error}`), '');
  L.push('## Removal recipe (junction-safe, from the 0.5a map)', '', recipe, '', '## Also, after the yes', '', '- Remove each removed worktree\'s folder from the editor workspace file (the `new-ticket-worktree` skill with `--sync-only` rebuilds the folder list). Each folder left in it is an additional working directory whose skill entries are listed again in every first turn.', '- Never use `git worktree remove --force`, `Remove-Item -Recurse -Force` or `(Get-Item).Delete()` on a worktree that still holds the junction.');
  return L.join('\n') + '\n';
}

export const DEFAULT_RECIPE = '1. PowerShell: `cmd /c rmdir <worktree>\\node_modules` (removes the junction only, never its target). In Git Bash write `cmd //c rmdir <windows-path>`, because `/c` is rewritten as a path and the command silently does nothing; give the path unquoted in Windows form.\n2. Check that the junction is gone: `Test-Path <worktree>\\node_modules` must print `False`. If it prints `True`, stop and ask.\n3. `git worktree remove <worktree>` without `--force`; if it refuses, the worktree is dirty: stop and ask, never force.';

async function main() {
  const { loadEnv } = await import('./diet.mjs');
  const a = Object.fromEntries(process.argv.slice(2).map((x, i, all) => x.startsWith('--') ? [x.slice(2), all[i + 1]] : null).filter(Boolean));
  const env = loadEnv(a);
  // Repositories per project: paths come from project.yaml (the first path of each repo entry); bases from bindings.pr_base.
  const baseOf = (p, key) => { const b = p.bindings?.pr_base; return typeof b === 'object' ? b?.[key] : b; };
  const all = [];
  for (const id of ['a', 'b', 'c']) {
    const p = env.projects[id]; const repos = [];
    for (const [key, r] of Object.entries(p.repos || {})) {
      const main = (r.paths || []).find((x) => !x.endsWith('*')); if (!main) continue;
      const bb = baseOf(p, key);
      repos.push({ key, path: main, bases: [...(bb ? [`origin/${bb}`] : []), 'origin/main', 'origin/master', 'origin/staging', 'origin/develop'] });
    }
    const rows = removalList(repos);
    let recipe = DEFAULT_RECIPE;
    const conv = path.join(env.vault, 'projects', id, 'conventions.md');
    try { const t = fs.readFileSync(conv, 'utf8'); const m = t.match(/### Worktree removal recipe[^\n]*\n\n([\s\S]*?)\n\n\[sources/); if (m) recipe = m[1].trim(); } catch { /* default recipe */ }
    const dir = path.join(env.vault, 'projects', id); fs.mkdirSync(dir, { recursive: true });
    const e2eDest = path.join(dir, 'archive', 'e2e');
    fs.writeFileSync(path.join(dir, 'worktree-removal.md'), renderRemoval({ id, rows, date: new Date().toISOString().slice(0, 10), recipe, e2eDest }));
    fs.writeFileSync(path.join(dir, 'worktree-removal.json'), JSON.stringify({ generated: new Date().toISOString(), rows, activeTokens: activeTokens(rows), eligibleNames: rows.filter((r) => r.eligible).map((r) => r.name) }, null, 1));
    console.log(`${id}: ${rows.length} linked worktrees, ${rows.filter((r) => r.eligible).length} eligible`);
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1); });
