// Plan 086 S1. Builds runs.json for analyze.mjs: every run whose ledger starts in the window, with its session transcripts.
// Read only on the Vault and on ~/.claude/projects. Usage: node build-runs.mjs <from YYYY-MM-DD> <to YYYY-MM-DD> [vault projects dir]
import fs from 'fs'; import path from 'path'; import os from 'os';
const [from, to, vaultArg] = process.argv.slice(2);
if (!from || !to) { console.error('usage: node build-runs.mjs <from> <to> [vaultProjectsDir]'); process.exit(2); }
const VAULT = (vaultArg || 'C:/Projects/eos-vault/projects').replace(/\\/g, '/');
const t0 = Date.parse(from + 'T00:00:00Z'), t1 = Date.parse(to + 'T23:59:59Z');
const CLAUDE = path.join(os.homedir(), '.claude', 'projects');

// session id -> main transcript path (one pass over the project folders)
const mainOf = new Map();
for (const d of fs.readdirSync(CLAUDE)) {
  const dir = path.join(CLAUDE, d); let files; try { files = fs.readdirSync(dir); } catch { continue; }
  for (const f of files) if (/^[0-9a-f-]{36}\.jsonl$/.test(f)) mainOf.set(f.slice(0, -6), path.join(dir, f).replace(/\\/g, '/'));
}

const runs = []; const skipped = { noLedger: 0, outside: 0, noTranscript: 0 };
for (const proj of fs.readdirSync(VAULT)) {
  const tdir = `${VAULT}/${proj}/tickets`; if (!fs.existsSync(tdir)) continue;
  for (const tk of fs.readdirSync(tdir)) {
    const rdir = `${tdir}/${tk}/runs`; if (!fs.existsSync(rdir)) continue;
    for (const run of fs.readdirSync(rdir)) {
      if (!/^(bug-resolution|feature-development|ticket-tester|pr-feedback|product)(-|$)/.test(run)) { skipped.notE2eSkill = (skipped.notE2eSkill || 0) + 1; continue; }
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
for (const r of runs) console.log(r.proj, r.tk, r.run, new Date(r.start).toISOString().slice(0, 16), ((r.end - r.start) / 60000).toFixed(0) + 'min', 'sessions', r.sessions.length, 'mains', r.mains.length);
