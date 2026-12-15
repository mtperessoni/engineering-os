#!/usr/bin/env node
// Mechanical pass of the /doc-audit playbook (plan 002, slice S6). Node, no dependencies, offline.
// Usage: node check.mjs [--root <dir>] [--out <file>] [--no-terms] [--term-check <script>] [--s0-cap <tokens>]
//                       [--allow <tsv>] [--list-checks] [--staged] [path ...]
//   --staged: check the staged .md files (git index of --root), never evals/fixtures/ or docs/archive/; the pre-commit mode.
//   path: files or folders relative to --root (default: the working directory). No path: rules/, docs/
//   (docs/archive/ excluded), playbooks/ and README.md. --allow (default <root>/tools/doc-audit/allow.tsv when present):
//   answered false positives, one per line, check<TAB>file[<TAB>text the message contains].
// Output: one JSON finding per line {check, file, line, severity, message}, then {"summary": {...}} as the last line,
// to stdout or to --out (then stdout gets a one-line summary). Exit 0 no error finding, 1 an error finding, 2 usage.
// Never prints a registered term, a project id from the term check, or the text of a machine path.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { planTree, DEFAULT_SCOPES as INDEX_SCOPES } from '../index/build.mjs';
import { pathToFileURL } from 'node:url';
import { parse as parseYaml } from '../lib/yaml-subset.mjs';
import { ruleIds } from '../rules/map-check.mjs';

/** The machine-local list of tool and vendor terms: local/tool-terms.txt in the Vault, beside the registered terms (never in
 *  Core). The Vault is found in the order `tools/lib/locate.mjs` uses ($EOS_VAULT, local/vault.path, then the deprecated
 *  `vault_path` of eos.yaml), written inline with the YAML parser this file already imports: the hooks' copied tool set and the
 *  plugin's shipped set hold no other module for it. */
const toolTermsFile = (root) => {
  const first = (f) => { try { return fs.readFileSync(f, 'utf8').split(/\r?\n/).map((s) => s.trim()).find(Boolean) || null; } catch { return null; } };
  const viaYaml = () => { try { return parseYaml(fs.readFileSync(path.join(root, 'eos.yaml'), 'utf8')).vault_path || null; } catch { return null; } };
  const v = (process.env.EOS_VAULT || '').trim() || first(path.join(root, 'local', 'vault.path')) || viaYaml();
  return v ? path.join(path.resolve(v), 'local', 'tool-terms.txt') : null;
};
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const globRe = (g) => new RegExp(`^${g.split('*').map(escapeRe).join('.*')}$`);

/** The adapter kind of the variance model (docs/architecture/project-isolation.md §5): a Core file that implements one external
 *  system's protocol by design (a PR host, a tracker, the browser tool, the e2e kit, a scheduler, the cockpit) may name that
 *  system; every other file names none. Path globs only, so the list itself names no vendor. The machine-local list's `allow`
 *  rows add to it. */
export const ADAPTER_GLOBS = [
  // PR-host procedures and their index, the browser tool's method, the e2e kit (a kit for one browser runner), the tracker
  // procedures, the scheduler and the housekeeping skill (each runs one external system's commands).
  'playbooks/_shared/host-*.md', 'playbooks/_shared/browser-testing.md', 'playbooks/_shared/INDEX.md',
  'playbooks/e2e-kit/*',
  'playbooks/product-ticket/SKILL.md', 'playbooks/product-ticket/references/tracker-*.md',
  'playbooks/cron/*', 'playbooks/housekeeping/*',
  // How to bind a PR host and a tracker: the guide to the adapters' settings.
  'docs/guides/configure-projects.md',
  // Tools whose purpose is the protocol: the browser tool's launcher, the cockpit, the scheduler, housekeeping, the harness hooks,
  // plugin and settings writer, the PR-host and tracker clients. A tool that only RECOGNISES outside commands, processes or
  // tool names (the call reader, the process scanner, the classifiers) is no adapter: it reads a machine-local list.
  'tools/browser/*', 'tools/cockpit/*', 'tools/cron/*', 'tools/housekeeping/*', 'tools/hooks/*',
  'tools/plugin/*', 'tools/init/*', 'tools/pr-sync/*', 'tools/tracker-sync/*',
  // The machine-configuration auditor (it names the tools it audits; its test uses made-up names and is no adapter); real output
  // captured from each runner, and the test of the parsers that read it; the tests that pin the e2e kit template and its docs
  // (the other e2e-kit tests pin playbook text and name no vendor) and the explore-then-codify method the kit serves.
  'tools/config-check.mjs',
  'tools/run-state/fixtures/runner-output/*', 'tools/run-state/runner-output.test.mjs',
  'tools/playbooks/e2e-kit-field-gaps.test.mjs', 'tools/playbooks/e2e-kit-guides.test.mjs',
  'tools/playbooks/e2e-kit-retro.test.mjs', 'tools/playbooks/e2e-kit-skill.test.mjs',
  'tools/playbooks/explore-then-codify.test.mjs',
];

/** Dated records say what was chosen at the time (a decision, a piece of research, a plan and its log); machine records document
 *  one machine's settings (the permission rules the settings writer ships). Neither is rule text. */
export const RECORD_GLOBS = [
  'docs/decisions/*', 'docs/research/*', 'docs/roadmap/*', 'changes/*',
  'rules/index.md', 'docs/architecture/security-rule-of-two.md',
];

// The catalogue: one row per check. `audit` is the ID in the docs audit checklist (changes/002-playbooks-v0.3/audits/audit-docs.md §4.1).
export const CHECKS = [
  { id: 'link', audit: 'M-01', severity: 'error', pass: 'every relative [text](target) outside code resolves to a file' },
  { id: 'anchor', audit: 'M-02', severity: 'error', pass: 'every #fragment equals a GitHub heading slug or an <a id> of the target' },
  { id: 'path', audit: 'M-03', severity: 'error', pass: 'every cited rules/ tools/ docs/ playbooks/ changes/ evals/ hooks/ path exists, unless the line says planned, target, slice, candidate or Vault' },
  { id: 'tool', audit: 'M-03', severity: 'warn', pass: 'every bare script name in backticks (x.mjs) exists under tools/ or hooks/, with the same exemptions' },
  { id: 'rule-id', audit: 'M-04', severity: 'error', pass: 'every R-XXX-NN is defined as "R-XXX-NN:" in rules/*.md' },
  { id: 'machine-path', audit: 'M-10', severity: 'error', pass: 'no absolute machine path (drive letter, /home/<user>, /Users/<user>); error in rules/, playbooks/, docs/standards/, warn elsewhere' },
  { id: 'language', audit: 'M-08', severity: 'warn', pass: 'no paragraph reads as Portuguese once quoted owner text, code and URLs are removed (R-LANG-01)' },
  { id: 'term', audit: 'M-09', severity: 'error', pass: 'tools/hooks/term-check.mjs reports no registered term in a file in scope (tracked files only; value and project withheld)' },
  { id: 'tool-term', audit: 'M-09', severity: 'info', pass: 'no tool or vendor term of the machine-local list (local/tool-terms.txt in the Vault) outside its allowed adapter paths; findings only, value withheld' },
  { id: 'frontmatter', audit: 'M-20', severity: 'error', pass: 'SKILL.md: frontmatter parses as the YAML subset, has name and description (the two keys the skill spec requires), name equals the folder, no harness key (errors); a description with no "Use when" or no "Not for" warns (wording, plans 076 and 085); the eos-* metadata keys are optional, and a value that is present but not valid warns (eos-main-tier and eos-maturity, which tools read; eos-kind, which none does)' },
  { id: 'skill-size', audit: 'LC-03', severity: 'warn', pass: 'a SKILL.md has at most 500 lines and a body (after the frontmatter) of at most 4,000 tokens for a playbook core or 3,000 for a skill (docs/architecture/context-loading.md §1)' },
  { id: 'pointer', audit: 'skill bundle', severity: 'error', pass: 'every references/, assets/ and _shared/ file is named by a pointer, every pointer names a file, and a reference is pointed to from SKILL.md' },
  { id: 'read-when', audit: 'skill bundle', severity: 'warn', pass: 'every reference and shared .md says when to read it in its first lines, and every SKILL.md line that points to a reference says when (warnings: wording; the pointer check holds that each file is named, plan 076)' },
  { id: 's0-load', audit: 'LC-03', severity: 'info', pass: 'the start load (SKILL.md, the Know-how reads whose condition names a start, a `## S0` section\'s paths) is reported in words with its bytes/4 token estimate, and the reads a tool or step triggers as a separate figure (tools/playbooks/start-reads.json); for every playbook, info, warns when the estimate is above the cap (default 6,000 tokens, context-loading §1); a size, never a failure' },
  { id: 'contract-ref', audit: 'LC-14', severity: 'error', pass: 'every run-contract section cited as "contract §n" (or a bare §n inside the contract) is a heading of run-contract.md or of a shared file whose "Part of the run contract:" line declares it' },
  { id: 'dup-sentence', audit: 'M-13', severity: 'warn', pass: 'no normalised sentence of 60+ characters appears in two files, unless one occurrence links the other (R-SSOT-01)' },
  { id: 'adr-status', audit: 'M-16', severity: 'error', pass: 'every ADR has a valid Status line and an index row; no index row calls a proposed ADR canonical, accepted or decided (warn)' },
  { id: 'stale-enforced', audit: 'M-15', severity: 'warn', pass: 'an "enforced now" section names no `eos <command>` while Core has no eos tool' },
  { id: 'load-line', audit: 'M-07', severity: 'warn', pass: 'every docs/ file has a "> Load ..." line in its first 5 lines' },
  { id: 'doc-size', audit: 'M-12', severity: 'warn', pass: 'every docs/ file has at most 300 lines and 5,000 tokens' },
  { id: 'index-orphan', audit: 'M-17', severity: 'warn', pass: 'every docs/ file is linked from another file in scope (run when docs/INDEX.md is in scope)' },
  { id: 'description', audit: 'LC-02, LC-24', severity: 'error', pass: 'a SKILL.md description has at most 1,024 characters and no XML-like tag (errors: spec limits); over 300 characters or in the first or second person warns' },
  { id: 'ref-contents', audit: 'LC-25', severity: 'warn', pass: 'a reference, shared, docs/ or rules/ .md over 100 lines has a table of contents in its first 25 lines' },
  { id: 'index', audit: 'plan 070', severity: 'error', pass: 'every folder index is current: a generated INDEX.md matches tools/index/build.mjs, a curated one links each direct child, and a folder below an indexed folder has its own index' },
  { id: 'path-sep', audit: 'LC-26', severity: 'warn', pass: 'no backslash path in a skill bundle or shared file' },
  { id: 'date-bound', audit: 'LC-27', severity: 'warn', pass: 'no date-conditioned instruction in a skill bundle or shared file, outside metadata, code, example files and an "Old patterns" section' },
];

const DEFAULT_INPUTS = ['rules', 'docs', 'playbooks', 'README.md'];
const TOP = ['rules', 'tools', 'docs', 'playbooks', 'changes', 'evals', 'hooks'];
const EXEMPT = /\b(target|planned|vault|slice \d|candidate|proposed|future|not in core|to be built|once .* exists)\b/i;
const PT_WORDS = new Set(('não nao você voce isso isto também tambem siga faça então entao está estão são uma umas uns pelo pela pelos pelas nosso nossa ' +
  'porque quando onde depois antes sempre nunca agora ainda aqui já só muito muita mesmo fazer deve pode tem têm foi essa esse esta este ' +
  'das dos com sem para pra por que em de da ao aos à às ou mas mais seu sua ele ela eles elas nós como qual quais precisa preciso tudo nada lá até após sobre outro outra').split(' '));
const PT_STRONG = /[ãõ]|ç[aoue]/i;
const STEP = /^\s*(?:\d+\.\s|\*\*[A-Z]\d+(?:\.\d+)*\b)/; // a numbered or labelled step: the step is the "when"
const HARNESS_FALLBACK = ['disable-model-invocation', 'allowed-tools', 'model', 'argument-hint', 'user-invocable'];
let HARNESS_KEYS = HARNESS_FALLBACK;
const INVOCABLE_FALLBACK = ['experimental', 'validated', 'stable'];
let INVOCABLE = INVOCABLE_FALLBACK;
try { ({ HARNESS_KEYS, INVOCABLE = INVOCABLE_FALLBACK } = await import(new URL('../install-skill.mjs', import.meta.url))); } catch { /* fallback lists */ }
// The start-load meter (plan 086 S2) lives with the phase reader; a copied tool set that holds neither skips the s0-load report.
let startLoadMod = null;
try { startLoadMod = await import(new URL('../playbooks/start-load.mjs', import.meta.url)); } catch (e) { if (e?.code !== 'ERR_MODULE_NOT_FOUND') throw e; /* no start-load meter in this tool set */ }

const rel = (root, abs) => path.relative(root, abs).split(path.sep).join('/');
// Token estimate: UTF-8 bytes ÷ 4, rounded up, the one estimate the budgets of context-loading §1 use.
const tokens = (t) => Math.ceil(Buffer.byteLength(t, 'utf8') / 4);
const fmt = (n) => n.toLocaleString('en-US');
// Budgets (context-loading §1; changes/005 slice 8): L2 body per kind, the S0 load, and a docs/ file.
const BODY_CAP = { playbook: 4000, skill: 3000 };
const DOC_TOKEN_CAP = 5000; // the L4 row of context-loading §1
const exists = (p) => { try { fs.statSync(p); return true; } catch { return false; } };

export function githubSlug(heading) {
  return heading.trim().toLowerCase()
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*~]/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/ /g, '-');
}

const CHROMIUM_LOG = 'debug.log'; // written where a headless Chromium runs, git-ignored: no one's document

function walk(abs, out, root, explicitArchive) {
  const st = fs.statSync(abs);
  if (st.isFile()) { out.add(abs); return; }
  for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules' || e.name === CHROMIUM_LOG) continue;
    const p = path.join(abs, e.name);
    if (e.isDirectory()) {
      if (!explicitArchive && rel(root, p) === 'docs/archive') continue;
      walk(p, out, root, explicitArchive);
    } else out.add(p);
  }
}

class Doc {
  constructor(root, abs) {
    this.abs = abs; this.rel = rel(root, abs);
    this.text = fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n');
    this.lines = this.text.split('\n');
    if (this.text.endsWith('\n')) this.lines.pop();
    this.code = []; this.fm = [0, 0];
    let inCode = false;
    if (this.lines[0] === '---') { const end = this.lines.indexOf('---', 1); if (end > 0) this.fm = [1, end]; }
    this.lines.forEach((l, i) => {
      if (/^\s*(```|~~~)/.test(l)) { this.code[i] = true; inCode = !inCode; return; }
      this.code[i] = inCode;
    });
  }
  inFm(i) { return this.fm[1] > 0 && i <= this.fm[1]; }
}

const stripCode = (s) => s.replace(/`[^`]*`/g, (m) => ' '.repeat(m.length));
const codeSpans = (s) => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const LINK = /!?\[(?:[^\][]|\[[^\]]*\])*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

function anchorsOf(cache, docOf, abs) {
  if (cache.has(abs)) return cache.get(abs);
  const set = new Set();
  const d = docOf(abs);
  if (d) {
    const counts = new Map();
    d.lines.forEach((l, i) => {
      if (d.code[i]) return;
      const h = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(l);
      if (h) { let s = githubSlug(h[1]); const n = counts.get(s); counts.set(s, (n ?? -1) + 1); if (n !== undefined) s = `${s}-${n + 1}`; set.add(s); }
      for (const m of l.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) set.add(m[1].toLowerCase());
    });
  }
  cache.set(abs, set);
  return set;
}

function foldBlockScalars(fmLines) {
  const out = [];
  for (let i = 0; i < fmLines.length; i++) {
    const m = /^(\s*[\w.-]+):\s*[>|][-+]?\s*$/.exec(fmLines[i]);
    if (!m) { out.push(fmLines[i]); continue; }
    const indent = m[1].length - m[1].trimStart().length;
    const body = [];
    while (i + 1 < fmLines.length && (fmLines[i + 1].trim() === '' || fmLines[i + 1].length - fmLines[i + 1].trimStart().length > indent)) body.push(fmLines[++i].trim());
    out.push(`${m[1]}: ${JSON.stringify(body.filter(Boolean).join(' '))}`);
  }
  return out;
}

export function audit({ root, inputs, terms = true, termCheck, toolTerms, s0Cap = 6000, allow, only } = {}) {
  root = path.resolve(root ?? process.cwd());
  const findings = [];
  const add = (check, file, line, severity, message) => findings.push({ check, file, line, severity, message });
  const notes = {};

  // Scope.
  const files = new Set();
  const given = inputs && inputs.length ? inputs : DEFAULT_INPUTS.filter((p) => exists(path.join(root, p)));
  for (const p of given) {
    const abs = path.resolve(root, p);
    if (!exists(abs)) throw new UsageError(`no such path: ${p}`);
    if (rel(root, abs).startsWith('..')) throw new UsageError(`outside the root: ${p}`);
    walk(abs, files, root, rel(root, abs).startsWith('docs/archive'));
  }
  const cache = new Map();
  const docOf = (abs) => {
    if (cache.has(abs)) return cache.get(abs);
    let d = null;
    try { if (abs.endsWith('.md') && fs.statSync(abs).isFile()) d = new Doc(root, abs); } catch { d = null; }
    cache.set(abs, d); return d;
  };
  const docs = [...files].filter((f) => f.endsWith('.md')).sort().map(docOf).filter(Boolean);
  const inScope = new Set(docs.map((d) => d.rel));

  const ids = exists(path.join(root, 'rules'))
    ? ruleIds(fs.readdirSync(path.join(root, 'rules')).filter((f) => f.endsWith('.md')).map((f) => fs.readFileSync(path.join(root, 'rules', f), 'utf8')))
    : null;
  if (!ids) notes['rule-id'] = 'skipped: no rules/';
  const scripts = new Set();
  for (const dir of ['tools', 'hooks']) if (exists(path.join(root, dir))) { const s = new Set(); walk(path.join(root, dir), s, root, false); for (const f of s) scripts.add(path.basename(f)); }
  const eosTool = ['tools/eos.mjs', 'tools/eos', 'bin/eos', 'bin/eos.mjs'].some((p) => exists(path.join(root, p)));
  const anchorCache = new Map();
  const inbound = new Set();

  for (const d of docs) {
    const dir = path.dirname(d.abs);
    const isDocs = d.rel.startsWith('docs/');
    const strict = /^(rules|playbooks|docs\/standards)\//.test(d.rel);
    const example = /^example-/.test(path.basename(d.abs));
    let enforced = 0; // heading level of an open "enforced now" section, 0 when none
    const seenEnforced = new Set();
    d.lines.forEach((line, i) => {
      const ln = i + 1;
      const code = d.code[i];
      // M-01, M-02 links and anchors.
      if (!code) {
        for (const m of stripCode(line).matchAll(LINK)) {
          const target = m[1];
          if (/^[a-z][a-z0-9+.-]*:/i.test(target) || /[<{]/.test(target)) continue;
          const [p, a] = target.split('#');
          let decoded = p; try { decoded = decodeURIComponent(p); } catch { /* keep */ }
          const dest = p ? path.resolve(dir, decoded) : d.abs;
          if (p && !exists(dest)) { add('link', d.rel, ln, 'error', `dead link: ${target}`); continue; }
          inbound.add(dest);
          if (a && dest.endsWith('.md') && !anchorsOf(anchorCache, docOf, dest).has(a.toLowerCase())) add('anchor', d.rel, ln, 'error', `no heading or <a id> for ${target}`);
        }
      }
      // M-03 cited Core paths and script names.
      const exempt = EXEMPT.test(line) || example; // a filled example describes a fictional repository
      const chunks = code ? [line] : codeSpans(line);
      if (!exempt) {
        for (const c of chunks) {
          for (const m of c.matchAll(new RegExp(`(?:^|[\\s"'(=])(?:\\$(?:env:)?EOS_CORE[\\\\/])?((?:${TOP.join('|')})/[^\\s"'\`)\\]]*)`, 'g'))) {
            let p = m[1].replace(/[.,;:]+$/, '').replace(/:\d+(-\d+)?$/, '').replace(/#.*$/, '');
            if (/[<>{}*|…]|\.\.\.|NNN/.test(p)) continue;
            if (!exists(path.join(root, p))) add('path', d.rel, ln, 'error', `\`${p}\` does not exist; fix the path or mark it planned or Vault`);
          }
          if (!code && /^[\w.-]+\.(mjs|cjs|js|sh|ps1)$/.test(c) && !scripts.has(c)) add('tool', d.rel, ln, 'warn', `\`${c}\` is not under tools/ or hooks/`);
        }
      }
      // M-04 rule IDs.
      if (ids) for (const m of line.matchAll(/\bR-[A-Z]+-\d{2}\b/g)) if (!ids.has(m[0])) add('rule-id', d.rel, ln, 'error', `${m[0]} is not defined in rules/`);
      // M-10 machine paths (the path itself is never printed).
      for (const m of [line.match(/(?<![\w/.:\\-])(?:([A-Za-z]):[\\/](?=[\w.~$%-])|\/(?:home|Users)\/[\w.-]+)/)].filter(Boolean)) {
        add('machine-path', d.rel, ln, strict ? 'error' : 'warn', `absolute machine path (${m[1] ? 'drive path' : 'home path'}); use $EOS_CORE, <Vault> or a git-ignored local/ file`);
      }
      // Stale "enforced now" claims.
      const h = !code && /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) enforced = /enforced now/i.test(h[2]) ? h[1].length : (enforced && h[1].length <= enforced ? 0 : enforced);
      else if (enforced && !code && !eosTool) {
        for (const c of codeSpans(line)) {
          const t = /^eos\s+[\w-]+/.exec(c);
          if (t && !seenEnforced.has(t[0])) { seenEnforced.add(t[0]); add('stale-enforced', d.rel, ln, 'warn', `\`${t[0]}\` is named as enforcing now, but Core has no eos tool; say "candidate" or name the check that runs today`); }
        }
      }
    });

    // M-08 language, per paragraph.
    let para = []; const flush = () => {
      if (!para.length) return;
      const text = para.map(([, l]) => l).join(' ')
        .replace(/`[^`]*`/g, ' ').replace(/https?:\/\/\S+/g, ' ').replace(/\]\([^)]*\)/g, ']')
        .replace(/"[^"]{0,400}"|“[^”]{0,400}”|«[^»]{0,400}»/g, ' ');
      const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
      const hits = words.filter((w) => PT_WORDS.has(w)).length;
      const strong = words.some((w) => PT_STRONG.test(w));
      if ((strong && hits >= 1) || (hits >= 3 && hits / Math.max(words.length, 1) >= 0.12)) add('language', d.rel, para[0][0], 'warn', `paragraph reads as Portuguese (${hits} function words); write artifacts in English (R-LANG-01) or quote the owner verbatim`);
      para = [];
    };
    d.lines.forEach((l, i) => {
      if (d.code[i] || l.trim() === '' || /^#{1,6}\s/.test(l) || /^>\s*owner:/i.test(l)) { flush(); return; }
      para.push([i + 1, l]);
    });
    flush();

    // M-07, M-12 docs header and size.
    if (isDocs) {
      if (!d.lines.slice(0, 5).some((l) => /^>\s*(Load|Read|Open|This is the only file)/i.test(l))) add('load-line', d.rel, 1, 'warn', 'no "> Load this when ..." line in the first 5 lines');
      const t = tokens(d.text);
      if (d.lines.length > 300) add('doc-size', d.rel, 1, 'warn', `${d.lines.length} lines, over 300; split it or move detail to a file read on demand`);
      else if (t > DOC_TOKEN_CAP) add('doc-size', d.rel, 1, 'warn', `about ${fmt(t)} tokens, over ${fmt(DOC_TOKEN_CAP)}; split it or move detail to a file read on demand`);
    }
    // Frontmatter of other documents (M-20).
    if (d.fm[1] && path.basename(d.abs) !== 'SKILL.md') {
      try { parseYaml(foldBlockScalars(d.lines.slice(d.fm[0], d.fm[1])).join('\n')); } catch (e) { add('frontmatter', d.rel, 1, 'warn', `frontmatter is not the YAML subset: ${e.message}`); }
    }
  }

  // Skill bundles: frontmatter, size, pointers, read-when, S0 load.
  const skills = docs.filter((d) => path.basename(d.abs) === 'SKILL.md');
  const sharedDirs = new Set();
  for (const d of docs) { const m = /^(.*\/)?playbooks\/_shared\//.exec(d.rel); if (m) sharedDirs.add(path.join(root, ...(m[0].split('/').filter(Boolean)))); }
  for (const s of skills) if (/(^|\/)playbooks\/[^/]+\/SKILL\.md$/.test(s.rel)) sharedDirs.add(path.join(path.dirname(path.dirname(s.abs)), '_shared'));
  const sharedPointers = new Map(); // shared dir -> [{pattern, from, line}]
  const sharedFor = (abs) => [...sharedDirs].find((sd) => exists(sd) && path.dirname(sd) === path.dirname(path.dirname(abs)));
  const pointerRe = (s) => new RegExp(`^${s.split(/(<[^>]*>|\{[^}]*\})/).map((part, i) => (i % 2 ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')}$`);

  for (const s of skills) {
    const bundle = path.dirname(s.abs);
    const name = path.basename(bundle);
    const isPlaybook = /(^|\/)playbooks\/[^/]+\/SKILL\.md$/.test(s.rel);
    // Frontmatter.
    if (!s.fm[1]) add('frontmatter', s.rel, 1, 'error', 'no frontmatter fenced by --- lines');
    else {
      const fmLines = s.lines.slice(s.fm[0], s.fm[1]);
      const keys = fmLines.map((l) => /^([\w-]+):/.exec(l)?.[1]).filter(Boolean);
      let fm = {};
      try { fm = parseYaml(foldBlockScalars(fmLines).join('\n')); } catch (e) { add('frontmatter', s.rel, 1, 'error', `frontmatter is not the YAML subset: ${e.message}`); }
      for (const k of ['name', 'description']) if (!keys.includes(k)) add('frontmatter', s.rel, 1, 'error', `frontmatter has no ${k} (the skill spec requires name and description)`);
      for (const k of keys) if (HARNESS_KEYS.includes(k)) add('frontmatter', s.rel, 1, 'error', `harness key ${k} in the source; the installer adds harness keys`);
      if (fm.name !== undefined && fm.name !== name) add('frontmatter', s.rel, 1, 'error', `name ${fm.name} differs from the folder ${name}`);
      const desc = typeof fm.description === 'string' ? fm.description : '';
      // Plan 094 S2: a playbook below invocable maturity ships with disable-model-invocation (tools/install-skill.mjs), so the
      // harness keeps its description out of the model's context; the trigger-wording warnings apply once it is model-invoked.
      const meta0 = fm.metadata && typeof fm.metadata === 'object' ? fm.metadata : {};
      const modelInvoked = !isPlaybook || INVOCABLE.includes(meta0['eos-maturity'] ?? 'draft');
      // wording: a warning (plan 076 GE-01, plan 085 D12); "Use when" may open a sentence anywhere in the description
      if (!/\bUse when\b/.test(desc)) add('frontmatter', s.rel, 1, 'warn', 'description has no "Use when" saying when the skill applies');
      if (modelInvoked && !/\b(?:Do not use when|Not for)\b/.test(desc)) add('frontmatter', s.rel, 1, 'warn', 'description has no "Not for" (or "Do not use when") naming the neighbouring skills');
      // LC-02, LC-24 (plan 005): spec limits fail, our own limits warn.
      if (desc.length > 1024) add('description', s.rel, 1, 'error', `description is ${desc.length} characters, over the spec's 1,024`);
      else if (modelInvoked && desc.length > 300) add('description', s.rel, 1, 'warn', `description is ${desc.length} characters, over 300 (LC-02)`);
      if (/<[A-Za-z][^<>]*>/.test(desc)) add('description', s.rel, 1, 'error', 'description holds an XML-like tag (<...>), which the spec forbids; write the placeholder in words');
      const unquoted = desc.replace(/"[^"]*"|“[^”]*”/g, ' ');
      if (modelInvoked && /\b(?:I|you|we)\s+(?:can|will|should|could|may)\b|\b(?:I|you|we)['’]ll\b/i.test(unquoted)) add('description', s.rel, 1, 'warn', 'description is not in the third person ("I can", "you can")');
      if (isPlaybook) {
        const meta = fm.metadata && typeof fm.metadata === 'object' ? fm.metadata : {};
        // Plan 085 D12: the eos-* keys are optional. A tool reads two of them: eos-main-tier (tools/eval/tiers.mjs and
        // tools/hooks/tier-check.mjs; absent means no tier is declared) and eos-maturity (tools/install-skill.mjs; absent means
        // draft). No tool reads eos-kind, eos-version, eos-origin, eos-owner, eos-review-by or eos-bindings from a skill.
        if ('eos-kind' in meta && !['playbook', 'skill'].includes(meta['eos-kind'])) add('frontmatter', s.rel, 1, 'warn', 'metadata.eos-kind is not "playbook" or "skill"');
        if ('eos-maturity' in meta && !['draft', 'experimental', 'validated', 'stable'].includes(meta['eos-maturity'])) add('frontmatter', s.rel, 1, 'warn', 'metadata.eos-maturity is not draft, experimental, validated or stable (tools/install-skill.mjs reads it)');
        if ('eos-main-tier' in meta && !['deep', 'balanced', 'light'].includes(meta['eos-main-tier'])) add('frontmatter', s.rel, 1, 'warn', 'metadata.eos-main-tier is not deep, balanced or light (tools/eval/tiers.mjs reads it)');
      }
    }
    // LC-03: the spec's line limit and our token budget for the body; both warn.
    const bodyTokens = tokens(s.lines.slice(s.fm[1] ? s.fm[1] + 1 : 0).join('\n'));
    const cap = BODY_CAP[isPlaybook ? 'playbook' : 'skill'];
    const over = [];
    if (s.lines.length > 500) over.push(`${s.lines.length} lines, over 500`);
    if (bodyTokens > cap) over.push(`body about ${fmt(bodyTokens)} tokens, over ${fmt(cap)}`);
    if (over.length) add('skill-size', s.rel, 1, 'warn', `${over.join('; ')} (LC-03); move detail to references/ read on its Know-how condition`);

    // Pointers inside the bundle.
    const bundleFiles = new Set();
    for (const sub of ['references', 'assets']) if (exists(path.join(bundle, sub))) walk(path.join(bundle, sub), bundleFiles, root, true);
    const texts = [s.abs, ...[...bundleFiles].filter((f) => /\.(md|ya?ml|json|txt)$/.test(f))];
    const pointers = [];
    const shared = sharedFor(s.abs);
    for (const from of texts) {
      const fd = from === s.abs ? s : (docOf(from) ?? { lines: fs.readFileSync(from, 'utf8').split(/\r?\n/), rel: rel(root, from) });
      fd.lines.forEach((l, i) => {
        for (const m of l.matchAll(/(?<![\w/.-])((?:references|assets)\/[\w.\/<>{}-]*[\w>}])/g)) pointers.push({ p: m[1], from, line: i + 1, text: l, tableWhen: tableWhen(fd.lines, i) });
        for (const m of l.matchAll(new RegExp(`playbooks/${name}/((?:references|assets)/[\\w./-]*\\w)`, 'g'))) pointers.push({ p: m[1], from, line: i + 1, text: l });
        if (shared) for (const m of l.matchAll(/(?:(?<![\w/.-])|playbooks\/_)shared\/([\w.<>{}-]*[\w>}])/g)) {
          if (!sharedPointers.has(shared)) sharedPointers.set(shared, []);
          sharedPointers.get(shared).push({ p: m[1], from, line: i + 1 });
        }
      });
    }
    const relFiles = [...bundleFiles].map((f) => path.relative(bundle, f).split(path.sep).join('/'));
    for (const ptr of pointers) {
      const re = pointerRe(ptr.p);
      if (!relFiles.some((f) => re.test(f))) add('pointer', rel(root, ptr.from), ptr.line, 'error', `missing: \`${ptr.p}\` has no file in the bundle`);
      if (ptr.from === s.abs && ptr.p.startsWith('references/') && !STEP.test(ptr.text) && !ptr.tableWhen && !(/\b(read|load|open)\b/i.test(ptr.text) && /\b(when|before|at|after|first|once|only|if|while|during)\b/i.test(ptr.text))) {
        add('read-when', s.rel, ptr.line, 'warn', `the pointer to \`${ptr.p}\` does not say when to read it`);
      }
    }
    for (const f of relFiles) {
      const by = pointers.filter((ptr) => pointerRe(ptr.p).test(f) && path.resolve(ptr.from) !== path.join(bundle, f));
      const fr = `${rel(root, bundle)}/${f}`;
      if (!by.length) add('pointer', fr, 1, 'error', 'orphan: no pointer in SKILL.md or the bundle names it');
      else if (f.startsWith('references/') && !by.some((ptr) => ptr.from === s.abs)) add('pointer', fr, 1, 'warn', `nested: pointed to only from ${rel(root, by[0].from)}, not from SKILL.md`);
      if (f.startsWith('references/') && f.endsWith('.md') && !readWhen(path.join(bundle, f))) add('read-when', fr, 1, 'warn', 'no "Read when ..." line in the first lines');
    }

    // S0 load.
    // The start load (plan 086 S2): words, with the bytes / 4 token estimate beside; independent of any `## S0` heading. Paths a
    // `## S0` section writes still count (older skills), with the Know-how reads that name a start and the second hop through
    // s0-start.md; the reads a tool or step triggers are a separate figure from tools/playbooks/start-reads.json.
    if (isPlaybook && startLoadMod) {
      const start = s.lines.findIndex((l) => /^## S0\b/.test(l));
      const extraStart = [];
      if (start >= 0) {
        let end = s.lines.findIndex((l, i) => i > start && /^## /.test(l)); if (end < 0) end = s.lines.length;
        for (const l of s.lines.slice(start, end)) {
          for (const m of l.matchAll(/(?<![\w/.-])((?:references|assets)\/[\w./-]*\w|shared\/[\w.-]*\w)/g)) {
            const abs = m[1].startsWith('shared/') ? (shared ? path.join(shared, m[1].slice(7)) : null) : path.join(bundle, m[1]);
            if (abs && exists(abs)) extraStart.push({ rel: m[1], section: null });
          }
        }
      }
      const r = startLoadMod.startLoad({ bundle, shared, root, extraStart, triggered: startLoadMod.triggeredList(root, name) });
      const list = (x) => x.parts.map((p) => `${p.label} ${fmt(p.words)}`).join('; ');
      const line = Math.max(start, s.lines.findIndex((l) => /^## Know-how\s*$/i.test(l))) + 1 || 1;
      add('s0-load', s.rel, line, r.start.tokens > s0Cap ? 'warn' : 'info',
        `S0 load ${fmt(r.start.words)} words (estimate ${fmt(r.start.tokens)} tokens, bytes/4; words: ${list(r.start)}), cap ${fmt(s0Cap)} tokens` +
        (r.triggered ? `; triggered reads ${fmt(r.triggered.words)} words (estimate ${fmt(r.triggered.tokens)} tokens: ${list(r.triggered)})` : ''));
    }
  }

  // Shared files.
  for (const sd of sharedDirs) {
    if (!exists(sd)) continue;
    const sharedFiles = fs.readdirSync(sd).filter((f) => f !== CHROMIUM_LOG && fs.statSync(path.join(sd, f)).isFile());
    const ptrs = sharedPointers.get(sd) ?? [];
    for (const f of sharedFiles) {
      const text = fs.readFileSync(path.join(sd, f), 'utf8');
      for (const m of text.matchAll(/(?:(?<![\w/.-])|playbooks\/_)shared\/([\w.<>{}-]*[\w>}])/g)) if (m[1] !== f) ptrs.push({ p: m[1], from: path.join(sd, f), line: lineOf(text, m.index) });
    }
    for (const ptr of ptrs) if (!sharedFiles.some((f) => pointerRe(ptr.p).test(f))) add('pointer', rel(root, ptr.from), ptr.line, 'error', `missing: \`shared/${ptr.p}\` has no file in _shared/`);
    for (const f of sharedFiles) {
      const fr = rel(root, path.join(sd, f));
      if (f !== 'INDEX.md' && !ptrs.some((ptr) => pointerRe(ptr.p).test(f) && path.resolve(ptr.from) !== path.join(sd, f))) add('pointer', fr, 1, 'error', 'orphan: no playbook or shared file names it');
      if (f.endsWith('.md') && !readWhen(path.join(sd, f))) add('read-when', fr, 1, 'warn', 'no "Read when ..." line in the first lines');
    }
  }

  // Run-contract sections: the core plus the shared files that declare "Part of the run contract: §n, ...".
  for (const sd of sharedDirs) {
    const core = path.join(sd, 'run-contract.md');
    if (!exists(core)) continue;
    const read = (abs) => fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n');
    const heads = (text) => new Set([...text.matchAll(/^#{2,3} (\d+[a-z]?)\. /gm)].map((m) => m[1]));
    const coreHeads = heads(read(core));
    const sections = new Map([...coreHeads].map((n) => [n, 'run-contract.md']));
    const contractFiles = new Set([core]);
    for (const f of fs.readdirSync(sd).filter((x) => x.endsWith('.md') && x !== 'run-contract.md')) {
      const text = read(path.join(sd, f));
      const lines = text.split('\n');
      const i = lines.slice(0, 8).findIndex((l) => /^Part of the run contract:/.test(l));
      if (i < 0) continue;
      contractFiles.add(path.join(sd, f));
      const h = heads(text);
      for (const m of lines[i].replace(/^Part of the run contract:/, '').split(/\.(?:\s|$)/)[0].matchAll(/§(\d+[a-z]?)/g)) {
        if (coreHeads.has(m[1])) add('contract-ref', rel(root, path.join(sd, f)), i + 1, 'error', `§${m[1]} is declared here and is also a heading of run-contract.md; a section lives in one file`);
        else if (h.has(m[1])) sections.set(m[1], f);
        else add('contract-ref', rel(root, path.join(sd, f)), i + 1, 'error', `§${m[1]} is declared but has no "## ${m[1]}." or "### ${m[1]}." heading here`);
      }
    }
    const playbookDirs = fs.readdirSync(path.dirname(sd)).map((x) => path.join(path.dirname(sd), x)).filter((x) => exists(path.join(x, 'SKILL.md')));
    const mdFiles = [];
    const collect = (dir) => { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) collect(p); else if (/\.(?:md|ya?ml)$/.test(e.name)) mdFiles.push(p); } };
    for (const d of [...playbookDirs, sd]) collect(d);
    for (const abs of mdFiles.sort()) {
      const inContract = contractFiles.has(abs);
      let fence = false;
      read(abs).split('\n').forEach((line, i) => {
        if (/^\s*(```|~~~)/.test(line)) { fence = !fence; return; }
        if (fence || /^Part of the run contract:/.test(line)) return;
        const cited = [];
        for (const m of line.matchAll(/(?:\b[Cc]ontract|run-contract(?:\.md)?`?)\s+((?:§\d+[a-z]?(?:\s*,\s*|\s+and\s+|\s+or\s+)?)+)/g)) for (const n of m[1].matchAll(/§(\d+[a-z]?)/g)) cited.push(n[1]);
        if (inContract) {
          for (const m of line.matchAll(/§(\d+[a-z]?)/g)) {
            const before = line.slice(0, m.index);
            if (/(?:\.md`?|\.md\]\([^)]*\)|[\w-]+-[\w-]+|\b[A-Za-z][\w-]*\.(?:mjs|yaml))\s*$/.test(before) && !/(?:[Cc]ontract|run-contract(?:\.md)?`?)\s*$/.test(before)) continue;
            if (/\b(?:dod|outward|exceptions|ac-verify|merged-subject|estimating|final-message|review-brief)(?:\.md)?`?\s*$/.test(before)) continue;
            cited.push(m[1]);
          }
        }
        for (const n of new Set(cited)) if (!sections.has(n)) add('contract-ref', rel(root, abs), i + 1, 'error', `contract §${n} is neither a heading of run-contract.md nor of a shared file that declares it ("Part of the run contract: §${n}")`);
      });
    }
  }

  // M-13 duplicate sentences.
  const sentences = new Map();
  for (const d of docs) {
    if (/^example-/.test(path.basename(d.abs))) continue;
    if (path.basename(d.abs) === 'INDEX.md') continue; // an index repeats its entries' load lines by design (plan 070) // a filled example repeats its template by design
    d.lines.forEach((line, i) => {
      if (d.code[i] || d.inFm(i) || /^\s*\|?\s*:?-{3,}/.test(line)) return;
      if (/^\s*\|/.test(line) && /^\s*\|?\s*:?-{3,}/.test(d.lines[i + 1] ?? '')) return; // table header row
      const links = new Set();
      for (const m of line.matchAll(LINK)) { const p = m[1].split('#')[0]; if (p && !/^[a-z]+:/i.test(p)) links.add(rel(root, path.resolve(path.dirname(d.abs), p))); }
      const body = line.replace(/^\s*(?:>\s*)*(?:[-*+]\s+|\d+\.\s+)?/, '').replace(/\|/g, ' ')
        .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').replace(/\s+/g, ' ');
      for (const sentence of body.split(/(?<=[.;!?])\s+/)) {
        const n = sentence.trim().toLowerCase();
        if (n.length < 60) continue;
        if (!sentences.has(n)) sentences.set(n, []);
        sentences.get(n).push({ file: d.rel, line: i + 1, links });
      }
    });
  }
  const dupSeen = new Set();
  for (const [n, occ] of sentences) {
    if (new Set(occ.map((o) => o.file)).size < 2) continue;
    const files = new Set(occ.map((o) => o.file));
    const kept = occ.filter((o) => ![...o.links].some((l) => l !== o.file && files.has(l)));
    if (new Set(kept.map((o) => o.file)).size < 2) continue;
    const first = kept[0];
    for (const o of kept) {
      if (o.file === first.file || dupSeen.has(`${o.file}:${o.line}`)) continue;
      dupSeen.add(`${o.file}:${o.line}`);
      add('dup-sentence', o.file, o.line, 'warn', `sentence also in ${first.file}:${first.line}; keep one and link it (R-SSOT-01): "${n.slice(0, 60)}..."`);
    }
  }

  // LC-25..LC-27 (plan 005): the files of skill bundles and shared folders.
  const bundles = [...skills.map((s) => path.dirname(s.abs)), ...[...sharedDirs].filter(exists)];
  const inBundle = (abs) => bundles.some((b) => abs.startsWith(b + path.sep));
  const YEAR = '(?:19|20)\\d{2}';
  const UNIT = '(?!\\s*(?:lines?|tokens?|characters?|chars?|bytes?|words?|files?|items?|ms|seconds?|minutes?|kb|mb)\\b)';
  const DATE = new RegExp(`\\b(?:before|after|until|since|as of)\\s+(?:${YEAR}-\\d{2}(?:-\\d{2})?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?\\s+(?:\\d{1,2},?\\s+)?${YEAR}\\b|${YEAR}\\b${UNIT})`, 'i');
  const BACKSLASH = /(?:^|[\s`"'(=])((?:[A-Za-z]:|\$[\w:]+|%\w+%|[\w.~-]+)(?:\\[\w.$%~-]+)+)/g;
  // LC-25 also covers docs/ and rules/ (slice 8): agents read them whole, like references.
  for (const d of docs.filter((x) => !inBundle(x.abs) && /^(docs|rules)\//.test(x.rel) && x.lines.length > 100)) {
    const head = d.lines.slice(0, 25);
    const toc = head.some((l) => /^#{1,6}\s+(?:contents|table of contents|on this page|index)\b/i.test(l))
      || head.filter((l) => /^\s*(?:[-*]|\d+\.)\s*\[[^\]]+\]\(#[^)]+\)/.test(l)).length >= 3;
    if (!toc) add('ref-contents', d.rel, 1, 'warn', `${d.lines.length} lines and no table of contents in the first 25 lines (LC-25)`);
  }
  for (const d of docs.filter((x) => inBundle(x.abs))) {
    const base = path.basename(d.abs);
    const example = /^example-/.test(base);
    if (base !== 'SKILL.md' && !d.rel.split('/').includes('assets') && d.lines.length > 100) {
      const head = d.lines.slice(0, 25);
      const toc = head.some((l) => /^#{1,6}\s+(?:contents|table of contents|on this page|index)\b/i.test(l))
        || head.filter((l) => /^\s*(?:[-*]|\d+\.)\s*\[[^\]]+\]\(#[^)]+\)/.test(l)).length >= 3;
      if (!toc) add('ref-contents', d.rel, 1, 'warn', `${d.lines.length} lines and no table of contents in the first 25 lines (LC-25)`);
    }
    let old = 0; // heading level of an open "Old patterns" section, 0 when none
    d.lines.forEach((line, i) => {
      const h = !d.code[i] && /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) { // a nested "Old patterns" heading keeps the outer section open
        const lvl = h[1].length;
        if (/old patterns/i.test(h[2])) { if (!old || lvl < old) old = lvl; } else if (old && lvl <= old) old = 0;
      }
      for (const m of line.matchAll(BACKSLASH)) {
        const segs = m[1].split('\\');
        if (/^[A-Za-z]:$/.test(segs[0]) || segs.slice(1).some((x) => /^[_*]/.test(x))) continue; // machine-path reports drives; \_ is a Markdown escape
        const pathy = /^(?:\$[\w:]+|%\w+%)$/.test(segs[0]) || /[\w-]\.\w{1,5}$/.test(segs.at(-1)) || segs.length > 2;
        if (pathy && segs.slice(1).every((x) => x.length >= 2)) { add('path-sep', d.rel, i + 1, 'warn', 'backslash path; use forward slashes (LC-26)'); break; }
      }
      if (!d.inFm(i) && !d.code[i] && !old && !example && DATE.test(stripCode(line))) add('date-bound', d.rel, i + 1, 'warn', 'instruction bound to a date; state the current behaviour and move legacy text under "Old patterns" (LC-27)');
    });
  }

  // M-16 ADR status against the decisions index and every INDEX row.
  const adrs = docs.filter((d) => /(^|\/)decisions\/ADR-\d{4}[^/]*\.md$/.test(d.rel));
  const status = new Map();
  for (const a of adrs) {
    const line = a.lines.slice(0, 15).map((l) => l.replace(/\*/g, '')).find((l) => /^\s*Status:/i.test(l));
    const st = line ? /^\s*Status:\s*([A-Za-z-]+)/i.exec(line)?.[1]?.toLowerCase() : undefined;
    status.set(a.abs, st);
    if (!st) add('adr-status', a.rel, 1, 'error', 'no "Status:" line in the first 15 lines');
    else if (!['proposed', 'accepted', 'superseded', 'deprecated', 'rejected'].includes(st)) add('adr-status', a.rel, 1, 'error', `status "${st}" is not proposed, accepted, superseded, deprecated or rejected`);
    const index = path.join(path.dirname(a.abs), 'INDEX.md');
    if (exists(index)) {
      const listed = (docOf(index)?.lines ?? []).some((l) => [...l.matchAll(LINK)].some((m) => path.resolve(path.dirname(index), m[1].split('#')[0]) === a.abs));
      if (!listed) add('adr-status', a.rel, 1, 'error', `not listed in ${rel(root, index)}`);
    }
  }
  for (const d of docs.filter((x) => path.basename(x.abs) === 'INDEX.md')) {
    d.lines.forEach((l, i) => {
      if (!/\b(canonical|accepted|decided|in force)\b/i.test(l)) return;
      for (const m of l.matchAll(LINK)) {
        const abs = path.resolve(path.dirname(d.abs), m[1].split('#')[0]);
        if (status.get(abs) === 'proposed') add('adr-status', d.rel, i + 1, 'warn', `the row calls ${path.basename(abs, '.md').slice(0, 8)} decided or canonical while its Status is proposed`);
      }
    });
  }

  // Plan 070: folder indexes (tools/index/build.mjs). A folder below an indexed folder needs its own index; a generated
  // one must match the generator; a curated one must link each direct child.
  const indexScopes = INDEX_SCOPES.filter((s) => exists(path.join(root, s)) && [...inScope].some((f) => f.startsWith(`${s}/`)));
  if (indexScopes.length) {
    for (const i of planTree({ root, scopes: indexScopes }).indexes) {
      const dir = path.dirname(i.abs);
      if (i.missing) { if (exists(path.join(path.dirname(dir), 'INDEX.md')) && !indexScopes.some((s) => path.resolve(root, s) === dir)) add('index', i.rel, 1, 'error', 'missing; run node tools/index/build.mjs'); }
      else if (i.curated) { if (i.missed.length) add('index', i.rel, 1, 'error', `curated index does not link ${i.missed.join(', ')}; add a row, or put the index markers where a generated list should go`); }
      else if (i.stale) add('index', i.rel, 1, 'error', 'stale; run node tools/index/build.mjs');
    }
  }

  // M-17 docs reachable from another file (only when the docs router is in scope).
  if (inScope.has('docs/INDEX.md')) {
    for (const d of docs) if (d.rel.startsWith('docs/') && path.basename(d.abs) !== 'INDEX.md' && !inbound.has(d.abs)) add('index-orphan', d.rel, 1, 'warn', 'no file in scope links to it; add an INDEX row or archive it');
  }

  // M-09 registered terms through the hook script.
  if (terms === false) notes.term = 'skipped: --no-terms';
  else {
    const script = termCheck ?? path.join(root, 'tools', 'hooks', 'term-check.mjs');
    if (!exists(script)) notes.term = 'skipped: no tools/hooks/term-check.mjs';
    else {
      const r = spawnSync(process.execPath, [script, '--repo', root], { cwd: root, encoding: 'utf8', timeout: 60000, windowsHide: true });
      const errLines = (r.stderr ?? '').split(/\r?\n/).filter(Boolean);
      if (r.status === 0 || r.status === 1) {
        for (const l of errLines) {
          const m = /^term-check: (.+?):(\d+): registered (\S+)/.exec(l);
          if (m && inScope.has(m[1].split(path.sep).join('/'))) add('term', m[1], Number(m[2]), 'error', `registered ${m[3]} term (value and project withheld; move the text to the Vault)`);
        }
        notes.term = `ran (tracked files only): exit ${r.status}`;
      } else {
        const why = (errLines[0] ?? '').replace(/^term-check:\s*/, '').slice(0, 120);
        add('term', '.', 0, 'warn', `term check failed closed (exit ${r.status ?? 'timeout'}): ${why}`);
        notes.term = 'failed closed';
      }
    }
  }

  // Plan 075 slice 10b: tool and vendor terms, a second machine-local list (Core names none). One term per line, `#` comments,
  // `allow<TAB><path glob>` rows for the adapter files that keep such words by design. Findings only, never an error; the
  // value is withheld, as the registered terms' is.
  if (toolTerms === false || (terms === false && toolTerms === undefined)) notes.toolTerms = 'skipped: --no-terms';
  else {
    const listFile = toolTerms ?? toolTermsFile(root);
    if (!listFile || !exists(listFile)) notes.toolTerms = 'skipped: no machine-local tool-term list';
    else {
      const rows = fs.readFileSync(listFile, 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#'));
      const globs = [...ADAPTER_GLOBS, ...RECORD_GLOBS, ...rows.filter((l) => l.startsWith('allow\t')).map((l) => l.split('\t')[1].trim())].map(globRe);
      const words = rows.filter((l) => !l.startsWith('allow\t')).map((l) => l.trim().toLowerCase()).filter(Boolean);
      const hit = words.map((w) => new RegExp(`(^|[^a-z0-9])${escapeRe(w)}($|[^a-z0-9])`));
      // The documents in scope, and the agents, rules and tools (code and tests) of Core, which the check reads for these terms too.
      const code = [];
      const walkCode = (dir) => { for (const e of fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : []) {
        if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walkCode(p); else {
          const rel = path.relative(root, p).split(path.sep).join('/');
          // code, text, and under tools/ the fixture data (a copy of a machine list is vendor words too)
          if (/\.(mjs|md)$/.test(e.name) || (rel.startsWith('tools/') && /\.(txt|json)$/.test(e.name))) code.push({ abs: p, rel });
        }
      } };
      for (const sub of ['tools', 'agents', 'rules']) walkCode(path.join(root, sub));
      const seen = new Set();
      for (const d of [...docs, ...code]) {
        if (seen.has(d.rel)) continue; seen.add(d.rel);
        if (globs.some((g) => g.test(d.rel))) continue;
        fs.readFileSync(d.abs, 'utf8').split(/\r?\n/).forEach((text, i) => {
          if (hit.some((re) => re.test(text.toLowerCase()))) add('tool-term', d.rel, i + 1, 'info', 'a machine-local tool or vendor term (value withheld): word it generically, or keep it in an adapter file');
        });
      }
      notes.toolTerms = `ran: ${words.length} term(s), ${globs.length} allowed path(s)`;
    }
  }

  // Allowlist: answered false positives, one per line: check<TAB>file[<TAB>text the message contains].
  const allowFile = allow ?? path.join(root, 'tools', 'doc-audit', 'allow.tsv');
  const allowRows = exists(allowFile) ? fs.readFileSync(allowFile, 'utf8').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.split('\t')) : [];
  const before = findings.length;
  const answered = findings.filter((f) => !allowRows.some(([c, file, text]) => c === f.check && file === f.file && (!text || f.message.includes(text))));
  const allowedCount = before - answered.length;
  const kept = answered.filter((f) => !only || only(f.file)); // --staged: files outside the staged bundles are context, never reported
  findings.length = 0; findings.push(...kept);
  findings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.check.localeCompare(b.check));
  const bySeverity = { error: 0, warn: 0, info: 0 };
  const byCheck = {};
  for (const f of findings) { bySeverity[f.severity]++; byCheck[f.check] = (byCheck[f.check] ?? 0) + 1; }
  return { findings, summary: { files: docs.length, findings: findings.length, bySeverity, byCheck, term: notes.term, toolTerms: notes.toolTerms, allowed: allowedCount, ...(notes['rule-id'] ? { ruleIds: notes['rule-id'] } : {}) } };
}

/** A table row's pointer says when through a read or load column header, or through the sentence that introduces the table. */
function tableWhen(lines, i) {
  if (!/^\s*\|/.test(lines[i])) return false;
  let h = i;
  while (h > 0 && /^\s*\|/.test(lines[h - 1])) h--;
  if (/\b(read|load)\b/i.test(lines[h])) return true;
  let k = h - 1;
  while (k >= 0 && !lines[k].trim()) k--;
  const intro = k >= 0 ? lines[k] : '';
  return /\b(read|load|open)\b/i.test(intro) && /\b(when|before|at|after|first|once|only|if|while|during)\b/i.test(intro);
}

function readWhen(abs) {
  const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/).slice(0, 8).filter((l) => !/^#/.test(l));
  return lines.some((l) => /\b(read|load|open)s?\b[^.]{0,80}?\b(when|before|at|after|first|once|only|if|while|during)\b/i.test(l));
}
const lineOf = (text, index) => text.slice(0, index).split('\n').length;

export class UsageError extends Error {}

function main(argv) {
  const opts = { inputs: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--root') opts.root = argv[++i];
    else if (a === '--out') opts.out = argv[++i];
    else if (a === '--no-terms') opts.terms = false;
    else if (a === '--tool-terms') opts.toolTerms = argv[++i];
    else if (a === '--term-check') opts.termCheck = argv[++i];
    else if (a === '--allow') opts.allow = argv[++i];
    else if (a === '--s0-cap') opts.s0Cap = Number(argv[++i]);
    else if (a === '--staged') opts.staged = true;
    else if (a === '--list-checks') { for (const c of CHECKS) process.stdout.write(`${c.id}\t${c.audit}\t${c.severity}\t${c.pass}\n`); return 0; }
    else if (a === '--help' || a === '-h') { process.stdout.write(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 8).join('\n') + '\n'); return 0; }
    else if (a.startsWith('--')) { process.stderr.write(`doc-audit: unknown option ${a}\n`); return 2; }
    else opts.inputs.push(a);
  }
  if (opts.staged) { // the pre-commit mode: staged .md files of the default scope; it reads working-tree content
    const root = path.resolve(opts.root ?? process.cwd());
    const g = spawnSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMRD', '--relative', '-z'], { cwd: root, encoding: 'utf8', windowsHide: true });
    if (g.status !== 0) { process.stderr.write(`doc-audit: git diff --cached failed: ${(g.stderr ?? '').trim().slice(0, 120)}\n`); return 2; }
    const names = g.stdout.split('\0').filter((f) => f.endsWith('.md') && /^(rules\/|playbooks\/|docs\/(?!archive\/)|README\.md$)/.test(f));
    const list = names.filter((f) => exists(path.join(root, f)));
    // A staged playbook path, deleted ones included, puts its whole bundle (and _shared/) under report: pointers break across files.
    const pb = names.filter((f) => f.startsWith('playbooks/'));
    if (!list.length && !pb.length) { process.stdout.write('doc-audit: no staged Markdown file in scope\n'); return 0; }
    const bundles = new Set(pb.map((f) => `${f.split('/').slice(0, 2).join('/')}/`));
    if (pb.length) bundles.add('playbooks/_shared/');
    const staged = new Set(list);
    const stagedDirs = names.map((f) => path.posix.dirname(f)); // deleted files included: a deletion makes its index stale
    const indexOfStaged = (file) => file.endsWith('INDEX.md') && stagedDirs.some((d) => d === path.posix.dirname(file) || path.posix.dirname(d) === path.posix.dirname(file));
    opts.only = (file) => staged.has(file) || [...bundles].some((b) => file.startsWith(b)) || indexOfStaged(file);
    opts.inputs.push(...(pb.length ? ['playbooks', ...list.filter((f) => !f.startsWith('playbooks/'))] : list));
  }
  let r;
  try { r = audit(opts); } catch (e) { if (e instanceof UsageError) { process.stderr.write(`doc-audit: ${e.message}\n`); return 2; } throw e; }
  const jsonl = r.findings.map((f) => JSON.stringify(f)).concat(JSON.stringify({ summary: r.summary })).join('\n') + '\n';
  const s = r.summary.bySeverity;
  if (opts.out) {
    fs.mkdirSync(path.dirname(path.resolve(opts.out)), { recursive: true });
    fs.writeFileSync(opts.out, jsonl);
    process.stdout.write(`doc-audit: ${r.summary.files} files, ${s.error} error, ${s.warn} warn, ${s.info} info; term: ${r.summary.term}\n`);
  } else process.stdout.write(jsonl);
  return s.error ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) process.exitCode = main(process.argv.slice(2));
