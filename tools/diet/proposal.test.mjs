// Offline test for the proposal renderer (slice 0.7): the Core copy masks team-owned names, the Vault copy keeps them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderProposal } from './proposal.mjs';
import { decide, project } from './plan.mjs';

const row = (kind, name, byGroup) => ({ kind, name, count: 1, sessions: 1, last: '2026-10-01', byGroup: Object.fromEntries(Object.entries(byGroup).map(([g, c]) => [g, { count: c, sessions: 1, last: '2026-10-01' }])) });
const parts = { skills: [{ name: 'never', chars: 400 }], agents: [], servers: [{ label: 'secret-team-srv', key: 'secret-team-srv', instrChars: 400 }], deferredByKey: {}, worktreeNames: new Set(), builtIn: new Set() };
const sample = { id: 's', ft: { measured: 1000 }, parts };
const samples = { a: [sample], b: [sample], c: [sample] };
const inv = { personalSkills: ['never'], agents: [], enabledPlugins: {}, installedPlugins: [], userMcp: [] };
const decision = decide({ inv, usage: { rows: [row('mcp', 'secret-team-srv', { a: 1 })] }, samples });
const med = { bySource: { team_skills: { tokens: 1, files: 1 }, workspace_duplicates: { tokens: 0, files: 0 }, project_bootstrap: { tokens: 1 }, project_imports: { tokens: 0 } }, harness: { harness_skills: 1, agent_listing: 1, deferred_tools: 1, mcp_instructions: 1 }, unattributed: 10 };
const mem = { notes: 3, perTicket: 1, archived: 1, keptActive: 0, otherProjectNotes: 1, indexTokens: { before: 10, proposed: 8, proposedIfOtherProjectNotesCut: 5 }, sourcesWithCredential: 0, gitleaksClean: true };
const ctx = {
  date: '2026-11-06', evidence: { files: 3, sessions: { a: 1, b: 1, c: 1 } }, inv, decision,
  projection: Object.fromEntries(['a', 'b', 'c'].map((id) => [id, project(samples, decision, id)])),
  medians: { a: med, b: med, c: med }, memory: { a: mem, b: mem, c: mem },
  worktrees: { a: { total: 2, eligible: 1 }, b: { total: 0, eligible: 0 }, c: { total: 0, eligible: 0 } },
  facts: { a: { mainHasMemory: true, worktreeTranscriptFolders: 0, worktreeFoldersWithMemory: 0 }, b: { mainHasMemory: true, worktreeTranscriptFolders: 0, worktreeFoldersWithMemory: 0 }, c: { mainHasMemory: true, worktreeTranscriptFolders: 0, worktreeFoldersWithMemory: 0 } },
  ignoredLocal: { a: true, b: false, c: true },
};

test('Core copy masks a team-owned server name; the Vault copy keeps it', { timeout: 15000 }, () => {
  const core = renderProposal(ctx); const detail = renderProposal(ctx, { detail: true });
  assert.ok(!core.includes('secret-team-srv') && core.includes('<TEAM server 1>'));
  assert.ok(detail.includes('secret-team-srv'));
  assert.match(core, /NOT applied/);
});

test('the proposal has the gate, one restore command, the before/after table and the 2.7 finding', { timeout: 15000 }, () => {
  const core = renderProposal(ctx);
  for (const h of ['## 2. Disable list', '## 4. First-turn totals', '## 5. Backup and one restore command', '## 6. Memory archive', '## 7. Worktree removal list', '## 8. Finding for slice 2.7', '## 9. Gate']) assert.ok(core.includes(h), h);
  assert.match(core, /backup\.mjs restore --dir/);
  assert.match(core, /\*\*not git-ignored/, 'a project whose local settings file is not ignored is flagged');
  assert.match(core, /\| A \| 1,000 \| /);
});

test('the paths and the backup snippet are the owner\'s shell: PowerShell on Windows, bash with ~ elsewhere', { timeout: 15000 }, () => {
  const win = renderProposal(ctx, { platform: 'win32' });
  assert.ok(win.includes('`%USERPROFILE%\\.claude\\settings.json`') && win.includes('```powershell\n$d = Get-Date -Format yyyy-MM-dd;'));
  assert.match(win, /`node <Core>\\tools\\diet\\backup\.mjs restore --dir \$b`/);
  for (const platform of ['linux', 'darwin']) {
    const nix = renderProposal(ctx, { platform });
    assert.ok(nix.includes('`~/.claude/settings.json`') && nix.includes('`~/.claude.json`') && nix.includes('```bash\nd=$(date +%F); b="$HOME/.claude/backups/0.7-$d"'));
    assert.match(nix, /node <Core>\/tools\/diet\/backup\.mjs backup --dir "\$b" --files "\$HOME\/\.claude\/settings\.json;<A main checkout>\/\.claude\/settings\.local\.json;/);
    assert.match(nix, /then `mv` each agent/);
    assert.ok(!/%USERPROFILE%|\$env:|Move-Item|powershell/.test(nix), platform);
  }
});
