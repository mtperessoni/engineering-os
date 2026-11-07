// Memory archive (slice 0.7): COPY the per-ticket memory notes of a project from its harness memory folder to
// <vault>/projects/<id>/archive/memory/, redact plaintext credentials in the copies, list the source notes that hold one,
// scan the archive with gitleaks, and write the proposed trimmed index. It never moves, deletes or edits a source file
// and never touches the real MEMORY.md. Node >= 24, no dependencies.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tokensOf } from '../baseline/baseline.mjs';

export const INDEX_FILES = new Set(['MEMORY.md', 'MEMORY-archive.md']);
const KINDS = ['feedback', 'reference', 'user', 'project'];
export const kindOf = (name) => KINDS.find((k) => name.startsWith(`${k}_`)) || 'other';

/** Numeric ticket-like tokens of a note name: 3-5 digits, never a year. A project note with one is a per-ticket note. */
export function ticketTokens(name) {
  return name.replace(/\.md$/, '').split('_').filter((t) => /^\d{3,5}$/.test(t) && !/^20[12]\d$/.test(t));
}
export const isPerTicket = (name) => kindOf(name) === 'project' && ticketTokens(name).length > 0;

/** Active: edited within `activeDays`, or named after a ticket that still has an unmerged or dirty worktree. */
export function isActive({ name, mtimeMs }, { now, activeDays = 14, activeTokens = new Set() }) {
  if (now - mtimeMs <= activeDays * 86400000) return true;
  return ticketTokens(name).some((t) => activeTokens.has(t));
}

const ENV_NAME = /^[A-Z][A-Z0-9_]+$/;
const KEYWORD = /\b(password|passwd|pwd|senha|secret|api[_-]?key|token|credential)s?\b(["'`]?\s*(?:[:=]|=>|\bis\b)\s*["'`]?)([^\s"'`,;)<>\]]{6,})/gi;
const plausible = (v) => /\d/.test(v) && /[A-Za-z]/.test(v) && !/^[$%<[{]/.test(v) && !ENV_NAME.test(v) && !/^(process|env|read|os\.)/i.test(v);

/** Redact plaintext credentials. Returns the new text and a count per kind; values are never returned. */
export function redactText(text) {
  const kinds = {}; const bump = (k) => { kinds[k] = (kinds[k] || 0) + 1; };
  let out = text.replace(KEYWORD, (m, kw, mid, val) => { if (!plausible(val)) return m; bump('keyword-value'); return `${kw}${mid}[REDACTED]`; });
  out = out.replace(/(:\/\/[^\s:/@]+:)([^\s@/]{3,})(@)/g, (m, a, v, c) => { bump('url-credential'); return `${a}[REDACTED]${c}`; });
  out = out.replace(/\b(Bearer\s+)([A-Za-z0-9._~+/=-]{20,})/g, (m, a) => { bump('bearer'); return `${a}[REDACTED]`; });
  return { text: out, count: Object.values(kinds).reduce((a, b) => a + b, 0), kinds };
}

/** Pure: the index without the lines that point to archived notes; headings left empty go too. */
export function trimIndex(indexText, archived) {
  const lines = indexText.replace(/\r\n/g, '\n').split('\n'); const kept = [];
  for (const l of lines) {
    const m = l.match(/\]\(([^)]+\.md)\)/);
    if (m && archived.has(path.basename(m[1]))) continue;
    kept.push(l);
  }
  const out = [];
  for (let i = 0; i < kept.length; i++) {
    if (/^#{2,}\s/.test(kept[i])) {
      let j = i + 1; let content = false;
      while (j < kept.length && !/^#{1,}\s/.test(kept[j])) { if (kept[j].trim()) content = true; j++; }
      if (!content) { i = j - 1; continue; }
    }
    out.push(kept[i]);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').replace(/\n*$/, '\n');
}

/** Run gitleaks over a folder. Returns findings {file, line, secret}; the report file lives in the OS temp folder and is deleted. */
export function gitleaksScan(dir, gitleaks = process.env.GITLEAKS || 'gitleaks') {
  const report = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'eos-gl-')), 'r.json');
  try {
    const r = spawnSync(gitleaks, ['dir', dir, '--no-banner', '-r', report, '-f', 'json'], { encoding: 'utf8', timeout: 120000, windowsHide: true });
    if (r.error) throw new Error(`gitleaks is not runnable (${r.error.code || r.error.message}); install it and put it on the PATH, or pass --gitleaks`);
    if (r.status !== 0 && r.status !== 1) throw new Error(`gitleaks failed with status ${r.status}`);
    const j = fs.existsSync(report) ? JSON.parse(fs.readFileSync(report, 'utf8') || '[]') : [];
    return j.map((x) => ({ file: x.File, line: x.StartLine, secret: x.Secret, rule: x.RuleID }));
  } finally { fs.rmSync(path.dirname(report), { recursive: true, force: true }); }
}

/** Replace every finding's secret in its file; returns how many replacements were made. */
export function redactFindings(findings) {
  let n = 0; const byFile = new Map();
  for (const f of findings) { if (f.secret) byFile.set(f.file, [...(byFile.get(f.file) || []), f.secret]); }
  for (const [file, secrets] of byFile) {
    let t = fs.readFileSync(file, 'utf8');
    for (const s of new Set(secrets)) if (t.includes(s)) { t = t.split(s).join('[REDACTED]'); n++; }
    fs.writeFileSync(file, t);
  }
  return n;
}

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/** Archive one project. `scan` and `now` are injectable for tests. Never modifies the source folder. */
export function archiveProject({ id, memoryDir, vault, now = Date.now(), activeDays = 14, activeTokens = new Set(), scan = gitleaksScan, sensitivity = null }) {
  const out = path.join(vault, 'projects', id, 'archive', 'memory'); // plan 011
  const names = fs.readdirSync(memoryDir).filter((f) => f.endsWith('.md') && !INDEX_FILES.has(f)).sort();
  const rows = names.map((name) => {
    const st = fs.statSync(path.join(memoryDir, name));
    const kind = kindOf(name); const perTicket = isPerTicket(name); const active = isActive({ name, mtimeMs: st.mtimeMs }, { now, activeDays, activeTokens });
    return { name, kind, perTicket, active, archive: perTicket && !active, bytes: st.size, mtimeMs: st.mtimeMs };
  });
  fs.mkdirSync(out, { recursive: true });
  if (sensitivity) fs.writeFileSync(path.join(out, 'SENSITIVITY.txt'), `${sensitivity}: this archive keeps the project's sensitivity from project.yaml.${sensitivity === 'restricted' ? ' Restricted: local-only (plan D8); never tracked, never pushed, backed up only to an on-machine or offline encrypted target.' : ''}
`);
  // Source scan, read-only, over EVERY note (archived or not): the owner learns where a credential sits. Values are never kept.
  const sources = [];
  const note = (n, kinds) => { const e = sources.find((x) => x.note === n) || (sources.push({ note: n, count: 0, kinds: {}, archived: rows.find((r) => r.name === n)?.archive ?? false }), sources.at(-1)); for (const [k, v] of Object.entries(kinds)) { e.kinds[k] = (e.kinds[k] || 0) + v; e.count += v; } };
  for (const r of rows) { const red = redactText(fs.readFileSync(path.join(memoryDir, r.name), 'utf8')); if (red.count) note(r.name, red.kinds); }
  for (const f of scan(memoryDir)) note(path.basename(f.file), { gitleaks: 1 });
  for (const r of rows.filter((x) => x.archive)) {
    const src = path.join(memoryDir, r.name); const buf = fs.readFileSync(src);
    const red = redactText(buf.toString('utf8'));
    const dst = path.join(out, r.name); fs.writeFileSync(dst, red.text); fs.utimesSync(dst, new Date(r.mtimeMs), new Date(r.mtimeMs));
    r.sourceSha256 = sha(buf); r.redactions = red.count;
  }
  // gitleaks over the archive: redact what it finds in the copies, scan again, at most three passes.
  let passes = 0; let findings = scan(out);
  while (findings.length && passes < 3) { redactFindings(findings); for (const f of findings) { const r = rows.find((x) => x.name === path.basename(f.file)); if (r) r.redactions = (r.redactions || 0) + 1; } passes++; findings = scan(out); }
  const clean = findings.length === 0;
  const archived = new Set(rows.filter((r) => r.archive).map((r) => r.name));
  const idxFile = path.join(memoryDir, 'MEMORY.md');
  const index = fs.existsSync(idxFile) ? fs.readFileSync(idxFile, 'utf8') : '';
  const proposed = trimIndex(index, archived);
  const otherProject = new Set(rows.filter((r) => r.kind === 'project' && !r.archive && !r.active).map((r) => r.name));
  const proposedTight = trimIndex(proposed, otherProject);
  fs.writeFileSync(path.join(out, 'MEMORY.proposed.md'), proposed);
  const summary = {
    id, generated: new Date(now).toISOString(), activeDays, notes: rows.length,
    byKind: Object.fromEntries([...KINDS, 'other'].map((k) => [k, rows.filter((r) => r.kind === k).length])),
    perTicket: rows.filter((r) => r.perTicket).length, archived: archived.size, keptActive: rows.filter((r) => r.perTicket && r.active).length,
    otherProjectNotes: otherProject.size,
    indexTokens: { before: tokensOf(index.length), proposed: tokensOf(proposed.length), proposedIfOtherProjectNotesCut: tokensOf(proposedTight.length) },
    sourcesWithCredential: sources.length, redactions: rows.reduce((n, r) => n + (r.redactions || 0), 0), gitleaksPasses: passes + 1, gitleaksClean: clean,
  };
  fs.writeFileSync(path.join(out, 'archive-manifest.json'), JSON.stringify({ summary, notes: rows.map(({ mtimeMs, ...r }) => ({ ...r, modified: new Date(mtimeMs).toISOString().slice(0, 10) })) }, null, 1));
  fs.writeFileSync(path.join(out, 'CREDENTIALS-SOURCES.md'), sources.length
    ? `# Source notes that hold a plaintext credential or key\n\nThe sources were not changed: rotate or remove the value in them yourself. Archived copies are redacted. A note that is not archived (feedback, reference, active) stays as it is, so the source is the only copy. Counts only; no value is recorded.\n\n${sources.map((s) => `- \`${path.join(memoryDir, s.note)}\`: ${s.count} (${Object.entries(s.kinds).map(([k, v]) => `${k} ${v}`).join(', ')}); ${s.archived ? 'the archived copy is redacted' : 'not archived'}`).join('\n')}\n`
    : '# Source notes that hold a plaintext credential or key\n\nNone found by the patterns and by gitleaks.\n');
  return { summary, rows, sources, out, clean };
}

async function main() {
  const { loadEnv } = await import('./diet.mjs');
  const a = Object.fromEntries(process.argv.slice(2).map((x, i, all) => x.startsWith('--') ? [x.slice(2), all[i + 1]] : null).filter(Boolean));
  const env = loadEnv(a); const gl = a.gitleaks || process.env.GITLEAKS || 'gitleaks';
  const { mainCheckout } = await import('./diet.mjs'); const { encodeDir } = await import('./harness-check.mjs');
  const folders = fs.readdirSync(env.claudeProjects);
  for (const id of (a.projects || 'a,b,c').split(',')) {
    const folder = folders.find((n) => n.toLowerCase() === encodeDir(mainCheckout(env.projects[id])).toLowerCase()); // the harness folder of the main checkout
    if (!folder) throw new Error(`no harness folder for the main checkout of project ${id}`);
    const dir = path.join(env.claudeProjects, folder, 'memory');
    let tokens = new Set(); // ticket numbers of worktrees that stay: their notes are active
    try { tokens = new Set(JSON.parse(fs.readFileSync(path.join(env.vault, 'projects', id, 'worktree-removal.json'), 'utf8')).activeTokens || []); } catch { /* no list yet: only the age rule applies */ }
    const r = archiveProject({ id, memoryDir: dir, vault: env.vault, activeDays: Number(a.activeDays || 14), activeTokens: new Set([...tokens].map(String)), sensitivity: env.projects[id].sensitivity, scan: (d) => gitleaksScan(d, gl) });
    const s = r.summary;
    console.log(`${id}: notes ${s.notes}, per-ticket ${s.perTicket} (archived ${s.archived}, kept active ${s.keptActive}), credential sources ${s.sourcesWithCredential}, gitleaks ${s.gitleaksClean ? 'clean' : 'NOT CLEAN'}, index tokens ${s.indexTokens.before} -> ${s.indexTokens.proposed}`);
    if (!r.clean) process.exitCode = 1;
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(e.message); process.exit(1); });
