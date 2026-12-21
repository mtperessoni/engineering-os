// Renders the 0.7 proposal (slice 0.7). Pure: data in, markdown out. Two versions from the same data: the Core one names
// project letters only (team-owned names and paths are masked), the Vault one carries the real names. Nothing is applied.
// Node >= 24, no dependencies.
import { HOLD_DAYS } from './plan.mjs';

const row = (cells) => `| ${cells.join(' | ')} |`;
const table = (head, rows) => [row(head), `|${head.map(() => '---').join('|')}|`, ...rows.map(row)].join('\n');
const code = (s) => `\`${s}\``;
const list = (xs) => (xs.length ? xs.map(code).join(', ') : 'none');
const obj = (names, v = 'off') => `{ ${names.map((n) => `"${n}": "${v}"`).join(', ')} }`;
const fmt = (n) => Number(n).toLocaleString('en-US');

/** The owner's shell for the paths and commands the proposal prints: PowerShell and %USERPROFILE% on Windows, bash and ~
 *  elsewhere. `rel` is a path under the home or Core, written with `/`. */
function shellOf(platform) {
  if (platform === 'win32') {
    const win = (rel) => rel.replaceAll('/', '\\');
    return { home: (rel) => `%USERPROFILE%\\${win(rel)}`, sh: (rel) => `$env:USERPROFILE\\${win(rel)}`, core: (rel) => `<Core>\\${win(rel)}`, checkout: (l, rel) => `<${l} main checkout>\\${win(rel)}`,
      lang: 'powershell', dir: '$b', start: '$d = Get-Date -Format yyyy-MM-dd; $b = "$env:USERPROFILE\\.claude\\backups\\0.7-$d"', move: 'Move-Item' };
  }
  return { home: (rel) => `~/${rel}`, sh: (rel) => `$HOME/${rel}`, core: (rel) => `<Core>/${rel}`, checkout: (l, rel) => `<${l} main checkout>/${rel}`,
    lang: 'bash', dir: '"$b"', start: 'd=$(date +%F); b="$HOME/.claude/backups/0.7-$d"', move: 'mv' };
}

/** Mask team-owned names for the Core version. */
function masker(detail, d) {
  const teamMcp = d.mcp.filter((m) => m.cls === 'project').map((m) => m.key);
  return (name) => (detail ? name : (teamMcp.includes(name) ? `<TEAM server ${teamMcp.indexOf(name) + 1}>` : name));
}

export function renderProposal(ctx, { detail = false, platform = process.platform } = {}) {
  const { date, evidence, inv, decision: d, projection, medians, memory, worktrees, facts, backupDir, repos, ignoredLocal } = ctx;
  const mk = masker(detail, d);
  const sh = shellOf(platform);
  // The projects are the keys of the data; both copies label them by letter (A, B, C...), never by id (plan 045).
  const PROJECTS = Object.keys(projection); const L = (id) => String.fromCharCode(65 + PROJECTS.indexOf(id));
  const total = PROJECTS.reduce((n, id) => n + (evidence.sessions[id] || 0), 0);
  const out = [];
  out.push(`# 0.7 listing, MCP and memory-index diet: proposal (NOT applied)${detail ? ' (Vault detail: real names)' : ''}`, '',
    `Nothing below has been applied. Slice 0.7 wrote no file under \`~/.claude\`, changed no settings, moved no agent, removed no worktree and edited no memory index. It built the measuring and the lists; each part needs the owner's explicit yes (gate at the end). ${detail ? 'This copy is Vault-only: it carries real server and path names.' : 'Core copy: project letters only; the real names are in the Vault copy.'}`, '',
    'Basis: roadmap row 0.7; plan F12 (user-level and machine-local settings only, never a tracked team file), F19 (gitleaks over the archives); R2-D2 and R2-D16.', '',
    '## 1. Evidence', '',
    `Usage scan (\`tools/diet/usage.mjs\`, ${date}): ${fmt(evidence.files)} transcript files (sessions and their subagent transcripts) under the harness projects folder. Sessions by project: ${PROJECTS.map((id) => `${L(id)} ${evidence.sessions[id] || 0}`).join(', ')}, other projects ${evidence.sessions.other || 0}, evaluation scratch folders ${evidence.sessions.temp || 0} (not counted as use). So **${total} sessions** of A, B and C are the history. A use is a Skill-tool call, a typed \`/name\`, a harness \`invoked_skills\` record, an Agent call with that type, or an MCP tool call. Output files (Vault, git-ignored): \`local/diet/usage.json\`.`, '',
    'Rule applied: an entry with **no use anywhere** (A, B, C or another project) is disabled at the user level. An entry used somewhere but **never in project X** is disabled only in X\'s machine-local settings. A personal skill or agent whose file changed in the last ' + HOLD_DAYS + ' days is **held** for the owner instead of planned, because the history cannot know a workflow that is still being adopted.', '');

  out.push('## 2. Disable list', '', '### 2a. User level (every project)', '',
    `**\`skillOverrides\` in \`${sh.home('.claude/settings.json')}\`** (value \`off\`: hidden from the model and from \`/name\`; \`"user-invocable-only"\` is the softer alternative that keeps \`/name\`). Today the file has no \`skillOverrides\`.`, '');
  out.push(decision2(d.skills, d.user.skills, 'skill', PROJECTS), '');
  if (d.user.skillsHeld.length) out.push(`Held (changed in the last ${HOLD_DAYS} days, no use yet): ${list(d.user.skillsHeld)}. Your call: add them to the list, or keep.`, '');
  out.push('```json', `"skillOverrides": ${obj(d.user.skills)}`, '```', '',
    `**Personal agents moved to a disabled folder** (\`${sh.home('.claude/agents-disabled/')}\`, not scanned by the harness). Never used: ${list(d.user.agents)}.${d.user.agentsHeld.length ? ` Held: ${list(d.user.agentsHeld)}.` : ''} Agents in use are kept: ${list(d.agents.filter((a) => a.total > 0).map((a) => a.name))}.`, '',
    `**Plugins** disabled at the user level (\`enabledPlugins\`, value \`false\`): ${list(d.user.plugins)}. Already off: ${list(Object.entries(inv.enabledPlugins).filter(([, v]) => v === false).map(([k]) => k))}. Installed at project scope only (not enabled at the user level, so not in this plan): ${list(inv.installedPlugins.filter((id) => !(id in inv.enabledPlugins)))}; check which settings file enables them before any change, and never edit a tracked one.`, '');

  out.push('### 2b. Per project, machine-local only', '',
    `File: \`<main checkout>/.claude/settings.local.json\` of each project. ${PROJECTS.map((id) => `${L(id)}: ${ignoredLocal[id] ? 'git-ignored, no tracked file changes' : '**not git-ignored: add the path to `.git/info/exclude` first**'}`).join('; ')}. A session opened in a worktree does not read it and keeps the full listing: the safe direction. Other keys in each file stay as they are.`, '');
  for (const id of PROJECTS) {
    const x = d.local[id];
    out.push(`**${L(id)}.** skills ${x.skills.length}, plugins ${x.plugins.length}, MCP servers ${x.mcp.length}.`, '', '```json',
      `"skillOverrides": ${obj(x.skills)}${x.plugins.length ? `,\n"enabledPlugins": { ${x.plugins.map((p) => `"${p}": false`).join(', ')} }` : ''}`, '```', '');
    if (x.mcp.length) out.push(`MCP servers to switch off for ${L(id)} (personal or connector, never a team file): ${list(x.mcp.map(mk))}.`, '');
  }

  out.push('### 2c. MCP servers: use and cost', '',
    'How a server is switched off per project without touching a tracked file: in a session opened in that project run `/mcp` and disable it, or set `disabledMcpServers` under that project\'s entry in `' + sh.home('.claude.json') + '` with no Claude session open (the file also holds account tokens: it is never copied, and the restore below does not rewrite it; re-enable in `/mcp`). The name format of a connector entry is confirmed by the first `/mcp` toggle (spike, 2 min). Today every project entry there has an empty `disabledMcpServers`.', '',
    table(['Server', 'Kind', `Uses ${PROJECTS.map(L).join(' / ')}`, 'Last use', `First-turn tokens ${PROJECTS.map(L).join(' / ')} (median)`, 'Plan'],
      d.mcp.map((m) => [code(mk(m.key)), m.cls, PROJECTS.map((id) => m.per[id] || 0).join(' / '), m.last || 'never', PROJECTS.map((id) => (m.perProject[id].loaded ? m.perProject[id].tokens : '-')).join(' / '),
        m.cls === 'project' ? 'team-owned: reported, never edited' : PROJECTS.map((id) => (d.local[id].mcp.includes(m.key) ? `off in ${L(id)}` : null)).filter(Boolean).join(', ') || 'keep'])), '');

  out.push('## 3. Measured and not edited: team-owned and harness entries', '',
    'First-turn median tokens (chars/4, the 0.2 estimator) of what this diet does **not** touch. Team-owned content is the team\'s to change; harness content is Claude Code\'s own. Both stay in every report and are never counted against the 6,000-token OS-controlled budget.', '',
    table(['Project', 'Team skills', 'Worktree-copy skill entries', 'Harness skill names', 'Agent listing (all)', 'Deferred tool names', 'MCP instructions (all)', 'Team bootstrap', 'Unattributed (harness) total'],
      PROJECTS.map((id) => { const m = medians[id]; return [L(id), fmt(m.bySource.team_skills.tokens), `${fmt(m.bySource.workspace_duplicates.tokens)} (${m.bySource.workspace_duplicates.files} entries)`, fmt(m.harness.harness_skills), fmt(m.harness.agent_listing), fmt(m.harness.deferred_tools), fmt(m.harness.mcp_instructions), fmt(m.bySource.project_bootstrap.tokens + m.bySource.project_imports.tokens), fmt(m.unattributed)]; })), '',
    'A personal file kept in a team repository through `.git/info/exclude` counts as OS-installed (the baseline marks OS files by `eos-source-sha256`); none was found in A, B or C. The OS-installed listing is **0 tokens** in all three projects against its 2,500 budget: the installed `bug-resolution` skill is invoked by name only.', '');

  out.push('## 4. First-turn totals, before and projected after', '',
    `Before: the median of the last ${projection.a.sessions}/${projection.b.sessions}/${projection.c.sessions} first turns per project (A/B/C), re-measured now with the 0.2 readers (\`tools/baseline\`). After: the same sessions minus the chars/4 of every listing entry this proposal disables. It is a **projection**: the harness shortens skill descriptions to fit a fraction of the context window, so removing entries may let the others grow back a little; the real figure is re-measured with \`node tools/baseline/baseline.mjs\` after the apply.`, '',
    table(['Project', 'Before (tokens)', 'After (projected)', 'Difference', 'Personal skills', 'Agents', 'Plugins', 'MCP (instructions + tool names)', 'Worktree-copy entries'],
      PROJECTS.map((id) => { const p = projection[id]; return [L(id), fmt(p.before), fmt(p.after), fmt(p.difference), fmt(p.removed.skills), fmt(p.removed.agents), fmt(p.removed.plugins), fmt(p.removed.mcp), fmt(p.removed.workspace)]; })), '',
    `The worktree-copy column counts only the worktrees on the removal list (section 7), once they leave the editor workspace. The listing budget is met before and after (0 of 2,500 tokens OS-installed); the diet's effect is the Difference column.`, '');

  out.push('## 5. Backup and one restore command', '',
    'Back up first. Settings only; the backup folder stays outside every repository and holds no secret (`.claude.json` is not copied).', '', `\`\`\`${sh.lang}`,
    sh.start,
    `node ${sh.core('tools/diet/backup.mjs')} backup --dir ${sh.dir} --files "${sh.sh('.claude/settings.json')};${PROJECTS.map((id) => sh.checkout(L(id), '.claude/settings.local.json')).join(';')}" --moves "${d.user.agents.map((n) => `${sh.sh(`.claude/agents/${n}.md`)}>${sh.sh(`.claude/agents-disabled/${n}.md`)}`).join(';')}"`, '```', '',
    `Apply the entries of 2a and 2b, then \`${sh.move}\` each agent of 2a to \`agents-disabled\`. **Restore** (one command): \`node ${sh.core('tools/diet/backup.mjs')} restore --dir ${sh.dir}\`. It copies each settings file back byte for byte (CRLF kept), deletes a settings file that did not exist before, and moves each agent back. A skill disabled through \`skillOverrides\` comes back with it; the test \`tools/diet/backup.test.mjs\` proves it. MCP switches made in \`/mcp\` are undone there. Git tags only at retirement (6.2a).`, '');

  out.push('## 6. Memory archive and index trims (copies only; the real folders and indexes are untouched)', '',
    'Script: `tools/diet/memory-archive.mjs`. It copies the per-ticket notes (a `project_` note whose name holds a 3 to 5 digit number that is not a year) that are not active (changed in the last 14 days, or named after a ticket that still has an unmerged or dirty worktree) to Vault `projects/<id>/archive/memory/`, redacts any plaintext credential in the copies, runs gitleaks over the archive and writes the proposed index as `MEMORY.proposed.md`.', '',
    table(['Project', 'Notes', 'Per-ticket', 'Archived (copied)', 'Kept: active', 'Other project notes kept', 'Index tokens: today', 'Proposed', 'If other project notes are cut too', 'Sources with a credential', 'gitleaks'],
      PROJECTS.map((id) => { const s = memory[id]; return [L(id), s.notes, s.perTicket, s.archived, s.keptActive, s.otherProjectNotes, fmt(s.indexTokens.before), fmt(s.indexTokens.proposed), fmt(s.indexTokens.proposedIfOtherProjectNotesCut), s.sourcesWithCredential, s.gitleaksClean ? 'clean' : '**NOT CLEAN**']; })), '',
    'The memory index budget is 800 tokens (a Phase 2 exit item, so the measure is reported here, not gated). The trim to per-ticket notes alone does not reach it; the last column shows what cutting the non-ticket `project_` notes would add, for your decision. To apply the trim after your yes: copy the real `MEMORY.md` to the backup folder, then copy `MEMORY.proposed.md` over it. C\'s archive is Vault-only and keeps its `restricted` handling (no row of it enters a pushed path).', '',
    'Credential sources: the list of source notes that hold a plaintext credential is in Vault `projects/<id>/archive/memory/CREDENTIALS-SOURCES.md` (paths and counts, never a value). The sources were not edited; rotate or remove the credential in them yourself.', '');

  out.push('## 7. Worktree removal list (Vault `projects/<id>/worktree-removal.md`; nothing removed)', '',
    table(['Project', 'Linked worktrees', 'Eligible (merged and clean)', 'Kept'],
      PROJECTS.map((id) => [L(id), worktrees[id].total, worktrees[id].eligible, worktrees[id].total - worktrees[id].eligible])), '',
    'Eligible means the worktree HEAD is an ancestor of the project\'s base branch and `git status` is empty. A squash merge leaves no ancestry, so such a worktree stays on the kept list with a hint when its remote branch is gone: you can confirm and move it. Git-ignored e2e specs of eligible worktrees are listed in the file for archiving to Vault `projects/<id>/archive/e2e/` (gitleaks first, F19). Removal follows the 0.5a junction-safe recipe, one worktree at a time, only on your yes.', '');

  out.push('## 8. Finding for slice 2.7: do two worktrees of one project share one memory folder?', '',
    `Installed harness: Claude Code 2.1.318 (an editor extension). **Answer: not proven by the corpus, and the two sources disagree in wording; treat as UNKNOWN and settle it with the 5-minute test below before 2.7 is designed.**`, '',
    table(['Project', 'Main-checkout folder has memory', 'Worktree transcript folders', 'Of those, with their own memory folder'],
      PROJECTS.map((id) => [L(id), facts[id].mainHasMemory ? 'yes' : 'no', facts[id].worktreeTranscriptFolders, facts[id].worktreeFoldersWithMemory])), '',
    '- No worktree of A, B or C that has its own transcript folder has a memory folder of its own, while each main checkout has one. That fits "worktrees share the main checkout\'s memory", but a worktree session that never saved a note would look the same.',
    '- No note in A, B or C has an `originSessionId` from a session that ran in a worktree folder: the corpus holds no memory write from a worktree, so it cannot decide.',
    '- The installed binary resolves the auto-memory path through a canonical working-copy root (it warms `getAutoMemPathState().warmCanonicalWcRoot()`), which points to sharing; its settings schema describes the default as `~/.claude/projects/<sanitized-cwd>/memory/`, which points to one folder per working directory.',
    '', '**5-minute test for 2.7** (no code): in a scratch worktree of A (or B), start a session and run `/memory`; compare the folder it shows with the main checkout\'s. Same folder: shared. Different folder: per worktree, so 2.7 must either point worktrees at one folder with `autoMemoryDirectory` in machine-local settings or accept one index per worktree.', '');

  out.push('## 9. Gate', '', 'One reply can answer all of these: "disable list: yes (changes: ...), memory trims: yes, worktree list: yes (changes: ...)". Each part is independent.', '',
    '1. **Disable list** (2a, 2b, 2c, backup first). The held entries are yours to add or keep.', '2. **Memory-index trims** (section 6), and whether to cut the non-ticket project notes as well.', '3. **Worktree removal list** (section 7), per project, with the squash-merge hints you confirm.', '',
    'After a yes: apply, re-measure with the 0.2 script, report Before and After per project, and run the `/mcp` and `skillOverrides` checks. Slice 0.7 is then closed.', '');
  return out.join('\n');
}

function decision2(all, off, kind, ids) {
  const rows = all.map((s) => [code(s.name), s.total, ids.map((id) => s.per[id] || 0).join(' / '), s.last || 'never', s.ageDays === null ? '-' : s.ageDays, off.includes(s.name) ? 'off' : s.total === 0 ? 'held' : 'keep (used)']);
  return table([kind === 'skill' ? 'Personal skill' : 'Entry', 'Uses', ids.map((_, i) => String.fromCharCode(65 + i)).join(' / '), 'Last use', 'File changed (days ago)', 'Plan'], rows);
}
