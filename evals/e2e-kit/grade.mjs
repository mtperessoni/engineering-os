#!/usr/bin/env node
// The eval's grader, per criterion (iteration 3). A run's spec is right when:
//   - every AC-<n> of its case is the message of an `expect` (`expect(x, 'AC-1: …')`, or a helper's `${id}: …` called
//     with 'AC-1');
//   - it is green N of N at head in one invocation (`--repeat-each N`, JSON reporter);
//   - it fails once at the base, on an assertion whose message names a criterion (not a selector, login or timeout).
//   node evals/e2e-kit/grade.mjs --case <case.md> --spec <spec.ts>[,<spec.ts>] --head <head.json> --base <base.json> [--repeat 3] [--label x]
// Prints one JSON line. The runs and the servers are the caller's (RESULTS.md, Rerun).
import fs from 'node:fs';

/** Every result of a Playwright JSON report, with the test it belongs to (file, title, project): a repeat is its own entry. */
const results = (report) => {
  const out = [];
  const walk = (s) => {
    for (const spec of s.specs ?? []) for (const t of spec.tests ?? []) for (const r of t.results ?? []) out.push({ ...r, test: `${spec.file}|${spec.title}|${t.projectName}`, title: spec.title });
    for (const child of s.suites ?? []) walk(child);
  };
  for (const s of report?.suites ?? []) walk(s);
  return out;
};
const onCriterion = (r, acs) => { const m = /^\s*(?:Error:\s*)?(AC-\d+)\b/.exec(r.error?.message ?? ''); return m && acs.includes(m[1]) ? m[1] : null; };

export function judge({ caseText, specText, head, base, repeat = 3 }) {
  const acs = [...new Set([...caseText.matchAll(/^\s*-\s*(AC-\d+):/gm)].map((m) => m[1]))];
  // Comments assert nothing (a `://` in a string is kept).
  const code = specText.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  // The message is the second argument of expect(...), expect.soft(...) or expect.poll(...), quoted, starting with the
  // AC id; the first argument may hold nested calls, so the match is lazy within 300 characters of one statement (no `;`).
  // A helper may build the message from an id parameter (`${id}: …`): then each AC id passed to a call as a quoted
  // literal argument, `helper(x, 'AC-1')`, counts as asserted too.
  const literal = [...code.matchAll(/expect(?:\.soft|\.poll)?\([^;]{0,300}?,\s*[`'"](AC-\d+)\b/g)].map((m) => m[1]);
  const templated = /expect(?:\.soft|\.poll)?\([^;]{0,300}?,\s*`\$\{\w+\}:/.test(code)
    ? [...code.matchAll(/\w\((?:[^()]*?,\s*)?['"](AC-\d+)['"]\s*\)/g)].map((m) => m[1]) : [];
  const asserted = [...new Set([...literal, ...templated])].filter((a) => acs.includes(a)).sort();
  // Head: every result passed, and each repeated test ran exactly N times (setup and teardown projects run once).
  const h = results(head);
  const headPassed = h.filter((r) => r.status === 'passed').length;
  const runs = new Map();
  for (const r of h) runs.set(r.test, [...(runs.get(r.test) ?? []), r]);
  const short = [...runs.values()].filter((rs) => rs.length !== 1 && rs.length !== repeat);
  const repeated = [...runs.values()].some((rs) => rs.length === repeat);
  const head_ok = h.length > 0 && headPassed === h.length && short.length === 0 && repeated;
  // Base: red, and every failure on a criterion's assertion (a selector, login or timeout red anywhere makes it wrong).
  const failures = results(base).filter((r) => r.status === 'failed' || r.status === 'timedOut');
  const base_red_on = failures.map((r) => onCriterion(r, acs)).find(Boolean) ?? null;
  const harness = failures.filter((r) => !onCriterion(r, acs));
  const why = [
    ...acs.filter((a) => !asserted.includes(a)).map((a) => `${a} not asserted`),
    ...(headPassed === h.length && h.length > 0 ? [] : [`head ${headPassed} of ${h.length}`]),
    ...short.map((rs) => `${rs[0].title} ran ${rs.length} of ${repeat}`),
    ...(h.length > 0 && !repeated && short.length === 0 ? [`no test ran ${repeat} times`] : []),
    ...(!failures.length ? ['base is green'] : harness.map((r) => `base red is not on a criterion: ${(r.error?.message ?? '').split('\n')[0].slice(0, 100)}`)),
  ].join('; ');
  return { acs, asserted, head_ok, base_red_on, right: why === '', why };
}

if (process.argv[1]?.endsWith('grade.mjs')) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : undefined; };
  const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
  const specText = (arg('--spec') ?? '').split(',').filter(Boolean).map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  const v = judge({ caseText: fs.readFileSync(arg('--case'), 'utf8'), specText, head: read(arg('--head')), base: read(arg('--base')), repeat: Number(arg('--repeat') ?? 3) });
  console.log(JSON.stringify({ label: arg('--label'), ...v }));
}
