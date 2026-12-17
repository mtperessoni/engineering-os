// Plan 100 S1 (adapted from plan 088 S1). Builds runs.json for analyze.mjs: every playbook run whose ledger starts in the window, with its session transcripts.
// Plan 100 review: raw intermediates hold client text, so every relative path resolves in this folder, whose .gitignore covers them.
process.chdir(decodeURIComponent(new URL('.', import.meta.url).pathname).slice(process.platform === 'win32' ? 1 : 0));
// Read only, on the Vault and on the transcript roots (~/.claude/projects and the Orca Claude profiles). Usage: node build-runs.mjs <from YYYY-MM-DD> <to YYYY-MM-DD> [vault projects dir]
import fs from 'fs'; import path from 'path';
import { transcriptRoots } from './roots.mjs';
const [from, to, vaultArg] = process.argv.slice(2);
if (!from || !to) { console.error('usage: node build-runs.mjs <from> <to> [vaultProjectsDir]'); process.exit(2); }
const VAULT = (vaultArg || 'C:/Projects/eos-vault/projects').replace(/\\/g, '/');
const t0 = Date.parse(from + 'T00:00:00Z'), t1 = Date.parse(to + 'T23:59:59Z');

// session id -> main transcript path (largest file wins when a session sits in two roots)
const mainOf = new Map();
for (const root of transcriptRoots()) for (const d of fs.readdirSync(root)) {
  const dir = path.join(root, d); let files; try { files = fs.readdirSync(dir); } catch { continue; }
  for (const f of files) if (/^[0-9a-f-]{36}\.jsonl$/.test(f)) {
    const p = path.join(dir, f).replace(/\\/g, '/'), id = f.slice(0, -6);
    if (!mainOf.has(id) || fs.statSync(p).size > fs.statSync(mainOf.get(id)).size) mainOf.set(id, p);
  }
}

const runs = []; const skipped = { noLedger: 0, outside: 0, noTranscript: 0 };
for (const proj of fs.readdirSync(VAULT)) {
  const tdir = `${VAULT}/${proj}/tickets`; if (!fs.existsSync(tdir)) continue;
  for (const tk of fs.readdirSync(tdir)) {
    const rdir = `${tdir}/${tk}/runs`; if (!fs.existsSync(rdir)) continue;
    for (const run of fs.readdirSync(rdir)) {
      if (!/^(bug-resolution|feature-development|ticket-tester)(-|$)/.test(run)) { skipped.notE2eSkill = (skipped.notE2eSkill || 0) + 1; continue; }
      const dir = `${rdir}/${run}`; const lf = `${dir}/ledger.jsonl`;
      if (!fs.existsSync(lf)) { skipped.noLedger++; continue; }
      const L = fs.readFileSync(lf, 'utf8').trim().split('\n').map(s => { try { return JSON.parse(s); } catch { return null; } }).filter(Boolean);
      const ts = L.map(x => Date.parse(x.ts)).filter(x => !isNaN(x)); if (!ts.length) continue;
      const start = Math.min(...ts), end = Math.max(...ts);
      if (start < t0 || start > t1) { skipped.outside++; continue; }
      const sessions = [...new Set(L.map(x => x.session).filter(Boolean))];
      const mains = sessions.map(s => mainOf.get(s)).filter(Boolean);
      if (!mains.length) { skipped.noTranscript++; continue; }
      runs.push({ dir, proj, tk, run, start, end, sessions, mains });
    }
  }
}
fs.writeFileSync('runs.json', JSON.stringify(runs, null, 1));
console.log(`runs ${runs.length}`, JSON.stringify(skipped));
const byPb = {}; for (const r of runs) { const k = r.run.replace(/-(r\d+|\d{8}-\w+)$/, ''); byPb[k] = (byPb[k] || 0) + 1; }
console.log(JSON.stringify(byPb));
for (const r of runs) console.log(new Date(r.start).toISOString().slice(0, 16), ((r.end - r.start) / 60000).toFixed(0) + 'min', 'sessions', r.sessions.length, 'mains', r.mains.length);
