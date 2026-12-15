#!/usr/bin/env node
// pack: build the repository install of engineering-os from Core (plan 091). Core only: it imports the plugin build, so
// `tools/plugin/build.mjs` keeps it out of what ships.
//   node tools/install/pack.mjs --out <dir>
// The pack is the plugin build (one source, R-SSOT-01) laid out for a repository:
//   skills/<n>/**      -> .claude/skills/<n>/**       agents/*.md -> .claude/agents/*.md
//   skills/<n>/shared/x -> .claude/skills/_shared/x, once (plan 093); a skill's `shared/x` paths become `../_shared/x`
//   tools, docs, rules -> .eos/core/<same path>       INVENTORY.md -> .eos/core/INVENTORY.md
// `${CLAUDE_PLUGIN_ROOT}` goes back to `$EOS_CORE` (the session-start hook sets it to `.eos/core`), the agent types lose the
// `eos:` namespace (a repository agent answers to its own `name:`), and relative Markdown links are rebased. The two hooks
// become entries of `.claude/settings.json`, written by install.mjs. `<out>/pack.json` lists every file with its sha256.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { build } from '../plugin/build.mjs';

export const PACK_FORMAT = 1;
const CORE = path.resolve(import.meta.dirname, '..', '..');
const ROOT_VAR = '${CLAUDE_PLUGIN_ROOT}';
const TEXT = /\.(md|ya?ml|txt)$/;
const AGENT_TYPE = /eos:(eos-[a-z-]+)/g;

export const hookCommands = () => ({
  SessionStart: ['node "$CLAUDE_PROJECT_DIR/.eos/core/tools/install/session-start.mjs"'],
  SessionEnd: ['node "$CLAUDE_PROJECT_DIR/.eos/core/tools/run-log/log.mjs" hook'],
});

/** Where a plugin-tree path goes in a repository; null for a plugin-only file. */
export function repoPath(rel) {
  // Plugin-only files: its manifest, hooks file, hook script and inventory (the repository's manifest lists every file with its hash).
  if (rel.startsWith('.claude-plugin/') || rel === 'hooks/hooks.json' || rel === 'tools/plugin/print-rules.mjs' || rel === 'INVENTORY.md') return null;
  // The shared playbook files are one copy beside the skills (plan 093), not one copy in each skill as the plugin holds them.
  const shared = /^skills\/[^/]+\/shared\/(.+)$/.exec(rel);
  if (shared) return `.claude/skills/_shared/${shared[1]}`;
  if (rel.startsWith('skills/')) return `.claude/skills/${rel.slice('skills/'.length)}`;
  if (rel.startsWith('agents/')) return `.claude/agents/${rel.slice('agents/'.length)}`;
  return `.eos/core/${rel}`;
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** Relative Markdown links of a copied file, outside code, rebased from the plugin layout to the repository layout. */
function relink(text, rel, to, have) {
  const pdir = path.posix.dirname(rel); const ndir = path.posix.dirname(to);
  return text.replace(/(```[\s\S]*?```|`[^`\n]*`)|(!?)\[([^\]\n]*)\]\(((?!https?:|mailto:|#)[^)\s#]+)(#[^)\s]*)?\)/g, (all, code, bang, label, target, frag = '') => {
    if (code) return code;
    const q = path.posix.normalize(path.posix.join(pdir, target));
    const dir = q.replace(/\/$/, '');
    if (!have.has(q) && ![...have].some((h) => h.startsWith(`${dir}/`))) return all;
    return `${bang}[${label}](${path.posix.relative(ndir, repoPath(q))}${target.endsWith('/') ? '/' : ''}${frag})`;
  });
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A skill's paths to the shared files, read from the skill folder (`shared/x.md`, `{skill}/shared/x.md`, the folder
 *  `shared/`, a placeholder name such as `shared/host-<pr_host>.md`), point at the one copy: `../_shared/x.md`. A Core path (`playbooks/_shared/x.md`) in a tool's or rule's text
 *  points at it from the repository root. Only names of shipped shared files are rewritten; any other `shared/` stays. */
function sharedPaths(names) {
  if (!names.length) return { skill: (t) => t, core: (t) => t };
  const alt = names.map(escape).join('|');
  // A name ends at anything but a word character, a dash or a dot before a word character (a full stop may follow it).
  const inSkill = new RegExp(`(\\{[\\w ]+\\}/|(?<![\\w/.-]))shared/(?=(?:${alt})(?![\\w-]|\\.\\w)|\`|[\\w-]*<)`, 'g');
  const inCore = new RegExp(`(?<![\\w/.$-])playbooks/_shared/(?=(?:${alt})(?![\\w-]|\\.\\w))`, 'g');
  return {
    skill: (t) => t.replace(inSkill, (all, pre) => `${pre}../_shared/`),
    // An agent file is not in a skill folder: its `shared/x` is named from the repository root, like a tool's.
    agent: (t) => t.replace(inSkill, (all, pre) => (pre ? `${pre}../_shared/` : '.claude/skills/_shared/')),
    core: (t) => t.replace(inCore, '.claude/skills/_shared/'),
  };
}

/** The repository tree of a plugin tree: Map plugin-rel -> Buffer in, Map repo-path -> Buffer out. The plugin's per-skill
 *  copies of a shared file land on one path; they must be the same bytes, or the build stops. */
export function repoTree(pluginFiles) {
  const have = new Set(pluginFiles.keys());
  const names = [...new Set([...have].map((r) => /^skills\/[^/]+\/shared\/(.+)$/.exec(r)?.[1]).filter(Boolean))].sort();
  const fix = sharedPaths(names);
  const out = new Map();
  for (const [rel, buf] of [...pluginFiles].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const to = repoPath(rel);
    if (to === null) continue;
    let data = buf;
    if (TEXT.test(rel)) {
      let text = buf.toString('utf8').split(ROOT_VAR).join('$EOS_CORE').replace(AGENT_TYPE, '$1');
      if (rel.endsWith('.md')) text = relink(text, rel, to, have);
      text = to.startsWith('.claude/skills/') ? fix.skill(text) : to.startsWith('.claude/agents/') ? fix.agent(text) : fix.core(text);
      data = Buffer.from(text, 'utf8');
    }
    // Line endings are normalised, so a pack is the same bytes whichever checkout built it.
    if (!data.includes(0)) data = Buffer.from(data.toString('utf8').replace(/\r\n/g, '\n'), 'utf8');
    if (out.has(to) && !out.get(to).equals(data)) throw new Error(`${to}: the copies of ${rel} in the plugin's skills differ; a shared file is installed once and must be the same in every skill`);
    out.set(to, data);
  }
  return out;
}

function* walk(dir, rel = '') {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) yield* walk(dir, r); else if (e.isFile()) yield r;
  }
}

const gitOut = (cwd, ...args) => {
  try { return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }).trim(); } catch { return ''; }
};

/** Build the pack from `core` in memory: { format, version, rev, files: Map, hooks }. */
export function packCore({ core = CORE } = {}) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-pack-'));
  try {
    const r = build({ core, dist: tmp });
    const plug = path.join(tmp, 'plugin');
    const pluginFiles = new Map([...walk(plug)].map((rel) => [rel, fs.readFileSync(path.join(plug, rel))]));
    const dirty = gitOut(core, 'status', '--porcelain', '--', 'playbooks', 'agents', 'rules', 'tools', 'profiles', 'plugin', 'docs/standards') ? '+dirty' : '';
    const rev = gitOut(core, 'rev-parse', '--short=12', 'HEAD');
    return { format: PACK_FORMAT, version: r.version, rev: rev ? `${rev}${dirty}` : '', files: repoTree(pluginFiles), hooks: hookCommands() };
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

/** Write a pack to `out`: `pack.json` and `files/<path>`. */
export function writePack(pack, out) {
  fs.rmSync(out, { recursive: true, force: true });
  for (const [p, buf] of pack.files) { const abs = path.join(out, 'files', ...p.split('/')); fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, buf); }
  const files = [...pack.files].map(([p, buf]) => ({ path: p, sha256: sha256(buf) }));
  fs.writeFileSync(path.join(out, 'pack.json'), `${JSON.stringify({ format: pack.format, version: pack.version, rev: pack.rev, hooks: pack.hooks, files }, null, 2)}\n`);
}

function main(argv) {
  const i = argv.indexOf('--out');
  if (i < 0 || !argv[i + 1]) { console.error('usage: node pack.mjs --out <dir>'); return 2; }
  try {
    const pack = packCore();
    writePack(pack, path.resolve(argv[i + 1]));
    console.log(`pack ${pack.version} ${pack.rev}: ${pack.files.size} files`);
    return 0;
  } catch (e) { console.error(`pack: ${e.message}`); return 1; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
