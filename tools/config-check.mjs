#!/usr/bin/env node
// config-check (plan 045): checks that each project's configuration keeps its company apart, read-only. It reads the
// three files of a project's setup together (docs/guides/configure-projects.md):
//   Vault projects/<name>/project.yaml       what the project is: repositories, account context, tools, credential names
//   ~/.claude/account-map.json               who the owner is in each account context (R-ACCT-01, never tracked)
//   ~/.config/engineering-os/secrets.env     the credential values (only their names are read here)
// Usage: node tools/config-check.mjs [--vault <dir>] [--map <file>] [--secrets <file>] [--claude-config <file>] [--project <id>]
// --project reports one project, still compared with every other one.
// Exit 0 clean (warnings allowed) · 1 a failure · 2 cannot read. Never prints an address or a credential value.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse } from './lib/yaml-subset.mjs';
import { normRemote, locateVault } from './lib/locate.mjs';
import { SECRETS_FILE, withSecrets } from './lib/secrets.mjs';

const CORE = path.resolve(import.meta.dirname, '..');
const lower = (s) => String(s ?? '').toLowerCase();
const slashes = (p) => lower(p).split('\\').join('/');
const dirOf = (p) => (slashes(p).endsWith('/') ? slashes(p) : `${slashes(p)}/`);
const loose = (s) => lower(s).replace(/[^a-z0-9]/g, '');
// No account: fixtures and fictional repositories, whose remotes can never be pushed to.
const NONE = 'none';
const FICTIONAL = /(^|\.)(invalid|example|test|localhost)(\/|$)/;

/** Every credential variable a project names: the value of each `*_env` key, at any depth of its bindings. */
export function credentialNames(node) {
  const out = [];
  const walk = (v) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!v || typeof v !== 'object') return;
    for (const [k, x] of Object.entries(v)) {
      if (/_env$/.test(k) && typeof x === 'string' && x.trim()) out.push(x.trim());
      else walk(x);
    }
  };
  walk(node);
  return [...new Set(out)];
}

/** The registry, as the checks read it. A folder whose name starts with `_` and has no project.yaml is a bucket. */
export function readProjects(vault) {
  const root = path.join(vault, 'projects');
  const out = [];
  for (const dir of fs.readdirSync(root).sort()) {
    const file = path.join(root, dir, 'project.yaml');
    if (!fs.existsSync(file)) continue;
    const p = parse(fs.readFileSync(file, 'utf8'));
    const id = String(p.id ?? dir);
    out.push({
      id, name: p.name ? String(p.name) : null, account: p.account ?? undefined, egress: Array.isArray(p.egress) ? p.egress.map(String) : [],
      repos: Object.entries(p.repos ?? {}).map(([key, r]) => ({ key, remote: r?.remote ? normRemote(r.remote) : '', paths: Array.isArray(r?.paths) ? r.paths.map(String) : [] })),
      creds: credentialNames(p.bindings ?? {}),
    });
  }
  return out;
}

const finding = (level, project, code, text) => ({ level, project, code, text });

/** Which context owns a remote, judged as the guard judges it (account-guard.mjs contextOfUrls): the first context
 *  whose remote prefix, as written in the map, occurs in the remote. */
function contextOfRemote(remote, map) {
  for (const [name, c] of Object.entries(map?.contexts ?? {})) if ((c.remotes ?? []).some((r) => lower(remote).includes(lower(r)))) return name;
  return null;
}
// The guard reads a remote URL with ':' turned into '/', so a map prefix with a scheme, a user or a ':' never matches.
const BAD_PREFIX = /[:@]/;
/** Which context owns a folder, by the map's folder prefixes; a glob is judged by the part before its first `*`. */
function contextOfPath(p, map) {
  const head = dirOf(String(p).split('*')[0]);
  for (const [name, c] of Object.entries(map?.contexts ?? {})) if ((c.paths ?? []).some((x) => head.startsWith(dirOf(x)))) return name;
  return null;
}

/**
 * The findings for a set of projects. Pure but for `gitEmailOf(path)`, which returns the git identity of a checkout
 * on disk or null. `envNames`: the credential variables that are set (the environment and the secrets file).
 * @returns {{level: 'fail'|'warn', project: string, code: string, text: string}[]}
 */
export function checkConfig({ projects, map, envNames = new Set(), gitEmailOf = () => null, servers = [], shared = map?.sharedMcpServers ?? [], only = null }) {
  // `only` narrows what is reported, never what is compared: a shared credential needs every project to be seen.
  const out = [];
  const report = () => (only ? out.filter((f) => f.project === only || f.project === '*') : out);
  if (!map) out.push(finding('warn', '*', 'no-map', 'no account map: nothing ties a project to its company accounts (docs/guides/configure-projects.md, step 2)'));

  // MCP servers (design review of plan 045): the guard blocks a mapped server outside its context and leaves an
  // unmapped one free in every context, so each configured server belongs to one context or is listed as shared. A
  // claude.ai connector acts as each session's own Claude login (R-ACCT-01), so several contexts may list it.
  if (map) {
    const owners = new Map();
    for (const [name, c] of Object.entries(map.contexts ?? {})) for (const s of c.mcpServers ?? []) (owners.get(s) ?? owners.set(s, []).get(s)).push(name);
    const twice = [...owners].filter(([s, cs]) => cs.length > 1 && !s.startsWith('claude_ai_')).map(([s, cs]) => `${s} (${cs.join(', ')})`);
    const bad = Object.entries(map.contexts ?? {}).filter(([, c]) => (c.remotes ?? []).some((r) => BAD_PREFIX.test(r))).map(([name]) => name);
    if (bad.length) out.push(finding('fail', '*', 'map-remote', `context(s) ${bad.join(', ')} write a remote with a scheme, a user or a colon, which the guard never matches: write it as host/org/`));
    if (twice.length) out.push(finding('fail', '*', 'mcp-shared', `MCP server(s) in more than one context: ${twice.join('; ')}. A server is logged in with one account: keep it in its context only`));
    const free = [...new Set(servers)].filter((s) => !owners.has(s) && !shared.includes(s)).sort();
    if (free.length) out.push(finding('warn', '*', 'mcp-unmapped', `MCP server(s) in no context, usable from every project: ${free.join(', ')}. Add each to the context whose account it logs in with, or to sharedMcpServers when it has no account`));
  }

  // Shared remotes, folders and credentials, across projects.
  const claims = new Map();
  const claim = (key, id) => (claims.get(key) ?? claims.set(key, new Set()).get(key)).add(id);
  for (const p of projects) {
    for (const r of p.repos) { if (r.remote) claim(`remote ${r.remote}`, p.id); for (const x of r.paths) claim(`folder ${dirOf(x)}`, p.id); }
    for (const c of p.creds) claim(`credential ${c}`, p.id);
  }
  // One finding per project and kind, naming everything it shares and with whom.
  const sharedBy = new Map();
  for (const [key, ids] of claims) {
    if (ids.size < 2) continue;
    const kind = key.startsWith('credential ') ? 'credential' : 'repo';
    for (const id of ids) {
      const k = `${id}\t${kind}`;
      (sharedBy.get(k) ?? sharedBy.set(k, []).get(k)).push(`${key} (also ${[...ids].filter((x) => x !== id).join(', ')})`);
    }
  }
  for (const [k, items] of sharedBy) {
    const [id, kind] = k.split('\t');
    if (kind === 'credential') out.push(finding('fail', id, 'credential-shared', `${items.join('; ')}: give each project its own variables (<PROJECT>_<SERVICE>_<FIELD>)`));
    else out.push(finding('fail', id, 'repo-shared', `${items.join('; ')}: a repository belongs to one project`));
  }

  // A variable names its project when it holds the project's id, or a word of three letters or more of its id or name.
  // Whole parts only: BITBUCKET_USER does not name a project b, ACMEX_TOKEN does not name acme (review 1).
  const words = (s) => String(s ?? '').split(/[^A-Za-z0-9]+/).map(lower).filter((w) => w.length >= 3);
  const namesProject = (v, p) => { const parts = new Set(lower(v).split(/[^a-z0-9]+/)); return [...words(p.id), ...words(p.name)].some((w) => parts.has(w)); };
  for (const p of projects) {
    for (const c of p.creds) if (!envNames.has(c)) out.push(finding('warn', p.id, 'credential-unset', `credential variable ${c} is not set in the environment or the secrets file`));
    const generic = p.creds.filter((c) => (claims.get(`credential ${c}`)?.size ?? 0) < 2 && !namesProject(c, p));
    if (generic.length) out.push(finding('warn', p.id, 'credential-generic', `credential variable(s) ${generic.join(', ')} do not name the project: the next project of the same service would share them (use ${String(p.id).toUpperCase().replace(/[^A-Z0-9]+/g, '_')}_<SERVICE>_<FIELD>)`));
    if (!map) continue;
    const hasRepos = p.repos.length > 0;
    if (!p.account) { if (hasRepos) out.push(finding('fail', p.id, 'account-missing', 'no account: add `account: <context>` to its project.yaml (a context of the account map, or none)')); continue; }
    const name = String(p.account);
    if (name === NONE) {
      for (const r of p.repos) {
        const owner = r.remote ? contextOfRemote(r.remote, map) : null;
        if ((r.remote && !FICTIONAL.test(r.remote)) || owner) out.push(finding('fail', p.id, 'repo-outside', `repository ${r.key} has a real remote but the project has account: none`));
      }
      continue;
    }
    const ctx = map.contexts?.[name];
    if (!ctx) { out.push(finding('fail', p.id, 'account-unknown', `account "${name}" is not a context of the account map`)); continue; }
    for (const r of p.repos) {
      const byRemote = r.remote ? contextOfRemote(r.remote, map) : null;
      const byPaths = r.paths.map((x) => contextOfPath(x, map));
      // The guard decides by the remote first, then by the folder (account-guard.mjs contextOf).
      const wrongPath = r.paths.find((x, i) => byPaths[i] && byPaths[i] !== name);
      if (r.remote && byRemote !== name) out.push(finding('fail', p.id, 'repo-outside', byRemote ? `repository ${r.key}'s remote belongs to context "${byRemote}", not "${name}"` : `repository ${r.key}'s remote is in no remote of context "${name}": the guard cannot protect it`));
      else if (!r.remote && wrongPath) out.push(finding('fail', p.id, 'repo-outside', `repository ${r.key}'s folder ${wrongPath} belongs to context "${contextOfPath(wrongPath, map)}", not "${name}"`));
      else if (!r.remote && !byPaths.includes(name)) out.push(finding('fail', p.id, 'repo-outside', `repository ${r.key} has no remote and no folder of context "${name}": the guard cannot protect it`));
      for (const x of r.paths) {
        if (x.includes('*')) continue;
        const email = gitEmailOf(x);
        if (email && ctx.gitEmail && lower(email) !== lower(ctx.gitEmail)) out.push(finding('warn', p.id, 'git-identity', `checkout ${x} commits under an identity that is not context "${name}"'s: fix the ~/.gitconfig include for its folder`));
      }
    }
    for (const e of p.egress) {
      const m = /^mcp:(.+)$/.exec(e);
      if (!m) continue;
      const tool = loose(m[1]);
      if (!(ctx.mcpServers ?? []).some((s) => loose(s).includes(tool))) out.push(finding('fail', p.id, 'mcp-outside', `egress ${e} has no server of that tool in context "${name}": add the server it logs in with to the context's mcpServers, or drop it from egress`));
    }
  }
  return report();
}

/** Plan 071: a Playwright MCP opens a window unless it runs `--headless` (R-OPS-03), and without `--isolated` every
 * session shares one browser profile, so a second one gets "Browser is already in use". The eos launcher
 * (tools/browser/mcp-server.mjs) sets both, headed only on the owner's EOS_BROWSER_HEADED=1. `entries`:
 * { where, name, def } per server definition found. */
export function browserMcpFindings(entries) {
  const out = [];
  for (const { where, name, def } of entries) {
    const words = [def?.command ?? '', ...(def?.args ?? [])].map(String);
    const text = words.join(' ');
    if (/mcp-server\.mjs/.test(text)) {
      // The launcher is headless unless its env says otherwise; a config that sets it opens a window in every session.
      if (String(def?.env?.EOS_BROWSER_HEADED) === '1') out.push({ where, name, message: `Playwright MCP "${name}" sets EOS_BROWSER_HEADED=1 in its config, so every session opens a window: set it in the session only, when the owner asks to watch` });
      continue;
    }
    if (!/@playwright[\\/]mcp|playwright-mcp/.test(text)) continue;
    const lacks = ['--headless', '--isolated'].filter((f) => !words.some((w) => w === f || w === `${f}=true`));
    if (lacks.length) out.push({ where, name, message: `Playwright MCP "${name}" lacks ${lacks.join(' and ')}: start it through tools/browser/mcp-server.mjs, or add the flags` });
  }
  return out;
}

/** The server definitions of a Claude config (user-level and per folder) and of the agent files' inline servers. */
export function browserMcpEntries({ configs = [], agentsDir = null }) {
  const entries = [];
  for (const file of configs) {
    let cfg;
    try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
    for (const [name, def] of Object.entries(cfg.mcpServers ?? {})) entries.push({ where: file, name, def });
    for (const [dir, p] of Object.entries(cfg.projects ?? {})) for (const [name, def] of Object.entries(p?.mcpServers ?? {})) entries.push({ where: `${file} (${dir})`, name, def });
  }
  if (agentsDir && fs.existsSync(agentsDir)) {
    for (const f of fs.readdirSync(agentsDir).filter((x) => x.endsWith('.md'))) {
      const text = fs.readFileSync(path.join(agentsDir, f), 'utf8');
      const fm = text.slice(0, Math.max(0, text.indexOf('\n---', 4)));
      for (const m of fm.matchAll(/^\s+- ([\w-]+):\n((?:\s{6,}.*\n?)+)/gm)) {
        const command = /command: (.*)/.exec(m[2])?.[1]?.trim() ?? '';
        const args = /args: (\[.*\])/.exec(m[2])?.[1];
        let list = [];
        try { list = args ? JSON.parse(args) : []; } catch { list = [args]; }
        const env = /EOS_BROWSER_HEADED:\s*["']?1\b/.test(m[2]) ? { EOS_BROWSER_HEADED: '1' } : undefined;
        entries.push({ where: path.join(agentsDir, f), name: m[1], def: { command, args: list, env } });
      }
    }
  }
  return entries;
}

/** The MCP servers a Claude config holds: its user-level servers and each folder's. claude.ai connectors are not
 *  listed there; they follow the Claude login (the guide, step 2). */
export function mcpServerNames(cfg) {
  if (!cfg || typeof cfg !== 'object') return [];
  const names = new Set(Object.keys(cfg.mcpServers ?? {}));
  for (const p of Object.values(cfg.projects ?? {})) for (const s of Object.keys(p?.mcpServers ?? {})) names.add(s);
  return [...names];
}

function gitEmail(dir) {
  if (!fs.existsSync(dir)) return null;
  try { return execFileSync('git', ['-C', dir, 'config', 'user.email'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, timeout: 8000 }).trim() || null; } catch { return null; }
}

function main(argv) {
  const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const vault = opt('--vault') ?? locateVault({ env: process.env, core: CORE }).vault;
  if (!vault) { console.error('config-check: no Vault path (set EOS_VAULT or write the Vault folder to local/vault.path)'); return 2; }
  const mapFile = opt('--map') || process.env.EOS_ACCOUNT_MAP || path.join(os.homedir(), '.claude', 'account-map.json');
  let map = null;
  if (fs.existsSync(mapFile)) {
    try { map = JSON.parse(fs.readFileSync(mapFile, 'utf8')); } catch { console.error(`config-check: the account map ${mapFile} is not valid JSON`); return 2; }
  }
  let projects;
  try { projects = readProjects(vault); } catch (e) { console.error(`config-check: the registry is unreadable: ${e.message}`); return 2; }
  let env;
  try { env = withSecrets(process.env, opt('--secrets') ?? SECRETS_FILE); } catch (e) { console.error(`config-check: the secrets file is unreadable: ${e.code ?? e.message}`); return 2; }
  const envNames = new Set(Object.keys(env).filter((k) => env[k])); // names only: the values are dropped here
  const claudeCfg = opt('--claude-config') ?? path.join(process.env.CLAUDE_CONFIG_DIR || os.homedir(), '.claude.json');
  let servers = [];
  try { servers = mcpServerNames(JSON.parse(fs.readFileSync(claudeCfg, 'utf8'))); } catch { /* no Claude config here: no server to judge */ }
  const only = opt('--project') ?? null;
  if (only && !projects.some((p) => p.id === only)) { console.error(`config-check: no project ${only} in the registry`); return 2; }
  const found = checkConfig({ projects, map, envNames, gitEmailOf: gitEmail, servers, only });
  // A profile of the owner's workspace tool keeps its own config; the home one may hold another copy of the same server.
  const configs = opt('--claude-config') ? [claudeCfg] : [...new Set([claudeCfg, path.join(os.homedir(), '.claude.json')])];
  for (const b of browserMcpFindings(browserMcpEntries({ configs, agentsDir: path.join(CORE, 'agents') }))) found.push(finding('fail', '*', 'browser-mcp', `${b.where}: ${b.message}`));
  for (const f of found) console.log(`${f.level === 'fail' ? 'FAIL' : 'warn'} ${f.project}: ${f.code}: ${f.text}`);
  const fails = found.filter((f) => f.level === 'fail').length;
  console.log(`config-check: ${only ? 1 : projects.length} project(s), ${fails} fail, ${found.length - fails} warn`);
  return fails ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
