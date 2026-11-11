// Registered-term check over a repository's index (Core pre-commit, and the Vault's until 0.1c; plan 0.0 D4-D7, F2, F17).
// Usage: node tools/hooks/term-check.mjs --repo <path> [--vault <path>] [--message <file>]
//   (default Vault: vault_path in <repo>/eos.yaml). With --message it checks that commit message only (commit-msg hook).
// Exit 0 clean · 1 a registered value is tracked · 2 failed closed (no list, stale list, self-test, git error).
// Checks the staged contents and the staged paths. Prints file (with any registered value masked), line and row kind;
// never the value, and never the project id, which may itself be a term (plan 045).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { loadTerms, findHits, FailClosed, LONG, maskTerms } from '../lib/terms.mjs';
import { vaultFromCore } from '../terms-derive.mjs';

const say = (m) => process.stderr.write(`term-check: ${m}\n`);
const die = (m) => { say(m); process.exit(2); };
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };

const repo = path.resolve(arg('--repo') || '.');
let vault;
try { vault = arg('--vault') || vaultFromCore(repo); } catch (e) { die(`cannot find the Vault: ${e.message}`); }

let terms;
try { terms = loadTerms(vault); } catch (e) { if (e instanceof FailClosed) die(e.message); throw e; }

// A path may hold a term itself: print it with every registered value masked.
const mask = (s) => maskTerms(s, terms);

const msgFile = arg('--message');
if (msgFile) {
  let text;
  try { text = fs.readFileSync(msgFile, 'utf8'); } catch (e) { die(`cannot read the commit message: ${e.message}`); }
  // Every line, comment lines included: `git commit -F` and `-m` keep a # line in the commit. Git always drops the
  // scissors line and the diff below it (`git commit -v`), so the check stops there.
  let bad = 0;
  const lines = text.split('\n'); const cut = lines.findIndex((l) => /^# -+ >8 -+$/.test(l.replace(/\r$/, '')));
  for (const [n, l] of (cut < 0 ? lines : lines.slice(0, cut)).map((x, i) => [i + 1, x])) for (const h of findHits('COMMIT_EDITMSG', l, terms)) { bad++; say(`commit message:${n}: registered ${h.kind}`); }
  if (bad) { say(`${bad} hit(s) in the commit message; rewrite it without the registered value.`); process.exit(1); }
  process.exit(0);
}

// Inside the try, exits go through `stop`, so `finally` always removes the temporary folder.
class Stop { constructor(code) { this.code = code; } }
const fail = (m) => { say(m); throw new Stop(2); };
let code = 0;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eos-term-check-'));
try {
  const values = [...new Set(terms.rows.map((r) => r.value))];
  const wordFile = path.join(tmp, 'word.txt'); const longFile = path.join(tmp, 'long.txt');
  fs.writeFileSync(wordFile, values.join('\n') + '\n');
  fs.writeFileSync(longFile, values.filter((v) => v.length >= LONG).join('\n') + '\n');
  const grep = (cwd, extra, file, flags) => spawnSync('git', ['-C', cwd, 'grep', ...extra, '-z', '-n', '-I', '-i', ...flags, '-F', '-f', file], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });

  // Self-test: the token must match through this very pipeline, in both passes (D5).
  fs.writeFileSync(path.join(tmp, 'probe.txt'), `x ${terms.selftest} y\nx ${terms.selftest}Web y\n`);
  const w = grep(tmp, ['--no-index'], wordFile, ['-w']); const l = grep(tmp, ['--no-index'], longFile, []);
  if (w.status !== 0 || !w.stdout.includes('\u00001\u0000') || l.status !== 0 || !l.stdout.includes('\u00002\u0000')) {
    fail('self-test failed: the normalised list does not match its own self-test token');
  }

  const lines = new Map();
  for (const [file, flags] of [[wordFile, ['-w']], [longFile, []]]) {
    const r = grep(repo, ['--cached'], file, flags);
    if (r.status === 1) continue;
    if (r.status !== 0) fail(`git grep failed (${r.status}): ${(r.stderr || '').trim()}`);
    for (const rec of r.stdout.split('\n')) {
      const [p, n, ...rest] = rec.split('\u0000');
      if (p && n) lines.set(`${p}\u0000${n}`, rest.join('\u0000'));
    }
  }
  let bad = 0;
  for (const [k, text] of lines) {
    const [p, n] = k.split('\u0000');
    for (const h of findHits(p, text, terms)) { bad++; say(`${mask(p)}:${n}: registered ${h.kind}`); }
  }
  const ls = spawnSync('git', ['-C', repo, 'ls-files', '--cached', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  if (ls.status !== 0) fail(`git ls-files failed (${ls.status}): ${(ls.stderr || '').trim()}`);
  for (const p of ls.stdout.split('\u0000').filter(Boolean)) {
    for (const h of findHits(p, p, terms)) { bad++; say(`${mask(p)}: registered ${h.kind} in the path`); }
  }
  if (bad) {
    say(`${bad} hit(s). Move the text to its project's Vault paths, or ask the owner to allow it in local/terms-allow.txt (<path-glob><TAB><value>).`);
    code = 1;
  }
} catch (e) {
  if (!(e instanceof Stop)) throw e;
  code = e.code;
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
process.exit(code);
