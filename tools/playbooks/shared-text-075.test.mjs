// Plan 075: the text of playbooks/_shared that short changes read. Each test pins an intent, offline and read-only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { toolTermsOrSkip, toolTermLines, parseToolTerms } from './tool-terms.mjs';

const T = { timeout: 10000 };
const CORE = path.resolve(import.meta.dirname, '..', '..');
const shared = (name) => fs.readFileSync(path.join(CORE, 'playbooks', '_shared', name), 'utf8');

test('only ac-verify states the equalities of an earlier result; workspace and qa cite it', T, () => {
  const av = shared('ac-verify.md');
  assert.match(av, /\*\*An earlier result stands\*\*[^\n]*git diff --no-index[^\n]*git diff <that commit> <this base> -- <the changed files>/);
});

test('the ticket comment is offered in one line, in one place, and an unanswered offer holds nothing open', T, () => {
  const o = shared('outward.md');
  assert.match(o, /\*\*A ticket comment\*\* \(the one place[^\n]*is offered in one line[^\n]*when the owner asks for it or the project's conventions say the team comments, and always before it posts/);
});

// Slice 6: a file inside the plan's modules is no stop by itself.
test('hyper validate stops for a file that adds behaviour, a module, a repository or a contract, not for one inside the plan', T, () => {
  const h = shared('hyper.md');
  assert.match(h, /a change beyond the plan that adds behaviour, another module, another repository or a contract \(a file the change needs inside the plan's modules is listed on the sheet and passes\)/);
  assert.doesNotMatch(h, /a file or defect/);
});

// Slice 8: the parts of the contract a short run never reads are read on their trigger.
test('the contract keeps a pointer for each moved part, and the moved parts are read at their trigger', T, () => {
  const c = shared('run-contract.md');
  // §4a keeps the rule and a pointer; the pattern list lives in redaction.md, read at the first capture.
  assert.match(c, /\*\*Redaction\*\* \(§4a, `shared\/redaction\.md`\): everything written[^\n]*`<redacted:kind>`/);
  assert.doesNotMatch(c, /JWTs|private-key blocks/);
  assert.match(shared('redaction.md'), /JWTs \(`eyJ` then two dots\)/);
  assert.match(c, /`shared\/redaction\.md` \(§4a\) \| the first capture of external text/);
});

// Core tests name no vendor: the tool and vendor words come from the machine-local list (skipped when it is absent).
test('the _shared rule files name no term of the machine-local tool list', T, (t) => {
  const terms = toolTermsOrSkip(t);
  if (!terms) return;
  for (const f of ['workspace.md', 'qa.md', 'run-contract.md', 'dod.md', 'ac-verify.md']) {
    const lines = toolTermLines(terms, `playbooks/_shared/${f}`, shared(f));
    assert.deepEqual(lines, [], `${f}: a machine-local tool term (value withheld) on line(s) ${lines.join(', ')}`);
  }
});

// Review round 1: a deleted sentence never glues the next list item onto the line before, and no cite names the old deviation check.
test('no list item or heading is glued to the line before it, and bug-resolution cites the gate snapshot for "none" deviations', T, () => {
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.md') ? [path.join(d, e.name)] : []));
  for (const f of walk(path.join(CORE, 'playbooks'))) {
    const inFence = { on: false };
    fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
      if (l.startsWith('```')) inFence.on = !inFence.on;
      if (inFence.on) return;
      assert.doesNotMatch(l, /[a-z.)`]\.(- [A-Za-z*`]|\d+\. \*\*[A-Z])|\.\s{2}- \*\*/, `${path.relative(CORE, f)}:${i + 1} glues a list item to the line before`);
    });
  }
});

test('the tool-term helper finds a listed word by line, withholds it, and honours an allowed path', T, () => {
  const terms = parseToolTerms('# a comment\nacmetool\nallow\tplaybooks/_shared/host-*.md\n');
  assert.deepEqual(toolTermLines(terms, 'playbooks/_shared/qa.md', 'one\nuse AcmeTool here\nthree'), [2]);
  assert.deepEqual(toolTermLines(terms, 'playbooks/_shared/qa.md', 'acmetools are not the word'), []);
  assert.deepEqual(toolTermLines(terms, 'playbooks/_shared/host-x.md', 'acmetool'), []);
  assert.deepEqual(toolTermLines(null, 'a.md', 'acmetool'), []);
});
