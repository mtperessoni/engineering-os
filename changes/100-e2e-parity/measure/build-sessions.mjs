// Plan 100 S1. Builds sessions.json for analyze.mjs: Claude Code sessions of the last N days, in the project folders the Vault runs come from,
// Plan 100 review: raw intermediates hold client text, so every relative path resolves in this folder, whose .gitignore covers them.
process.chdir(decodeURIComponent(new URL('.', import.meta.url).pathname).slice(process.platform === 'win32' ? 1 : 0));
// that invoked no playbook skill and made at least one e2e call (playwright test, the kit's run script, or a browser MCP tool).
// Read only on the Vault and on the transcript roots. Usage: node build-sessions.mjs [days=30] [vault projects dir]
// The project folders are: the transcript folders of every Vault run (any date) of the Vault projects that have a window-(a) run (runs.json),
// plus sibling worktree folders of the same repository (same repo token in the folder name, in a repo folder or an Orca workspace folder).
import fs from 'fs'; import path from 'path';
import { transcriptRoots } from './roots.mjs';
const days = +(process.argv[2] || 30);
const VAULT = (process.argv[3] || 'C:/Projects/eos-vault/projects').replace(/\\/g, '/');
const cutoff = Date.now() - days * 86400000;
const PLAYBOOKS = 'bug-resolution|feature-development|ticket-tester|product';
const norm = p => p.replace(/\\/g, '/');

// every main transcript: id -> { file, folder }
const sess = new Map();
for (const root of transcriptRoots()) for (const d of fs.readdirSync(root)) {
  const dir = path.join(root, d); let files; try { files = fs.readdirSync(dir); } catch { continue; }
  for (const f of files) if (/^[0-9a-f-]{36}\.jsonl$/.test(f)) {
    const p = norm(path.join(dir, f)), id = f.slice(0, -6);
    if (!sess.has(id) || fs.statSync(p).size > fs.statSync(sess.get(id).file).size) sess.set(id, { file: p, folder: d });
  }
}

// Vault runs of the projects that have window-(a) runs
const winRuns = fs.existsSync('runs.json') ? JSON.parse(fs.readFileSync('runs.json', 'utf8')) : [];
const projs = new Set(winRuns.map(r => r.proj));
if (!projs.size) { console.error('runs.json missing or empty: run build-runs.mjs first'); process.exit(2); }
const runSessions = new Set(), folders = new Set();
for (const proj of projs) {
  const tdir = `${VAULT}/${proj}/tickets`; if (!fs.existsSync(tdir)) continue;
  for (const tk of fs.readdirSync(tdir)) { const rdir = `${tdir}/${tk}/runs`; if (!fs.existsSync(rdir)) continue;
    for (const run of fs.readdirSync(rdir)) { const lf = `${rdir}/${run}/ledger.jsonl`; if (!fs.existsSync(lf)) continue;
      for (const line of fs.readFileSync(lf, 'utf8').split('\n')) { if (!line.trim()) continue; let x; try { x = JSON.parse(line); } catch { continue; }
        if (x.session) { runSessions.add(x.session); if (sess.has(x.session)) folders.add(sess.get(x.session).folder); } } } }
}
const tokens = new Set();
// A project folder is `<drive>--<root folder>-<repository>[-<worktree>]`; any root folder counts, none is named here.
for (const f of folders) { const m = f.match(/^[cC]--([A-Za-z0-9]+)-(.+)$/); if (m && !/orca-workspaces/i.test(f)) tokens.add(`${m[1]}-${m[2]}`.toLowerCase()); }
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const fam = [...tokens].map(tk => new RegExp(`^[cC]--${esc(tk)}(-|$)|orca-workspaces-${esc(tk.replace(/^[^-]+-/, ''))}-`, 'i'));
const inFamily = f => folders.has(f) || fam.some(re => re.test(f));

const PB_SKILL = new RegExp(`(^|:)(${PLAYBOOKS})$`);
const PB_CMD = new RegExp(`<command-name>/?([\\w-]+:)?(${PLAYBOOKS})</command-name>|^/([\\w-]+:)?(${PLAYBOOKS})\\b|Base directory for this skill:[^\\n]*[\\\\/](${PLAYBOOKS})\\b`);
const E2E_HINT = /playwright|scripts[\\/]+run\.|npm run run\b|mcp__(browser|playwright)__/;
const skipped = { outsideFamily: 0, old: 0, vaultRun: 0, playbook: 0, noE2eHint: 0 };
const out = [], folderCount = {};
for (const [id, s] of sess) {
  if (!inFamily(s.folder)) { skipped.outsideFamily++; continue; }
  const st = fs.statSync(s.file); if (st.mtimeMs < cutoff) { skipped.old++; continue; }
  if (runSessions.has(id)) { skipped.vaultRun++; continue; }
  const raw = fs.readFileSync(s.file, 'utf8');
  if (!E2E_HINT.test(raw)) { skipped.noE2eHint++; continue; }
  let first = null, last = null, playbook = false;
  for (const line of raw.split('\n')) { if (!line) continue;
    if (!playbook && (line.includes('"name":"Skill"') || line.includes('command-name') || line.includes('"type":"user"') || line.includes('Base directory for this skill'))) {
      let j; try { j = JSON.parse(line); } catch { j = null; }
      if (j) { const c = j.message?.content;
        if (Array.isArray(c)) for (const b of c) {
          if (b.type === 'tool_use' && b.name === 'Skill' && PB_SKILL.test(String(b.input?.skill || ''))) playbook = true;
          else if (j.type === 'user' && b.type === 'text' && PB_CMD.test(b.text || '')) playbook = true;
        } else if (typeof c === 'string' && j.type === 'user' && PB_CMD.test(c.trim())) playbook = true; }
    }
    const m = line.match(/"timestamp":"([^"]+)"/); if (m) { const t = Date.parse(m[1]); if (!isNaN(t)) { if (first === null) first = t; last = t; } }
  }
  if (playbook) { skipped.playbook++; continue; }
  if (first === null) continue;
  out.push({ noLedger: true, dir: null, proj: 'session', tk: id.slice(0, 8), run: 'none', start: first, end: last, sessions: [id], mains: [s.file] });
  folderCount[s.folder] = (folderCount[s.folder] || 0) + 1;
}
fs.writeFileSync('sessions.json', JSON.stringify(out, null, 1));
console.log(`vault projects ${projs.size}; folders ${folders.size}; family size ${[...new Set([...sess.values()].map(x => x.folder))].filter(inFamily).length}; candidate sessions ${out.length}`, JSON.stringify(skipped));
