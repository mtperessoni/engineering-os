#!/usr/bin/env node
// eos init: install engineering-os in a team repository (plan 070 slice 7, D6, D10, D11, D13, D15). Node, no dependencies.
// Run in the target repository (or with --cwd):
//   node init.mjs --vault in-repo|external [--id <id>] [--prefixes ACM,WEB] [--sensitivity internal] [--remote local-only]
//                 [--terms a,b] [--owners @user,@org/team] [--plugin-repo <org>/<repo>] [--channel stable|beta] [--dry-run]
// in-repo:  `.eos/` from tools/init/template/in-repo (README, project.yaml, INDEX, knowledge/, method/, evals/), then the
//           artifacts sync `init`, so the `eos-artifacts` branch exists; an AGENTS.md (and CLAUDE.md) pointer to `.eos/README.md`.
// external: only the pointer `.eos/project.yaml` (`mode: external`); the Vault keeps the records and the safety fields.
// Both:     `.claude/settings.json` merged (marketplace and plugin at the channel, deny rules, sandbox) and CODEOWNERS lines for
//           `.eos/` and `.claude/`. Nothing existing is overwritten or dropped; a second run changes nothing.
// --skills repo (plan 091): the skills, agent types, runtime tools and team rules are installed in the repository itself
//           (`.claude/skills`, `.claude/agents`, `.eos/core`) and `.eos/install.json` records them; `node .eos/core/tools/install/install.mjs update`
//           brings them to the latest version. `--from` is the source (default: this Core checkout); `--skills plugin` (default) keeps the plugin.
// A `restricted` project is refused for in-repo (D13) unless --confirm-restricted-in-repo says the client confirmed. Exit 0 done, 1 refused, 2 usage.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse } from '../lib/yaml-subset.mjs';
import { gitCommonDir } from '../lib/locate.mjs';
import { init as initArtifacts, SyncStop, BRANCH } from '../artifacts/sync.mjs';
import { loadPack, applyPack, sourceLabel, InstallStop } from '../install/install.mjs';

export class InitStop extends Error {
  constructor(message, code = 1) { super(message); this.name = 'InitStop'; this.code = code; }
}

const TEMPLATE = path.join(import.meta.dirname, 'template');
const CORE_ROOT = path.resolve(import.meta.dirname, '..', '..');
const SENSITIVITY = ['public', 'internal', 'confidential', 'restricted'];
const MARKETPLACE = 'engineering-os';
const PLUGIN = `eos@${MARKETPLACE}`;
const POINTER = 'See [.eos/README.md](.eos/README.md) for how engineering-os works in this repository: run records, project facts, and what needs a reviewed pull request.';
const CO_HEADER = '# engineering-os (eos init): the project safety fields and the agent settings change only with these owners\' review';
const PLACEHOLDER = (dir) => `# /${dir}/ @OWNER`;
const GUARDED = ['.eos', '.claude'];

// --- settings ------------------------------------------------------------------------------------------------------------
/** The settings init wants: the deny rules and the sandbox always, the marketplace and plugin only with a plugin repository. */
/** The marketplace source of `--plugin-repo`: `<org>/<repo>` on GitHub, a git URL, or a local folder (a pilot before the
 *  plugin repository is published). */
export function pluginSource(value, channel = 'stable') {
  const ref = channel === 'beta' ? 'main' : 'stable';
  if (/^(https?:\/\/|ssh:\/\/|git@)/.test(value)) return { source: 'git', url: value, ref };
  if (/^[\w.-]+\/[\w.-]+$/.test(value) && !fs.existsSync(value)) return { source: 'github', repo: value, ref };
  if (fs.existsSync(value) && fs.statSync(value).isDirectory()) return { source: 'directory', path: path.resolve(value).split(path.sep).join('/') };
  return null;
}

export function settingsFor({ pluginRepo, channel = 'stable', mcpAsk = [] } = {}) {
  const s = {
    permissions: {
      // The rows D1 to D9 of docs/architecture/security-rule-of-two.md §3. A prefix pattern is bypassable by a wrapper, so
      // the hooks stay the first layer; D2 (a shell reading a secret) is best effort, the sandbox is its real cover.
      deny: [
        // D1 secrets
        'Read(./.env)', 'Read(./.env.*)', 'Read(**/.env)', 'Read(**/.env.*)', 'Read(./secrets/**)', 'Read(**/secrets/**)', 'Read(**/*.pem)', 'Read(**/*.key)',
        'Read(~/.ssh/**)', 'Read(~/.aws/**)', 'Read(~/.netrc)', 'Read(~/.claude/.credentials.json)',
        // D2 secrets through the shell
        'Bash(cat *.env*)', 'Bash(type *.env*)', 'PowerShell(Get-Content *.env*)', 'PowerShell(gc *.env*)',
        // D3 force push
        'Bash(git push --force)', 'Bash(git push --force *)', 'Bash(git push -f)', 'Bash(git push -f *)', 'Bash(git push * --force*)', 'Bash(git push * -f *)', 'Bash(git push --mirror*)',
        // D4 skipping the hooks
        'Bash(git commit *--no-verify*)', 'Bash(git push *--no-verify*)', 'Bash(git config *core.hooksPath*)',
        'PowerShell(git commit *--no-verify*)', 'PowerShell(git push *--no-verify*)', 'PowerShell(git config *core.hooksPath*)',
        // D5 pipe to a shell and remote code
        'Bash(curl *| sh*)', 'Bash(curl *| bash*)', 'Bash(wget *| sh*)', 'Bash(wget *| bash*)',
        'Bash(* | sh*)', 'Bash(* | bash*)', 'Bash(* | pwsh*)', 'Bash(* | powershell*)', 'Bash(bash -c *)', 'Bash(sh -c *)', 'Bash(powershell -Command *)',
        'PowerShell(iex *)', 'PowerShell(Invoke-Expression *)',
        // D6 merge and approval
        'Bash(gh pr merge*)', 'Bash(gh pr review *--approve*)', 'Bash(gh pr review *--request-changes*)', 'Bash(gh api *merge*)',
        // D9 the safety nets themselves
        // An Edit(path) rule covers every built-in tool that writes a file; Claude Code matches no Write(path) rule (plan 093).
        'Edit(./.claude/settings.json)', 'Edit(./.claude/settings.local.json)',
        'Edit(./.github/CODEOWNERS)', 'Edit(./CODEOWNERS)', 'Edit(./.gitleaks.toml)',
      ],
      ask: [
        // D5 downloads ask, because some playbooks need curl with a literal host
        'Bash(curl *)', 'Bash(wget *)', 'PowerShell(Invoke-WebRequest *)',
        // D7 outward posts
        // Gap: connector writes (D7's mcp rows) are not listed, because a permission rule names one server and the team's
        // servers are not known here; each playbook's sheet gate covers them. Add `mcp__<server>__<tool>` rows per repository.
        'Bash(git push*)', 'Bash(gh pr create*)', 'Bash(gh pr comment*)', 'Bash(gh pr edit*)', 'Bash(gh issue *)', 'Bash(gh api *-X *)',
        // D8 publication
        'Bash(npm publish*)', 'Bash(git push * --tags*)', 'Bash(git tag *)', 'Bash(gh release *)',
      ],
    },
    sandbox: { enabled: true, allowUnsandboxedCommands: false },
  };
  // A connector's writes ask only when it is named: a rule names one server, and the team's servers differ per repository.
  for (const m of mcpAsk) s.permissions.ask.push(`mcp__${m}`);
  if (pluginRepo) {
    s.extraKnownMarketplaces = { [MARKETPLACE]: { source: pluginSource(pluginRepo, channel) } };
    s.enabledPlugins = { [PLUGIN]: true };
  }
  return s;
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** Deny rules an earlier install wrote that match nothing (Claude Code matches no `Write(path)` rule; the `Edit(path)` rule
 *  beside each holds the path). A merge drops exactly these strings, so an install brought up to date loses them; a team's
 *  own rule is never in this list (plan 093). */
export const RETIRED_RULES = ['Write(./.claude/settings.json)', 'Write(./.claude/settings.local.json)', 'Write(./.github/CODEOWNERS)',
  'Write(./CODEOWNERS)', 'Write(./.gitleaks.toml)'];

/** `desired` added into `existing`: a missing key is copied, objects merge, arrays take the union (the user's entries first),
 *  and any scalar the user already set stays. Never drops a key; drops only the RETIRED_RULES strings from `permissions.deny`. */
export function mergeSettings(existing, desired) {
  const out = mergeDeep(existing, desired);
  if (Array.isArray(out.permissions?.deny)) out.permissions.deny = out.permissions.deny.filter((x) => !RETIRED_RULES.includes(x));
  return out;
}

function mergeDeep(existing, desired) {
  const out = structuredClone(existing);
  for (const [k, v] of Object.entries(desired)) {
    if (!(k in out)) out[k] = structuredClone(v);
    else if (Array.isArray(out[k]) && Array.isArray(v)) out[k] = [...out[k], ...v.filter((x) => !out[k].includes(x))];
    else if (isObj(out[k]) && isObj(v)) out[k] = mergeDeep(out[k], v);
  }
  return out;
}

// --- small helpers -------------------------------------------------------------------------------------------------------
const gitOut = (cwd, ...args) => {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim(); } catch { return ''; }
};
const eolOf = (text) => (text.includes('\r\n') ? '\r\n' : '\n');
/** `lines` appended to `text` (or a new file when null), keeping the file's line endings and exactly one newline at the end. */
function appendLines(text, lines) {
  if (text === null) return `${lines.join('\n')}\n`;
  const eol = eolOf(text);
  return `${text}${text === '' || text.endsWith('\n') ? '' : eol}${lines.join(eol)}${eol}`;
}
const readIf = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

function templateFiles(dir, rel = '') {
  const out = [];
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...templateFiles(dir, r)); else out.push(r);
  }
  return out;
}
const fill = (text, vars) => text.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`template variable {{${k}}} has no value`); return vars[k]; });
const flowList = (items) => `[${items.map((x) => JSON.stringify(x)).join(', ')}]`;

// --- arguments -----------------------------------------------------------------------------------------------------------
function check(o) {
  const stop = (m, code = 2) => { throw new InitStop(m, code); };
  if (o.vault !== 'in-repo' && o.vault !== 'external') stop('--vault must be in-repo or external');
  if (o.sensitivity !== undefined && !SENSITIVITY.includes(o.sensitivity)) stop(`--sensitivity must be one of ${SENSITIVITY.join(', ')}`);
  if (o.remote !== undefined && !['allowed', 'local-only'].includes(o.remote)) stop('--remote must be allowed or local-only');
  if (o.id !== undefined && !/^[a-z0-9][a-z0-9-]{0,39}$/.test(o.id)) stop('--id must be lower-case letters, digits and dashes (at most 40)');
  if (o.channel !== undefined && !['stable', 'beta'].includes(o.channel)) stop('--channel must be stable or beta');
  if (o.skills !== undefined && !['repo', 'plugin'].includes(o.skills)) stop('--skills must be repo or plugin');
  if (o.skills === 'repo' && o.pluginRepo !== undefined) stop('--plugin-repo belongs to --skills plugin: with --skills repo the skills are installed in the repository');
  if (o.from !== undefined && o.skills !== 'repo') stop('--from is the source of --skills repo');
  if (o.pluginRepo !== undefined && !pluginSource(o.pluginRepo)) stop('--plugin-repo must be <org>/<repo>, a git URL or an existing folder');
  for (const m of o.mcpAsk ?? []) if (!/^[\w-]+$/.test(m)) stop(`--mcp-ask: "${m}" is not an MCP server name`);
  for (const h of o.owners ?? []) if (!/^@[\w.-]+(\/[\w.-]+)?$/.test(h) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(h)) stop(`--owners: "${h}" is not a handle (@user, @org/team or an e-mail)`);
  for (const p of o.prefixes ?? []) if (!/^[A-Za-z][A-Za-z0-9]*$/.test(p)) stop(`--prefixes: "${p}" is not a tracker key prefix`);
  for (const t of o.terms ?? []) if (!t || /[\x00-\x1f]/.test(t)) stop('--terms: a term is empty or holds a control character');
}

// --- the plan ------------------------------------------------------------------------------------------------------------
/** Add `file` to the plan: `create` when absent, `update` when `next` differs, else `unchanged`. */
function plan(actions, root, rel, next) {
  const cur = readIf(path.join(root, rel));
  actions.push({ rel, content: next, status: cur === null ? 'create' : cur === next ? 'unchanged' : 'update' });
}

function planCodeowners(root, owners, warnings) {
  const cands = ['.github/CODEOWNERS', 'CODEOWNERS', 'docs/CODEOWNERS'];
  const rel = cands.find((c) => fs.existsSync(path.join(root, c))) ?? cands[0];
  const cur = readIf(path.join(root, rel));
  let lines = cur === null ? [] : cur.split(/\r?\n/);
  if (lines.at(-1) === '') lines.pop();
  const active = (dir) => lines.some((l) => { const t = l.trim(); return t && !t.startsWith('#') && t.split(/\s+/)[0].replace(/^\//, '').replace(/\/(\*\*)?$/, '') === dir; });
  const missing = GUARDED.filter((d) => !active(d));
  let text = cur;
  if (owners.length) {
    if (missing.length) {
      const drop = new Set(missing.map(PLACEHOLDER));
      lines = lines.filter((l) => !drop.has(l.trim()) && !(l.startsWith(CO_HEADER) && l.includes('Set the handles')));
      const eol = cur === null ? '\n' : eolOf(cur);
      text = lines.length ? `${lines.join(eol)}${eol}` : null;
      const add = [...(lines.includes(CO_HEADER) ? [] : [CO_HEADER]), ...missing.map((d) => `/${d}/ ${owners.join(' ')}`)];
      text = appendLines(text, add);
    }
  } else {
    const toAdd = missing.filter((d) => !lines.some((l) => l.trim() === PLACEHOLDER(d)));
    if (toAdd.length) text = appendLines(cur, [...(lines.includes(CO_HEADER) ? [] : [`${CO_HEADER}. Set the handles and remove the leading "# " of the lines below.`]), ...toAdd.map(PLACEHOLDER)]);
    if (missing.length) warnings.push('no --owners: CODEOWNERS holds commented placeholders for .eos/ and .claude/; set the owner handles (or re-run with --owners) before the first pull request');
  }
  return { rel, text };
}

/** Plan and (unless `dryRun`) apply `eos init`. Returns { mode, root, actions: [{ rel, status }], branch, changed, warnings }.
 *  Throws InitStop before any write when an argument is wrong, the project is restricted, or an existing file cannot be merged. */
export function runInit(o) {
  check(o);
  const cwd = path.resolve(o.cwd ?? process.cwd());
  const top = gitOut(cwd, 'rev-parse', '--show-toplevel');
  if (!top) throw new InitStop(`${cwd} is not inside a git repository`);
  const root = path.resolve(top);
  const common = gitCommonDir(root);
  const mainDir = common && path.basename(common) === '.git' ? path.dirname(common) : root;
  const id = o.id ?? (path.basename(mainDir).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'project');
  const inRepo = o.vault === 'in-repo';
  const warnings = [];
  const actions = [];

  // D13: a restricted project keeps its records out of the repository.
  // `--confirm-restricted-in-repo` is that confirmation, given by the owner for this run; the project file then keeps `sensitivity: restricted`.
  if (inRepo && o.sensitivity === 'restricted' && !o.confirmRestricted) throw new InitStop('sensitivity: restricted stays external until the client confirms that run records may live in its repositories (plan 070 D13); run with --vault external, or pass --confirm-restricted-in-repo once the client has confirmed', 1);
  const projectFile = path.join(root, '.eos', 'project.yaml');
  const existing = readIf(projectFile);
  if (existing !== null) {
    let p;
    try { p = parse(existing); } catch (e) { throw new InitStop(`.eos/project.yaml cannot be read (${e.message}); fix it first`, 1); }
    if (inRepo && String(p.sensitivity).toLowerCase() === 'restricted' && !o.confirmRestricted) throw new InitStop('.eos/project.yaml says sensitivity: restricted: a restricted project stays external until the client confirms (plan 070 D13); pass --confirm-restricted-in-repo once the client has confirmed', 1);
    if (p.mode !== o.vault) throw new InitStop(`.eos/project.yaml says mode: ${p.mode ?? '(none)'}; init does not change the mode (a pull request does), and it was asked for ${o.vault}`, 1);
  }

  // .eos/ files: only the ones that are missing; an existing file is never rewritten (the safety fields are C0).
  const vars = {
    id, sensitivity: o.sensitivity ?? 'internal', remote: o.remote ?? 'local-only',
    terms: flowList(o.terms ?? []), prefixes: flowList((o.prefixes ?? []).map((p) => p.toUpperCase())),
  };
  const tdir = path.join(TEMPLATE, inRepo ? 'in-repo' : 'external');
  for (const rel of templateFiles(tdir)) {
    const target = `.eos/${rel}`;
    if (fs.existsSync(path.join(root, target))) actions.push({ rel: target, content: null, status: 'unchanged' });
    else actions.push({ rel: target, content: fill(fs.readFileSync(path.join(tdir, rel), 'utf8'), vars), status: 'create' });
  }

  // .claude/settings.json
  const sFile = path.join(root, '.claude', 'settings.json');
  const sText = readIf(sFile);
  let cur = {};
  if (sText !== null) {
    try { cur = JSON.parse(sText); } catch (e) { throw new InitStop(`.claude/settings.json is not valid JSON (${e.message}); init will not touch it`, 1); }
    if (!isObj(cur)) throw new InitStop('.claude/settings.json is not a JSON object; init will not touch it', 1);
  }
  if (!o.pluginRepo && o.skills !== 'repo') warnings.push('no --plugin-repo: the marketplace and the plugin are not in .claude/settings.json; re-run with --plugin-repo <org>/<repo> once the plugin repository is published (a local folder or git URL works for a pilot)');
  // Probable: Claude Code's sandbox runs on macOS, Linux and WSL2, not on native Windows; there the deny rules and hooks are the cover.
  if ((o.platform ?? process.platform) === 'win32') warnings.push('the sandbox does not run on native Windows (it does under WSL2): on this machine the deny rules and the hooks are the only cover');
  const merged = mergeSettings(cur, settingsFor({ pluginRepo: o.pluginRepo, channel: o.channel, mcpAsk: o.mcpAsk }));
  if (sText === null) actions.push({ rel: '.claude/settings.json', content: `${JSON.stringify(merged, null, 2)}\n`, status: 'create' });
  else if (JSON.stringify(merged) === JSON.stringify(cur)) actions.push({ rel: '.claude/settings.json', content: null, status: 'unchanged' });
  else actions.push({ rel: '.claude/settings.json', content: `${JSON.stringify(merged, null, 2)}\n`, status: 'update' });

  // AGENTS.md / CLAUDE.md: one pointer line, appended to each file that exists (a new AGENTS.md when neither does); in-repo only.
  if (inRepo) {
    const files = ['AGENTS.md', 'CLAUDE.md'].filter((f) => fs.existsSync(path.join(root, f)));
    for (const f of files.length ? files : ['AGENTS.md']) {
      const t = readIf(path.join(root, f));
      if (t !== null && t.includes('.eos/README.md')) actions.push({ rel: f, content: null, status: 'unchanged' });
      else plan(actions, root, f, appendLines(t, t === null ? ['# Agent instructions', '', POINTER] : [POINTER]));
    }
  }

  // CODEOWNERS
  const co = planCodeowners(root, o.owners ?? [], warnings);
  plan(actions, root, co.rel, co.text ?? '');

  // The artifacts branch first (a failure leaves the tree untouched), then the files.
  let branch = 'none';
  if (inRepo) {
    const there = !!common && fs.existsSync(path.join(common, BRANCH, '.git'));
    branch = o.dryRun ? (there ? 'present' : 'would-create') : 'present';
    if (!o.dryRun) {
      try { branch = initArtifacts({ cwd: root }).created ? 'created' : 'present'; } catch (e) { if (e instanceof SyncStop) throw new InitStop(`artifacts branch: ${e.message}`, 1); throw e; }
    }
  }
  if (!o.dryRun) {
    for (const a of actions) {
      if (a.status === 'unchanged' || a.content === null) continue;
      const abs = path.join(root, ...a.rel.split('/'));
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, a.content);
    }
  }
  // --skills repo: the install of plan 091, after the files above (it merges into the settings init just wrote).
  let install = null;
  if (o.skills === 'repo') {
    const from = o.from ?? (fs.existsSync(path.join(CORE_ROOT, 'tools', 'install', 'pack.mjs')) ? CORE_ROOT : null);
    if (!from) throw new InitStop('--skills repo needs --from <Core checkout | git URL | pack folder>', 2);
    try {
      const channel = o.channel ?? 'stable';
      install = applyPack({ pack: loadPack({ from, channel }), root, dryRun: !!o.dryRun, channel, source: sourceLabel(from) });
    } catch (e) { if (e instanceof InstallStop) throw new InitStop(`skills install: ${e.message}`, e.code); throw e; }
    if (install.conflicts.length || install.blocked.length) warnings.push(`skills install: ${install.conflicts.length} file(s) kept and ${install.blocked.length} skill(s) blocked; run node .eos/core/tools/install/install.mjs update --dry-run to see them`);
    if (cur?.enabledPlugins?.[PLUGIN]) warnings.push(`.claude/settings.json already enables the plugin ${PLUGIN}: with the skills in the repository they would load twice; remove that entry (init never removes a key) in the pull request`);
    if (!install.from) warnings.push('the skills and tools add about 2 MB (about 290 files) under .claude/ and .eos/core/; review them in the pull request, and update later with: node .eos/core/tools/install/install.mjs update');
  }
  const changed = actions.filter((a) => a.status !== 'unchanged').length + (branch === 'created' || branch === 'would-create' ? 1 : 0) + (install?.changed ?? 0);
  return { mode: o.vault, skills: o.skills ?? 'plugin', root, actions: actions.map(({ rel, status }) => ({ rel, status })), branch, install, changed, warnings };
}

// --- command line --------------------------------------------------------------------------------------------------------
const VALUE = { '--vault': 'vault', '--id': 'id', '--sensitivity': 'sensitivity', '--remote': 'remote', '--plugin-repo': 'pluginRepo', '--channel': 'channel', '--cwd': 'cwd', '--skills': 'skills', '--from': 'from' };
const LIST = { '--prefixes': 'prefixes', '--terms': 'terms', '--owners': 'owners', '--mcp-ask': 'mcpAsk' };
const USAGE = 'usage: node init.mjs --vault in-repo|external [--id <id>] [--prefixes A,B] [--sensitivity internal] [--remote local-only] [--terms a,b] [--owners @a,@org/team] [--skills repo|plugin] [--from <Core checkout|git URL|pack folder>] [--plugin-repo <org>/<repo>|<git url>|<folder>] [--channel stable|beta] [--mcp-ask server,...] [--confirm-restricted-in-repo] [--dry-run] [--cwd <dir>]';

function main(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') o.dryRun = true;
    else if (a === '--confirm-restricted-in-repo') o.confirmRestricted = true;
    else if (a in VALUE && argv[i + 1] !== undefined) o[VALUE[a]] = argv[++i];
    else if (a in LIST && argv[i + 1] !== undefined) o[LIST[a]] = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else { console.error(`init: unknown or incomplete argument ${a}\n${USAGE}`); return 2; }
  }
  try {
    const r = runInit(o);
    console.log(`init (${r.mode}) in ${r.root}${o.dryRun ? ': dry run, nothing written' : ''}`);
    for (const a of r.actions) console.log(`  ${a.status.padEnd(9)} ${a.rel}`);
    if (r.branch !== 'none') console.log(`  ${r.branch.padEnd(9)} branch ${BRANCH}`);
    if (r.install) { const n = {}; for (const a of r.install.actions) n[a.status] = (n[a.status] ?? 0) + 1; console.log(`  skills    ${r.install.from ? `${r.install.from} -> ` : ''}${r.install.to} in .claude/ and .eos/core/: ${Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', ')}`); }
    console.log(r.changed ? `${r.changed} ${o.dryRun ? 'to change' : 'changed'}` : 'nothing to change');
    for (const w of r.warnings) console.log(`warning: ${w}`);
    return 0;
  } catch (e) {
    if (!(e instanceof InitStop)) throw e;
    console.error(`init: ${e.message}${e.code === 2 ? `\n${USAGE}` : ''}`);
    return e.code;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
