#!/usr/bin/env node
// checks: mechanical checks a playbook used to describe in prose (plan 003 W2.4). Node, no dependencies; read-only.
//   node checks.mjs render <file>...                                   exit 1 when a body would reach a host unrendered
//   node checks.mjs files --approved <list file> (--changed <list file> | --repo <dir> --base <sha>)   exit 1 on a file outside the list
//   node checks.mjs budget <run>                                       prints elapsed_min; exit 1 at or past stop_at_min (X-BUDGET)
// Exit 2 on a usage error.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { parse } from '../lib/yaml-subset.mjs';
import { CREDENTIAL } from './ledger.mjs';

const LABEL = /^\s*(?:[-*]\s+)?\*{0,2}[A-Za-z][\w /()-]{0,40}:\*{0,2}\s*$/;
const NOTHING = /^\s*(?:null|undefined|None|NaN|~)\s*$/;

/** Problems of a rendered body (run contract §9, "final body seen"): one string per problem, `line <n>: <what>`. */
export function renderProblems(text) {
  const out = [];
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let fenced = false;
  lines.forEach((raw, i) => {
    const n = i + 1;
    const secret = CREDENTIAL.some((re) => re.test(raw)) || /\b(?:Bearer|Basic)\s+[A-Za-z0-9+/_.=-]{12,}/.test(raw);
    if (/^\s*(```|~~~)/.test(raw)) { fenced = !fenced; return; }
    if (fenced) { if (secret) out.push(`line ${n}: credential-shaped value`); return; } // code is quoted, secrets still leak
    const prose = raw.replace(/`[^`]*`/g, '``'); // inline code is quoted code, not template residue
    for (const m of prose.matchAll(/\{[^{}\n]{0,60}\}/g)) out.push(`line ${n}: unfilled placeholder ${m[0]}`);
    if (/\bundefined\b/.test(prose)) out.push(`line ${n}: undefined`);
    if (/\\n/.test(prose)) out.push(`line ${n}: literal \\n`);
    if (NOTHING.test(prose) && !/undefined/.test(prose)) out.push(`line ${n}: ${prose.trim()}`);
    if (LABEL.test(prose)) {
      const next = lines.slice(i + 1).find((l) => l.trim() !== '');
      if (next === undefined || LABEL.test(next) || NOTHING.test(next) || lines[i + 1]?.trim() === '' && next === undefined) out.push(`line ${n}: empty label ${prose.trim()}`);
    }
    if (secret) out.push(`line ${n}: credential-shaped value`);
  });
  return out;
}

const globRe = (g) => new RegExp('^' + g.replace(/\\/g, '/').split('**').map((part) => part.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$');

/** Changed paths that match no entry of the approved list (exact paths or globs with * and **). */
export function outsideList(changed, approved) {
  const res = approved.map(globRe);
  return changed.map((p) => p.replace(/\\/g, '/')).filter((p) => !res.some((re) => re.test(p)));
}

/** Elapsed minutes since `started` and whether `stop_at_min` is reached (run contract §6, X-BUDGET). */
export function budget(state, now = new Date()) {
  const started = Date.parse(String(state.started));
  if (Number.isNaN(started)) throw new Error('state.yaml: started is not a timestamp');
  const elapsed_min = Math.max(0, Math.floor((now.getTime() - started) / 60000));
  const stop = Number.isFinite(state.stop_at_min) ? state.stop_at_min : null;
  return { elapsed_min, stop_at_min: stop, exceeded: stop !== null && elapsed_min >= stop };
}

const listFile = (f) => fs.readFileSync(f, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
const USAGE = 'usage: checks.mjs render <file>... | files --approved <list> (--changed <list> | --repo <dir> --base <sha>) | budget <run>';

function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (n) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
  try {
    if (cmd === 'render') {
      if (!rest.length) { console.error(USAGE); return 2; }
      let bad = 0;
      for (const f of rest) {
        const p = renderProblems(fs.readFileSync(f, 'utf8'));
        bad += p.length;
        for (const line of p) console.log(`${path.basename(f)} ${line}`);
      }
      if (!bad) console.log(`render clean: ${rest.length} file(s)`);
      return bad ? 1 : 0;
    }
    if (cmd === 'files') {
      const approved = opt('--approved');
      if (!approved) { console.error(USAGE); return 2; }
      let changed;
      if (opt('--changed')) changed = listFile(opt('--changed'));
      else if (opt('--repo') && opt('--base')) {
        // Committed since the base, plus staged and unstaged changes, plus untracked files: the check runs before a commit too.
        const g = (...a) => execFileSync('git', ['-C', opt('--repo'), ...a], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
        changed = [...new Set([...g('diff', '--name-only', `${opt('--base')}...HEAD`), ...g('diff', '--name-only', 'HEAD'), ...g('ls-files', '--others', '--exclude-standard')])];
      }
      else { console.error(USAGE); return 2; }
      const out = outsideList(changed, listFile(approved));
      console.log(out.length ? `outside the approved list: ${out.join(', ')}` : `all ${changed.length} changed file(s) are in the approved list`);
      return out.length ? 1 : 0;
    }
    if (cmd === 'budget') {
      const run = rest[0];
      if (!run) { console.error(USAGE); return 2; }
      const b = budget(parse(fs.readFileSync(path.join(run, 'state.yaml'), 'utf8')));
      console.log(`elapsed_min ${b.elapsed_min} · stop_at_min ${b.stop_at_min ?? '~'}${b.exceeded ? ' · X-BUDGET: stop and report' : ''}`);
      return b.exceeded ? 1 : 0;
    }
    console.error(USAGE);
    return 2;
  } catch (e) { console.error(`checks: ${e.message}`); return 2; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
