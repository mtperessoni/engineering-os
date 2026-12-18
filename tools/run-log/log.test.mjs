// Tests for tools/run-log/log.mjs (plan 007). Offline: synthetic transcripts and a temporary Vault, no network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { digestLines, summaryOf, subjectOf, digestFile, writeDigest, appendNote, catchup, runHook, classifyCheck, checkOf, toYaml, redactText, auditNudge, useCheckSignatures } from './log.mjs';

// Core holds only generic check shapes; the sample commands below name a machine's own runners, which a machine lists as rows.
// The rows come from a fixture file, as a machine's come from <Vault>/local/check-signatures.txt.
const MACHINE_CHECKS = fs.readFileSync(path.join(import.meta.dirname, 'fixtures', 'check-signatures.txt'), 'utf8');
useCheckSignatures(MACHINE_CHECKS);

const T = { timeout: 10000 };
const SECRET_PROMPT = 'please fix the login flow SENTINEL-PROMPT-TEXT';

let n = 0;
const ts = (min) => new Date(Date.UTC(2026, 10, 7, 12, min)).toISOString();
const base = (o) => ({ sessionId: 'sess-1234abcd-0000', cwd: 'C:/work/shop-app', gitBranch: 'fix/ABC-12-login', ...o });
const human = (min, text) => base({ type: 'user', origin: { kind: 'human' }, timestamp: ts(min), message: { role: 'user', content: text } });
const use = (min, name, input, id = `tu${++n}`) => base({ type: 'assistant', timestamp: ts(min), message: { id: `m${n}`, content: [{ type: 'tool_use', id, name, input }], usage: { input_tokens: 10, output_tokens: 5 } } });
const result = (min, id, content, isError = false) => base({ type: 'user', timestamp: ts(min), message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: isError, content }] } });
const meta = (min, text, src) => base({ type: 'user', isMeta: true, timestamp: ts(min), sourceToolUseID: src, message: { content: [{ type: 'text', text }] } });
const lines = (...recs) => recs.map((r) => JSON.stringify(r));

function richSession() {
  return lines(
    human(0, SECRET_PROMPT),
    use(1, 'Skill', { skill: 'bug-resolution', args: 'ABC-12 secret args' }, 'sk1'),
    result(1, 'sk1', 'Launching skill: bug-resolution'),
    meta(1, 'Base directory for this skill: C:/skills/bug-resolution\n\n# Bug resolution v1', 'sk1'),
    use(2, 'Skill', { skill: 'nope' }, 'sk2'),
    result(2, 'sk2', '<tool_use_error>Unknown skill: nope</tool_use_error>', true),
    human(3, '<command-name>/worklog</command-name><command-args></command-args>'),
    meta(3, 'Base directory for this skill: C:/Users/x/.claude/skills/worklog\n\n# Worklog'),
    use(4, 'Agent', { subagent_type: 'Explore', description: 'map the auth flow', prompt: 'long prompt' }, 'ag1'),
    result(5, 'ag1', 'found it'),
    use(6, 'Agent', { description: 'broken helper', prompt: 'x' }, 'ag2'),
    result(6, 'ag2', 'agent failed', true),
    use(7, 'Edit', { file_path: 'C:/work/shop-app/src/login.ts' }, 'ed1'),
    result(7, 'ed1', 'ok'),
    use(8, 'Bash', { command: 'npm test -- login Authorization: Bearer abcdefghijklmnopqrstuvwxyz0123 me@example.com' }, 'b1'),
    result(8, 'b1', 'Exit code 1\n1 failing', true),
    use(9, 'Bash', { command: 'npx zorkfix src' }, 'b2'),
    result(9, 'b2', 'clean'),
    use(10, 'Bash', { command: 'git commit -F msg.txt' }, 'b3'),
    result(10, 'b3', '[fix/ABC-12-login 1a2b3c4d] Fix login\n 1 file changed'),
    use(11, 'Bash', { command: 'git push -u origin fix/ABC-12-login' }, 'b4'),
    result(11, 'b4', 'ok'),
    use(12, 'Bash', { command: 'rm -rf build' }, 'b5'),
    result(12, 'b5', "The user doesn't want to proceed with this tool use.", true),
    human(13, '[Request interrupted by user]'),
    base({ type: 'system', subtype: 'compact_boundary', timestamp: ts(14) }),
    use(15, 'Edit', { file_path: 'C:/work/shop-app/src/other.ts' }, 'ed2'),
    result(15, 'ed2', 'ok'),
    use(16, 'Bash', { command: 'npm test' }, 'b6'),
    result(16, 'b6', 'Exit code 2\nboom', true),
  );
}

test('digest: skills with the hash of the loaded text, a failed skill and a command skill', T, () => {
  const d = digestLines(richSession());
  assert.deepEqual(d.skills.map((s) => [s.name, s.via, s.result]), [['bug-resolution', 'tool', 'ok'], ['nope', 'tool', 'error'], ['worklog', 'command', 'ok']]);
  assert.match(d.skills[0].version, /^[0-9a-f]{8}$/);
  assert.equal(d.skills[1].version, undefined);
  assert.ok(!JSON.stringify(d).includes('secret args'), 'skill args are not stored');
});

test('digest: subagents, checks with exit codes, commits, pushes, denials, interrupts, compactions', T, () => {
  const d = digestLines(richSession());
  assert.deepEqual(d.agents.map((a) => [a.type, a.desc, a.result]), [['Explore', 'map the auth flow', 'ok'], ['general-purpose', 'broken helper', 'error']]);
  assert.deepEqual(d.checks.map((c) => [c.kind, c.exit]), [['test', 1], ['lint', 0], ['test', 2]]);
  assert.deepEqual(d.commits, [{ sha: '1a2b3c4d', branch: 'fix/ABC-12-login', ts: ts(10), subject: 'Fix login' }]);
  assert.equal(d.pushes, 1);
  assert.equal(d.denials, 1);
  assert.equal(d.interrupts, 1);
  assert.equal(d.compactions, 1);
  assert.equal(d.edits, 2);
  assert.equal(d.owner_turns, 2);
  assert.equal(d.started, ts(0));
  assert.equal(d.ended, ts(16));
  assert.equal(d.tokens > 0, true);
});

test('digest: mechanical flags', T, () => {
  const d = digestLines(richSession());
  for (const f of ['last_check_red', 'skill_error', 'agent_error', 'compacted', 'interrupted', 'denied', 'edits_after_last_commit']) assert.ok(d.flags.includes(f), f);
  assert.ok(!d.flags.includes('no_check_after_edit'));
  const clean = digestLines(lines(human(0, 'do it'), use(1, 'Edit', { file_path: 'a.ts' }, 'e'), result(1, 'e', 'ok')));
  assert.deepEqual(clean.flags, ['no_check_after_edit', 'edits_after_last_commit']);
});

test('digest: a successful commit counts whatever its output looks like (proxied, scripted); a failed one does not', T, () => {
  const d = digestLines(lines(
    use(0, 'Bash', { command: 'git commit -F m.txt' }, 'c1'), result(0, 'c1', 'ok 3 files changed, 8 insertions(+)'),
    use(1, 'Bash', { command: 'git -C repo commit -F m.txt; echo commit exit $?' }, 'c2'), result(1, 'c2', 'commit exit 0\nbba9af50 Some Author\nfix: x'),
    use(2, 'Bash', { command: 'git commit -m x' }, 'c3'), result(2, 'c3', 'Exit code 1\nnothing to commit', true),
    use(3, 'Bash', { command: 'git log --grep commit' }, 'c4'), result(3, 'c4', 'abc1234 commit'),
  ));
  assert.deepEqual(d.commits.map((c) => c.sha), [null, 'bba9af50']);
  // The proxy's "ok <sha>" names the new commit; a later `git log` line names the one before it.
  const proxied = digestLines(lines(
    use(3, 'Bash', { command: 'git commit -F m.txt; git log --oneline -2' }, 'c4'), result(3, 'c4', 'ok 6 files changed, 565 insertions(+)\nok cdd5219 Plan 015 slices\n501d514 Plan 014 slice 3'),
  ));
  assert.deepEqual(proxied.commits.map((c) => c.sha), ['cdd5219']);
});

test('digest: checks keep full counts and only the last 30 lines; doc-only edits need no check', T, () => {
  const recs = [];
  for (let i = 0; i < 40; i++) recs.push(use(i, 'Bash', { command: 'npm test' }, `t${i}`), result(i, `t${i}`, i % 10 === 0 ? 'Exit code 1' : 'ok', i % 10 === 0));
  const d = digestLines(lines(...recs));
  assert.equal(d.checks.length, 30);
  assert.equal(d.checks_dropped, 10);
  assert.deepEqual(d.check_counts, { test: { green: 36, red: 4 } });
  const docs = digestLines(lines(use(0, 'Edit', { file_path: 'docs/a.md' }, 'e'), result(0, 'e', 'ok')));
  assert.deepEqual(docs.flags, ['edits_after_last_commit']);
});

test('review H1: a check whose exit code is hidden (pipe, later command, background) is unknown unless its output says', T, () => {
  const d = digestLines(lines(
    use(0, 'Bash', { command: 'node --test x > out.txt 2>&1; tail -5 out.txt' }, 'h1'), result(0, 'h1', 'ℹ tests 3\nℹ pass 2\nℹ fail 1'),
    use(1, 'Bash', { command: 'npm test | tail -3' }, 'h2'), result(1, 'h2', 'some lines'),
    use(2, 'Bash', { command: 'npm test > out.txt 2>&1; echo "exit=$?"' }, 'h3'), result(2, 'h3', 'exit=0'),
    use(3, 'Bash', { command: 'npm test > out.txt 2>&1' }, 'h4'), result(3, 'h4', ''),
    use(4, 'Bash', { command: 'npm test', run_in_background: true }, 'h5'), result(4, 'h5', 'Command running in background with ID: b1'),
    use(5, 'Bash', { command: 'npm test', run_in_background: true }, 'h6'), result(5, 'h6', 'Command running in background with ID: b2'),
    human(6, '<task-notification>\n<task-id>b2</task-id>\n<tool-use-id>h6</tool-use-id>\n<status>completed</status>\n<summary>Background command "x" completed (exit code 1)</summary>\n</task-notification>'),
  ));
  assert.deepEqual(d.checks.map((c) => c.exit), [1, null, 0, 0, null, 1]);
  assert.deepEqual(d.check_counts, { test: { green: 2, red: 2, unknown: 2 } });
  const echo = digestLines(lines(
    use(0, 'Bash', { command: 'npm test 2>&1 | tail -2' }, 'e1'), result(0, 'e1', 'worker exit=1 handled\nok'),
    use(1, 'Bash', { command: 'npm test > o.txt; echo "first exit=$?"; echo done' }, 'e2'), result(1, 'e2', 'log said exit=0 earlier\nfirst exit=2\ndone'),
  ));
  assert.deepEqual(echo.checks.map((c) => c.exit), [null, 2], 'review round 2: an exit=N counts only when the command echoes $?, last match on its own line');
  assert.equal(d.owner_turns, 0, 'a task notification is not an owner turn');
});

test('review H2: a background agent takes its result from the notification or its meta file', T, () => {
  const recs = lines(
    use(0, 'Agent', { subagent_type: 'Explore', description: 'bg ok', run_in_background: true }, 'a1'), result(0, 'a1', 'Async agent launched successfully.'),
    use(1, 'Agent', { description: 'bg fail', run_in_background: true }, 'a2'), result(1, 'a2', 'Async agent launched successfully.'),
    use(2, 'Agent', { description: 'bg silent', run_in_background: true }, 'a3'), result(2, 'a3', 'Async agent launched successfully.'),
    use(3, 'Agent', { description: 'bg lost', run_in_background: true }, 'a4'), result(3, 'a4', 'Async agent launched successfully.'),
    human(4, '<task-notification><tool-use-id>a1</tool-use-id><status>completed</status></task-notification>'),
    human(5, '<task-notification><tool-use-id>a2</tool-use-id><status>failed</status></task-notification>'),
  );
  const d = digestLines(recs, { subagents: [{ meta: { agentType: 'general-purpose', toolUseId: 'a3', finished: true }, lines: [] }] });
  assert.deepEqual(d.agents.map((a) => a.result), ['ok', 'error', 'ok', 'launched']);
  assert.ok(d.flags.includes('agent_error'));
  // Round 2: a background launch with no input flag is known by its result; a stopped agent is not an error.
  const r2 = digestLines(lines(
    use(0, 'Agent', { description: 'no flag' }, 'b1'), result(0, 'b1', 'Async agent launched successfully. The agent is working in the background.'),
    use(1, 'Agent', { description: 'killed', run_in_background: true }, 'b2'), result(1, 'b2', 'Async agent launched successfully.'),
    human(2, '<task-notification><tool-use-id>b2</tool-use-id><status>killed</status></task-notification>'),
  ));
  assert.deepEqual(r2.agents.map((a) => a.result), ['launched', 'stopped']);
  assert.ok(!r2.flags.includes('agent_error'));
});

test('review M3: the skill version ignores the machine path and the arguments', T, () => {
  const body = '\n\n# Skill body\nsteps';
  const a = digestLines(lines(use(0, 'Skill', { skill: 's' }, 's1'), meta(0, `Base directory for this skill: C:/a/s${body}\n\nARGUMENTS: one`, 's1')));
  const b = digestLines(lines(use(0, 'Skill', { skill: 's' }, 's1'), meta(0, `Base directory for this skill: D:/wt/s${body}\n\nARGUMENTS: two`, 's1')));
  const c = digestLines(lines(use(0, 'Skill', { skill: 's' }, 's1'), meta(0, `Base directory for this skill: C:/a/s${body} changed`, 's1')));
  assert.equal(a.skills[0].version, b.skills[0].version);
  assert.notEqual(a.skills[0].version, c.skills[0].version);
});

test('review L3 and L5: a denied check never ran; subagent skills are kept', T, () => {
  const d = digestLines(lines(use(0, 'Bash', { command: 'npm test' }, 'd1'), result(0, 'd1', 'This command requires approval', true)),
    { subagents: [{ meta: { agentType: 'Explore' }, lines: lines(use(0, 'Skill', { skill: 'zorkskill' }, 'k'), result(0, 'k', 'ok')) }] });
  assert.equal(d.checks.length, 0);
  assert.equal(d.denials, 1);
  assert.ok(!d.flags.includes('last_check_red'));
  assert.deepEqual(d.skills.map((s) => [s.name, s.by]), [['zorkskill', 'agent:Explore']]);
});

test('digest: no prompt text and no command output; commands redacted and truncated', T, () => {
  const s = JSON.stringify(digestLines(richSession()));
  assert.ok(!s.includes('SENTINEL-PROMPT-TEXT'));
  assert.ok(!s.includes('1 failing'));
  assert.ok(!s.includes('abcdefghijklmnopqrstuvwxyz0123'));
  assert.ok(!s.includes('me@example.com'));
  const long = digestLines(lines(use(0, 'Bash', { command: `npm test ${'x'.repeat(300)}` }, 'l'), result(0, 'l', 'ok')));
  assert.ok(long.checks[0].cmd.length <= 120);
});

const say = (min, text) => base({ type: 'assistant', timestamp: ts(min), message: { id: `m${++n}`, content: [{ type: 'text', text }], usage: { input_tokens: 10, output_tokens: 5 } } });

test('digest (plan 013): commit subjects, PR titles, edited areas and the last message, redacted and cut', T, () => {
  const fake = ['abcdEFGH1234', 'abcdEFGH1234', 'abcdEFGH12'].join(''); // built at run time: no secret-shaped literal here
  const d = digestLines(lines(
    human(0, SECRET_PROMPT),
    use(1, 'Edit', { file_path: 'C:/work/shop-app/src/login.ts' }, 'e1'), result(1, 'e1', 'ok'),
    use(2, 'Edit', { file_path: 'C:/work/shop-app/src/auth/token.ts' }, 'e2'), result(2, 'e2', 'ok'),
    use(3, 'Write', { file_path: 'C:/work/shop-app/src/login.ts' }, 'e3'), result(3, 'e3', 'ok'),
    use(4, 'Edit', { file_path: 'D:/elsewhere/notes/a.md' }, 'e4'), result(4, 'e4', 'ok'),
    use(5, 'Bash', { command: 'git commit -F msg.txt' }, 'c1'), result(5, 'c1', '[fix/ABC-12-login 1a2b3c4d] Fix the login redirect\n 2 files changed'),
    use(6, 'Bash', { command: 'gh pr create --title "Fix the login redirect" --body-file body.md' }, 'p1'), result(6, 'p1', 'https://github.com/acme/shop-app/pull/9'),
    say(7, 'Working on it.'),
    say(8, `Done: the redirect is fixed and tested. token=${fake} ${'more '.repeat(150)}`),
  ));
  assert.deepEqual(d.commits.map((c) => c.subject), ['Fix the login redirect']);
  assert.deepEqual(d.pr_titles, ['Fix the login redirect']);
  assert.deepEqual(d.areas, [{ path: 'src', edits: 2 }, { path: 'notes', edits: 1 }, { path: 'src/auth', edits: 1 }]);
  assert.match(d.last_text, /^Done: the redirect is fixed and tested\./);
  assert.ok(d.last_text.length <= 400);
  const s = JSON.stringify(d);
  assert.ok(!s.includes('SENTINEL-PROMPT-TEXT'), 'the owner prompt is still never stored');
  assert.ok(!s.includes('abcdEFGH1234'));
  assert.ok(!s.includes('2 files changed'), 'only the commit subject line, not the rest of the output');
});

test('classifyCheck: Core alone knows generic shapes; a machine\'s runner is a row of its list; a PR link of any host is read', T, () => {
  try {
    useCheckSignatures('');
    assert.equal(classifyCheck('zork run test -- a'), 'test');
    assert.equal(classifyCheck('zork lint'), 'lint');
    assert.equal(classifyCheck('zork run type-check'), 'typecheck');
    assert.equal(classifyCheck('node --test tools/x.test.mjs'), 'test');
    assert.equal(classifyCheck('quux a.bin'), null, 'a runner Core does not know is no check without its row');
    useCheckSignatures('test\t^quux\\b');
    assert.equal(classifyCheck('quux a.bin'), 'test');
  } finally { useCheckSignatures(MACHINE_CHECKS); }
});

test('classifyCheck: an absent list says so once, never fails; a reader is no check even behind a runner prefix', T, () => {
  const seen = [];
  try {
    useCheckSignatures(null, { warn: (m) => seen.push(m) });
    assert.equal(classifyCheck('quux a.bin'), null);
    assert.equal(classifyCheck('quux b.bin'), null);
    assert.equal(classifyCheck('zork run test'), 'test', 'a generic shape still classifies');
    assert.deepEqual(seen, ['no check-signatures.txt: generic shapes only'], 'one line');
    for (const c of ['mkdir -p e2e test', 'rtk git log --grep build', 'rtk grep -rn lint src', 'echo test']) assert.equal(classifyCheck(c), null, c);
  } finally { useCheckSignatures(MACHINE_CHECKS); }
});

test('classifyCheck: with the machine\'s rows the registered projects\' own bound commands keep their kinds', T, () => {
  const probes = [['zork run test -- a', 'test'], ['bash scripts/zorkgate.sh one src/a.ts', 'test'], ['bash scripts/zorkgate.sh offline', 'test'], ['node zorkmods/.bin/zorkfix src', 'lint'],
    ['node zorkmods/typescript/bin/zorkc --noEmit', 'typecheck'], ['npx zorkc --noEmit', 'typecheck'], ['uv run zorkcheck src', 'typecheck'], ['npm run build', 'build']];
  for (const [cmd, kind] of probes) assert.equal(classifyCheck(cmd), kind, cmd);
});

test('classifyCheck: runners, not mentions', T, () => {
  assert.equal(classifyCheck('pnpm run test -- a'), 'test');
  assert.equal(classifyCheck('rtk proxy node --test tools/x.test.mjs > out.txt'), 'test');
  assert.equal(classifyCheck('bash scripts/zorkgate.sh one src/a.ts'), 'test');
  assert.equal(classifyCheck('npx zorkc --noEmit'), 'typecheck');
  assert.equal(classifyCheck('npm run build'), 'build');
  assert.equal(classifyCheck('grep -rn zorkrun src'), null);
  assert.equal(classifyCheck('git log --grep test'), null);
  assert.equal(classifyCheck('ls'), null);
});

test('classifyCheck: a runner named inside a heredoc body or a quoted string is a mention, not a check', T, () => {
  assert.equal(classifyCheck("cat >> notes.md <<'EOF'\n| e2e | npm start; npx zorkbrowser test a.spec.ts | green |\n| types | zorkc --noEmit | clean |\nEOF"), null);
  assert.equal(classifyCheck('node ledger.mjs append run --batch - <<EOF\nstep {"result":"zorkrun 12/12, zorkc clean"}\nEOF\nnode ledger.mjs validate run'), null);
  assert.equal(classifyCheck('sed -n 1,40p zorkrun.config.ts | grep -nE "moduleDirectories|zorkrun|roots"'), null);
  assert.equal(classifyCheck('echo "run npx zorkrun next" > todo.txt'), null);
  assert.equal(classifyCheck("\"HEAD=abc cmd: npx zorkbrowser test x.spec.ts\" | Out-File log.txt; npx zorkbrowser test x.spec.ts *>> log.txt"), 'test');
  assert.equal(classifyCheck("cat > a.txt <<'EOF'\nnothing\nEOF\nnpx zorkrun src/a.test.ts"), 'test');
  assert.equal(classifyCheck('bash -c "npm test -- a"'), 'test');
  assert.equal(classifyCheck("powershell -NoProfile -Command 'npx zorkc --noEmit'"), 'typecheck');
});

test('classifyCheck: quotes spanning lines stay data; what a shell still runs from quotes or a heredoc line is a check', T, () => {
  assert.equal(classifyCheck('git commit -m "fix the list\n\nnpm test passes"'), null);
  assert.equal(classifyCheck("@'\n| types | zorkc --noEmit |\n'@ | Out-File notes.md"), null);
  assert.equal(classifyCheck('node -e "\nconst s = \'npx zorkrun\';\nconsole.log(s)\n"'), null);
  assert.equal(classifyCheck('git add a ; "staged; next run zorkc" | Out-File n.txt'), null);
  assert.equal(classifyCheck("cat > a.txt <<'EOF' && npx zorkrun a.test.ts\nbody\nEOF"), 'test');
  assert.equal(classifyCheck('out="$(npx zorkc --noEmit)"'), 'typecheck');
  assert.equal(classifyCheck('& "zorkmods/.bin/zorkrun" a.test.ts'), 'test');
  assert.equal(classifyCheck('powershell -NoProfile -ExecutionPolicy Bypass -Command "npx zorkrun a"'), 'test');
  assert.equal(classifyCheck('cmd /c "npx zorkrun a"'), 'test');
  assert.equal(classifyCheck('bash -lc "npm test"'), 'test');
  assert.equal(classifyCheck('bash -l -c "npm test"'), 'test');
  assert.equal(classifyCheck('bash -c "echo \\"hi\\" && npm test"'), 'test');
  assert.equal(classifyCheck("sh -c 'echo \"x\"; npx zorkrun run'"), 'test');
  assert.equal(classifyCheck("# don't rerun the baseline\nnpx zorkrun a.test.ts"), 'test');
  assert.equal(classifyCheck("echo it's slow\nnpx zorkc --noEmit"), 'typecheck');
  assert.equal(classifyCheck('./run.sh -c "npm test"'), null);
});

test('checkOf: a runner inside a quoted $( ) never owns the exit code', T, () => {
  assert.deepEqual(checkOf('echo "$(npx zorkrun a)"'), { kind: 'test', last: false });
});

test('classifyCheck: a long line of unterminated quotes is scanned in linear time', T, () => {
  const t0 = Date.now();
  assert.equal(classifyCheck('echo ' + '"a\\'.repeat(15000)), null);
  assert.ok(Date.now() - t0 < 200, `took ${Date.now() - t0} ms`);
});

test('toYaml: block keys, one flow line per list item, quoted only when a plain scalar could mislead', T, () => {
  const y = toYaml({
    v: 2, session: 'sess-1', started: '2026-11-07T05:15:07.902Z', eval: false, cwd: 'C:\\w', models: ['claude-opus-5-5', '<synthetic>'],
    none: null, empty: [], gone: undefined, summary: { agents: 1, flags: ['compacted'] }, tool_errors: { Bash: 2 }, refs: { keys: [{ key: 'ABC-1', confirmed: true }] },
    agents: [{ type: 'Explore', desc: 'map: auth, "x"', result: 'ok' }], word: 'yes', num: '0123', ctrl: 'a\u007fb\u0085c￿',
  }, { header: ['header line'], inline: ['summary'] });
  assert.equal(y, [
    '# header line',
    'v: 2',
    'session: sess-1',
    'started: "2026-11-07T05:15:07.902Z"',
    'eval: false',
    'cwd: "C:\\\\w"',
    'models: [claude-opus-5-5, "<synthetic>"]',
    'none: null',
    'empty: []',
    'summary: {agents: 1, flags: [compacted]}',
    'tool_errors:',
    '  Bash: 2',
    'refs:',
    '  keys: [{key: ABC-1, confirmed: true}]',
    'agents:',
    '  - {type: Explore, desc: "map: auth, \\"x\\"", result: ok}',
    'word: "yes"',
    'num: "0123"',
    'ctrl: "a\\u007fb\\u0085c\\uffff"',
    ''].join('\n'), 'review M1: characters YAML parsers reject are escaped');
});

test('digest: each agent carries model, times, tokens, turns and tool calls; a resumed agent that finished is ok', T, () => {
  const turn = (min, id, content, usage) => base({ type: 'assistant', timestamp: ts(min), message: { id, model: 'claude-haiku-5-5', content, usage } });
  const sub = lines(
    turn(2, 'sa', [{ type: 'tool_use', id: 'st1', name: 'Read', input: {} }], { input_tokens: 100, output_tokens: 20, cache_read_input_tokens: 1000 }),
    result(2, 'st1', 'ok'),
    turn(10, 'sb', [{ type: 'tool_use', id: 'st2', name: 'Agent', input: { subagent_type: 'Plan', description: 'nested plan' } }], { input_tokens: 50, output_tokens: 30, cache_read_input_tokens: 2000 }),
    result(11, 'st2', 'planned'),
  );
  const nested = lines(turn(10, 'na', [{ type: 'text', text: 'plan' }], { input_tokens: 7, output_tokens: 3 }));
  const orphan = lines(turn(20, 'oa', [{ type: 'text', text: 'hi' }], { input_tokens: 1, output_tokens: 1 }));
  const d = digestLines(lines(
    human(0, 'go'),
    use(1, 'Agent', { subagent_type: 'Explore', description: 'review', run_in_background: true }, 'r1'), result(1, 'r1', 'Async agent launched successfully.'),
    human(3, '<task-notification>\n<tool-use-id>r1</tool-use-id>\n<status>failed</status>\n</task-notification>'),
  ), { subagents: [
    { meta: { agentType: 'Explore', toolUseId: 'r1', finished: true }, lines: sub },
    { meta: { agentType: 'Plan', toolUseId: 'st2', finished: true }, lines: nested },
    { meta: { agentType: 'general-purpose', description: 'lost link', finished: false }, lines: orphan },
  ] });
  const [review, plan, lost] = d.agents;
  assert.deepEqual([review.type, review.result, review.recovered, review.model], ['Explore', 'ok', true, 'claude-haiku-5-5']);
  assert.deepEqual([review.started, review.ended, review.tokens, review.turns, review.tool_calls, review.peak_context], [ts(2), ts(11), 3200, 2, 2, 2050]);
  assert.equal(typeof review.active_min, 'number');
  assert.deepEqual([plan.type, plan.desc, plan.by, plan.result, plan.tokens], ['Plan', 'nested plan', 'agent:Explore', 'ok', 10]);
  assert.deepEqual([lost.type, lost.desc, lost.result, lost.launch], ['general-purpose', 'lost link', 'unfinished', 'unknown']);
  assert.ok(!('errTs' in review), 'internal fields stay out');
  assert.ok(!d.flags.includes('agent_error'), 'a recovered agent is not an agent error');
  assert.equal(d.tokens_agents, 3200 + 10 + 2);
  assert.deepEqual([d.turns, d.tool_calls, d.peak_context], [1, 1, 10]);
  // Plan 010 gap G1: each total split by kind, the main session apart from its agents, each message id once.
  assert.deepEqual(review.tokens_by, { in: 150, out: 50, cache_read: 3000, cache_write: 0 });
  assert.deepEqual(plan.tokens_by, { in: 7, out: 3, cache_read: 0, cache_write: 0 });
  assert.deepEqual(d.tokens_by, { in: 10, out: 5, cache_read: 0, cache_write: 0 });
  assert.deepEqual(d.tokens_agents_by, { in: 158, out: 54, cache_read: 3000, cache_write: 0 });
  const sum = (b) => b.in + b.out + b.cache_read + b.cache_write;
  assert.equal(sum(d.tokens_by), d.tokens, 'the split adds up to the total');
  assert.equal(sum(d.tokens_agents_by), d.tokens_agents);
});

test('review M2: a failed agent with no model turn after the failure stays an error', T, () => {
  const sub = lines(
    base({ type: 'assistant', timestamp: ts(2), message: { id: 'x1', model: 'claude-haiku-5-5', content: [{ type: 'text', text: 'working' }], usage: { input_tokens: 1, output_tokens: 1 } } }),
    base({ type: 'attachment', timestamp: ts(9) }),
  );
  const d = digestLines(lines(
    use(1, 'Agent', { description: 'grader', run_in_background: true }, 'g1'), result(1, 'g1', 'Async agent launched successfully.'),
    human(3, '<task-notification>\n<tool-use-id>g1</tool-use-id>\n<status>failed</status>\n</task-notification>'),
  ), { subagents: [{ meta: { agentType: 'general-purpose', toolUseId: 'g1', finished: true }, lines: sub }] });
  assert.deepEqual([d.agents[0].result, d.agents[0].recovered], ['error', undefined]);
  assert.ok(d.flags.includes('agent_error'));
});

test('an agent refused at launch never ran: it is not an agent error', T, () => {
  const refusals = [
    'The server-side auto mode classifier gave no verdict for Agent: another call in this response was changed.',
    'Concurrent subagent limit reached. You can run 20 subagents at once. Do not retry.',
    'Permission for this action was denied by the Claude Code auto mode classifier.',
    "Agent type 'triage-case-writer' not found. Available agents: a, b",
    "The user doesn't want to proceed with this tool use. The tool use was rejected.",
    'Refusing to use c:\\repo\\.claude\\worktrees\\agent-1 as an isolated worktree.',
  ];
  for (const text of refusals) {
    const d = digestLines(lines(use(1, 'Agent', { description: 'review' }, 'r1'), result(1, 'r1', text, true)));
    assert.equal(d.agents[0].result, 'refused', text);
    assert.ok(!d.flags.includes('agent_error'), text);
  }
});

test('an agent that fails for any other reason stays an error', T, () => {
  const d = digestLines(lines(use(1, 'Agent', { description: 'review' }, 'r1'), result(1, 'r1', 'API Error: 500 upstream', true)));
  assert.equal(d.agents[0].result, 'error');
  assert.ok(d.flags.includes('agent_error'));
});

test('digest: subagent transcripts add their checks and errors, tagged with the agent', T, () => {
  const sub = lines(use(0, 'Bash', { command: 'npm test' }, 's1'), result(0, 's1', 'Exit code 1', true));
  const d = digestLines(lines(human(0, 'go')), { subagents: [{ meta: { agentType: 'Explore', finished: false }, lines: sub }] });
  assert.deepEqual(d.checks.map((c) => [c.kind, c.exit, c.by]), [['test', 1, 'agent:Explore']]);
  assert.ok(d.flags.includes('agent_unfinished'));
});

test('subject: ticket, then PR, then plan, then branch, then adhoc', T, () => {
  const d = digestLines(richSession());
  assert.deepEqual(subjectOf(d, { repo: 'shop-app' }), { subject: 'ABC-12', from: 'ticket' });
  const pr = digestLines(lines(base({ ...human(0, 'review https://github.com/acme/shop-app/pull/77 now'), gitBranch: 'main' })));
  assert.deepEqual(subjectOf(pr, { repo: 'shop-app' }), { subject: 'pr-shop-app-77', from: 'pr' });
  const plan = digestLines(lines(base({ ...use(0, 'Write', { file_path: 'C:/p/changes/007-run-log/plan.md' }, 'w'), gitBranch: 'main' })));
  assert.deepEqual(subjectOf(plan, { repo: 'eos' }), { subject: 'plan-007', from: 'plan' });
  // A commit naming two keys counts the first only: "Plan 052 …: replaces the plan 051 counter" is plan 052's work.
  const two = { ...plan, commits: [{ subject: 'Plan 052 slice 2: replaces the plan 051 counter' }] };
  assert.equal(subjectOf(two, { repo: 'eos' }).subject, 'plan-052');
  const wip = digestLines(lines(base({ ...human(0, 'tidy up'), gitBranch: 'chore/Tidy Up_Things' })));
  assert.deepEqual(subjectOf(wip, { repo: 'shop-app' }), { subject: 'WIP-chore-tidy-up-things', from: 'branch' });
  const adhoc = digestLines(lines(base({ ...human(0, 'what is this'), gitBranch: 'main' })));
  assert.deepEqual(subjectOf(adhoc, { repo: 'shop-app' }), { subject: 'adhoc-shop-app-2026-11-07', from: 'adhoc' });
  const typed = digestLines(lines(base({ ...human(0, 'look at XYZ-9 please'), gitBranch: 'main' })));
  assert.deepEqual(subjectOf(typed, { repo: 'r', prefixes: ['xyz'] }), { subject: 'XYZ-9', from: 'ticket' });
  assert.equal(subjectOf(typed, { repo: 'r', prefixes: [] }).from, 'adhoc', 'a typed key with no registered prefix is not trusted');
  const near = { refs: { keys: [{ key: 'ABC-1', weight: 0, confirmed: true }], prs: [], plans: ['007'] }, branches: ['fix/ABC-12-login'] };
  assert.equal(subjectOf(near, { repo: 'r' }).subject, 'plan-007', 'review L1: ABC-1 is not on branch ABC-12');
});

test('subject (plan 013): a registered key cited in passing loses to the PR and the plan, and wins over the branch and ad hoc', T, () => {
  const heavy = { refs: { keys: [{ key: 'XYZ-7', weight: 9, confirmed: false }], prs: [], plans: ['001'] }, branches: ['main'] };
  assert.deepEqual(subjectOf(heavy, { repo: 'eos', prefixes: ['xyz'] }), { subject: 'XYZ-7', from: 'ticket' }, 'a key cited often stays strong');
  const cited = (o) => ({ refs: { keys: [{ key: 'XYZ-5', weight: 2, confirmed: false }], prs: [], plans: [], ...o }, branches: ['main'], started: '2026-11-07T12:00:00Z' });
  assert.deepEqual(subjectOf(cited({ plans: ['001'] }), { repo: 'eos', prefixes: ['xyz'] }), { subject: 'plan-001', from: 'plan' });
  assert.deepEqual(subjectOf(cited({ prs: [{ repo: 'shop-app', n: 4 }] }), { repo: 'eos', prefixes: ['xyz'] }), { subject: 'pr-shop-app-4', from: 'pr' });
  assert.deepEqual(subjectOf(cited({}), { repo: 'eos', prefixes: ['xyz'] }), { subject: 'XYZ-5', from: 'ticket' });
  const fetched = { ...cited({ plans: ['001'] }), refs: { keys: [{ key: 'XYZ-5', weight: 2, confirmed: true }], prs: [], plans: ['001'] } };
  assert.deepEqual(subjectOf(fetched, { repo: 'eos', prefixes: ['xyz'] }), { subject: 'XYZ-5', from: 'ticket' }, 'a fetched registered key stays strong');
  const onBranch = { ...cited({ plans: ['001'] }), branches: ['fix/XYZ-5-a'] };
  assert.deepEqual(subjectOf(onBranch, { repo: 'eos', prefixes: ['xyz'] }), { subject: 'XYZ-5', from: 'ticket' });
});

test('subject (plan 013): a key known only from the branch, never written in the session, loses to the PR and the plan', T, () => {
  // A main checkout parked on one ticket's branch: every session started there reviews other PRs.
  const parked = (o) => ({ refs: { keys: [{ key: 'ABC-12', weight: 0, confirmed: true }], prs: [], plans: [], ...o }, branches: ['fix/ABC-12-login'], started: '2026-11-07T12:00:00Z' });
  assert.deepEqual(subjectOf(parked({ prs: [{ repo: 'shop-app', n: 77 }] }), { repo: 'shop-app', prefixes: ['abc'] }), { subject: 'pr-shop-app-77', from: 'pr' });
  assert.deepEqual(subjectOf(parked({ plans: ['013'] }), { repo: 'eos', prefixes: ['abc'] }), { subject: 'plan-013', from: 'plan' });
  assert.deepEqual(subjectOf(parked({}), { repo: 'shop-app', prefixes: ['abc'] }), { subject: 'ABC-12', from: 'ticket' }, 'nothing better: the branch still names it');
  const written = parked({ prs: [{ repo: 'shop-app', n: 77 }] });
  written.refs.keys[0].weight = 2;
  assert.deepEqual(subjectOf(written, { repo: 'shop-app', prefixes: ['abc'] }), { subject: 'ABC-12', from: 'ticket' }, 'a key the session wrote, on its own branch, stays strong');
});

test('subject: a key confirmed only by a command in another repository loses to the plan the session edits', T, () => {
  const recs = lines(
    base({ ...use(0, 'Bash', { command: 'cd /tmp/demo && git checkout -qb fix/ABC-123-demo' }, 'g'), gitBranch: 'main' }),
    base({ ...result(0, 'g', 'ok'), gitBranch: 'main' }),
    base({ ...use(1, 'Write', { file_path: 'C:/p/changes/007-run-log/plan.md' }, 'w'), gitBranch: 'main' }),
  );
  const d = digestLines(recs);
  assert.deepEqual(subjectOf(d, { repo: 'eos', prefixes: [] }), { subject: 'plan-007', from: 'plan' });
  assert.deepEqual(subjectOf(d, { repo: 'eos', prefixes: ['abc'] }), { subject: 'ABC-123', from: 'ticket' }, 'a registered prefix still wins');
  const noPlan = digestLines(recs.slice(0, 2));
  assert.deepEqual(subjectOf(noPlan, { repo: 'eos', prefixes: [] }), { subject: 'ABC-123', from: 'ticket' }, 'with no plan the confirmed key is still the best guess');
});

test('digest: eval sessions are marked', T, () => {
  const d = digestLines(lines(base({ ...human(0, 'x'), cwd: 'C:/Users/me/AppData/Local/Temp/ai-kit-eval-1' })));
  assert.equal(d.eval, true);
  assert.equal(digestLines(richSession()).eval, false);
});

// --- files -------------------------------------------------------------------------------------------------

const made = [];
after(() => { for (const d of made) fs.rmSync(d, { recursive: true, force: true }); });

function tmpVault() {
  const v = fs.mkdtempSync(path.join(os.tmpdir(), 'runlog-vault-'));
  made.push(v);
  fs.mkdirSync(path.join(v, 'projects', 'shop'), { recursive: true });
  fs.writeFileSync(path.join(v, 'projects', 'shop', 'project.yaml'), 'id: shop\nbindings:\n  tracker:\n    key_prefix: ABC\n');
  return v;
}
function tmpTranscript(dir, id, recs, subagents = []) {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, `${id}.jsonl`);
  fs.writeFileSync(f, recs.join('\n') + '\n');
  if (subagents.length) {
    const sd = path.join(dir, id, 'subagents');
    fs.mkdirSync(sd, { recursive: true });
    subagents.forEach((s, i) => { fs.writeFileSync(path.join(sd, `agent-${i}.jsonl`), s.lines.join('\n')); fs.writeFileSync(path.join(sd, `agent-${i}.meta.json`), JSON.stringify(s.meta)); });
  }
  return f;
}

test('digestFile: writes <Vault>/projects/<project>/tickets/<subject>/logs/<date>-<session8>.yaml with one summary line', T, () => {
  const v = tmpVault();
  const f = tmpTranscript(path.join(v, 'tx'), 'sess-1234abcd-0000', richSession());
  const { file, digest } = digestFile(f, { vault: v, source: 'backfill' });
  assert.equal(path.relative(v, file).split(path.sep).join('/'), 'projects/shop/tickets/ABC-12/logs/2026-11-07-sess-123.yaml');
  const text = fs.readFileSync(file, 'utf8');
  assert.equal(text, toYaml(digest, { header: text.split('\n').filter((l) => l.startsWith('# ')).map((l) => l.slice(2)), inline: ['summary'] }));
  assert.match(text, /^# Run log: /);
  for (const l of ['v: 2', 'session: sess-1234abcd-0000', 'project: shop', 'subject: ABC-12', 'source: backfill']) assert.ok(text.split('\n').includes(l), l);
  const summary = text.split('\n').filter((l) => l.startsWith('summary: {'));
  assert.equal(summary.length, 1);
  for (const k of ['subject: ABC-12', 'agents: 2', 'agent_results: {ok: 1, error: 1}', 'checks: {green: 1, red: 2}', 'commits: 1', 'flags: [last_check_red']) assert.ok(summary[0].includes(k), k);
  assert.ok(!text.includes('SENTINEL-PROMPT-TEXT'));
});

test('digestFile (plan 013): a commit whose output hid its subject gets it from git by its SHA, in the session folder', T, () => {
  const v = tmpVault();
  const repo = path.join(v, 'repo');
  fs.mkdirSync(repo);
  const g = (...a) => spawnSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', windowsHide: true });
  g('init', '-q'); fs.writeFileSync(path.join(repo, 'a.txt'), 'a'); g('add', 'a.txt'); g('commit', '-qm', 'Add the first file');
  const sha = g('rev-parse', '--short', 'HEAD').stdout.trim();
  const recs = lines(
    base({ ...use(0, 'Bash', { command: 'git commit -F m.txt' }, 'c1'), cwd: repo, gitBranch: 'main' }),
    base({ ...result(0, 'c1', `[main ${sha}]`), cwd: repo, gitBranch: 'main' }), // a proxy cut the subject off
    base({ ...use(1, 'Bash', { command: 'git commit -F m.txt' }, 'c2'), cwd: repo, gitBranch: 'main' }),
    base({ ...result(1, 'c2', '[main 0000000] Kept from the output'), cwd: repo, gitBranch: 'main' }),
  );
  const { digest } = digestFile(tmpTranscript(path.join(v, 'tx'), 'sess-77', recs), { vault: v });
  assert.deepEqual(digest.commits.map((c) => c.subject), ['Add the first file', 'Kept from the output']);
});

test('digestFile: an unknown project goes to _unregistered; subagent files are read', T, () => {
  const v = tmpVault();
  const recs = lines(base({ ...human(0, 'hello'), gitBranch: 'main', cwd: 'C:/nowhere/tool' }));
  const sub = { meta: { agentType: 'Explore', finished: true }, lines: lines(use(0, 'Bash', { command: 'npm test' }, 'x'), result(0, 'x', 'fine')) };
  const f = tmpTranscript(path.join(v, 'tx'), 'sess-99', recs, [sub]);
  const { file, digest } = digestFile(f, { vault: v });
  assert.match(path.relative(v, file).split(path.sep).join('/'), /^projects\/_unregistered\/tickets\/adhoc-tool-2026-11-07\/logs\//);
  assert.equal(digest.checks.length, 1);
});

test('review M3: workflow agents are read and tagged with their workflow', T, () => {
  const v = tmpVault();
  const f = tmpTranscript(path.join(v, 'tx'), 'sess-wf', lines(human(0, 'go')));
  const wd = path.join(v, 'tx', 'sess-wf', 'subagents', 'workflows', 'wf_abc-123');
  fs.mkdirSync(wd, { recursive: true });
  fs.writeFileSync(path.join(wd, 'agent-w1.jsonl'), lines(base({ type: 'assistant', timestamp: ts(1), message: { id: 'w1', model: 'claude-opus-5-5', content: [], usage: { input_tokens: 4, output_tokens: 1 } } })).join('\n'));
  fs.writeFileSync(path.join(wd, 'agent-w1.meta.json'), JSON.stringify({ agentType: 'workflow-subagent', description: 'rewrite pr-review', finished: true }));
  fs.writeFileSync(path.join(wd, 'journal.jsonl'), '{}\n');
  const { digest } = digestFile(f, { vault: v });
  assert.deepEqual(digest.agents.map((a) => [a.type, a.desc, a.by, a.launch, a.result, a.tokens]), [['workflow-subagent', 'rewrite pr-review', 'workflow:wf_abc-123', 'workflow', 'ok', 5]]);
  assert.equal(digest.tokens_agents, 5);
});

test('review L4: writing a session never deletes another session whose id starts the same', T, () => {
  const v = tmpVault();
  const other = writeDigest(v, { v: 2, session: 'abcdef12-other-session', project: 'shop', subject: 'A-1', started: ts(0) });
  writeDigest(v, { v: 2, session: 'abcdef12', project: 'shop', subject: 'A-2', started: ts(0) });
  assert.ok(fs.existsSync(other));
});

test('writeDigest: idempotent, and a session that changes subject moves its file', T, () => {
  const v = tmpVault();
  const d = { v: 2, session: 'abcdef12-xyz', project: 'shop', subject: 'WIP-x', started: ts(0) };
  const old = path.join(v, 'projects', 'shop', 'tickets', 'OLD-1', 'logs', '2026-11-07-abcdef12.json');
  fs.mkdirSync(path.dirname(old), { recursive: true });
  fs.writeFileSync(old, JSON.stringify({ v: 1, session: 'abcdef12-xyz' }));
  const a = writeDigest(v, d);
  assert.ok(a.endsWith('.yaml'));
  assert.ok(!fs.existsSync(old), 'a v1 JSON digest of the same session is replaced');
  assert.equal(writeDigest(v, d), a);
  const b = writeDigest(v, { ...d, subject: 'ABC-1' });
  assert.ok(!fs.existsSync(a));
  assert.ok(fs.existsSync(b));
  assert.deepEqual(fs.readdirSync(path.join(v, 'projects', 'shop', 'tickets')), ['ABC-1'], 'the emptied subject folder is removed');
});

test('writeDigest: a subject folder that holds runs is kept when its last log moves away', T, () => {
  const v = tmpVault();
  const d = { v: 2, session: 'abcdef12-xyz', project: 'shop', subject: 'ABC-1', started: ts(0) };
  writeDigest(v, d);
  fs.mkdirSync(path.join(v, 'projects', 'shop', 'tickets', 'ABC-1', 'runs', 'bug-resolution-r1'), { recursive: true });
  writeDigest(v, { ...d, subject: 'ABC-2' });
  assert.deepEqual(fs.readdirSync(path.join(v, 'projects', 'shop', 'tickets', 'ABC-1')), ['runs'], 'only the emptied logs folder goes');
});

test('appendNote: one redacted YAML list item per note; a bad result is refused', T, () => {
  const v = tmpVault();
  const fake = ['abcdEFGH1234', 'abcdEFGH1234', 'abcdEFGH12'].join(''); // built at run time: no secret-shaped literal in the file
  const file = appendNote(v, { project: 'shop', subject: 'ABC-12', result: 'partial', left: 'e2e not run', wrong: `token=${fake} leaked`, candidate: 'run e2e first (E-G4)' });
  appendNote(v, { project: 'shop', subject: 'ABC-12', result: 'ok' });
  assert.ok(file.endsWith('notes.yaml'));
  const text = fs.readFileSync(file, 'utf8');
  const rows = text.trim().split('\n').filter((l) => !l.startsWith('#'));
  assert.equal(text.split('\n').filter((l) => l.startsWith('# ')).length > 0, true, 'a header says what the file is');
  assert.equal(rows.length, 2);
  assert.match(rows[0], /^- \{ts: "[^"]+", result: partial, left: "e2e not run", wrong: "[^"]*", candidate: "run e2e first \(E-G4\)"\}$/);
  assert.match(rows[1], /^- \{ts: "[^"]+", result: ok\}$/);
  assert.ok(!text.includes('abcdEFGH1234'));
  assert.throws(() => appendNote(v, { project: 'shop', subject: 'ABC-12', result: 'great' }), /result/);
  const out = appendNote(v, { project: '..', subject: '..', result: 'ok' });
  assert.ok(path.resolve(out).startsWith(path.resolve(v, 'projects')), 'review L2: no path escapes the projects tree');
});

test('appendNote (plan 013): a title and what was done, redacted and cut; abandoned is a result', T, () => {
  const v = tmpVault();
  const file = appendNote(v, { project: 'shop', subject: 'ABC-12', result: 'abandoned', title: `Locale fix ${'x'.repeat(200)}`, did: 'Reproduced with a red test, fixed the date format, retested green.' });
  const row = fs.readFileSync(file, 'utf8').trim().split('\n').at(-1);
  assert.match(row, /result: abandoned, title: "Locale fix x+…", did: "Reproduced with a red test, fixed the date format, retested green\."/);
  assert.ok(/title: "([^"]*)"/.exec(row)[1].length <= 80);
});

test('review M1: the note CLI links the harness session id', T, () => {
  const v = tmpVault();
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'log.mjs'), 'note', '--project', 'shop', '--subject', 'ABC-9', '--result', 'ok'],
    { env: { ...process.env, EOS_VAULT: v, CLAUDE_CODE_SESSION_ID: 'sess-from-harness' }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const text = fs.readFileSync(path.join(v, 'projects', 'shop', 'tickets', 'ABC-9', 'logs', 'notes.yaml'), 'utf8');
  assert.match(text, /session: sess-from-harness/);
});

test('plan 056: the note CLI writes the derived line of the run its session wrote to, once per run on a rerun', T, () => {
  const v = tmpVault();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'runlog-home-')); made.push(home); // no transcripts: never the real home
  const run = path.join(v, 'projects', 'shop', 'tickets', 'ABC-9', 'runs', 'bug-resolution-r1');
  fs.mkdirSync(run, { recursive: true });
  fs.writeFileSync(path.join(run, 'state.yaml'), 'playbook: "bug-resolution"\nsubject: "ABC-9"\nstatus: done\nstarted: "2026-11-02T10:00:00Z"\nupdated: "2026-11-02T10:40:00Z"\n');
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), `${JSON.stringify({ ts: '2026-11-02T10:40:00Z', kind: 'gate', id: 'G4', result: 'pass', session: 'sess-from-harness' })}\n`);
  const note = () => spawnSync(process.execPath, [path.join(import.meta.dirname, 'log.mjs'), 'note', '--project', 'shop', '--subject', 'ABC-9', '--result', 'ok'],
    { env: { ...process.env, EOS_VAULT: v, CLAUDE_CODE_SESSION_ID: 'sess-from-harness', HOME: home, USERPROFILE: home }, encoding: 'utf8', windowsHide: true });
  for (let i = 0; i < 2; i++) assert.equal(note().status, 0);
  const rows = fs.readFileSync(path.join(v, 'projects', 'shop', 'metrics', 'runs', '2026-11.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(rows.map((r) => [r.run, r.status, r.records.files]), [['shop/tickets/ABC-9/runs/bug-resolution-r1', 'done', 2]]);
});

test('plan 077 M1/M2/M4: the note derives the audit signals while the transcript exists; a failing derive only warns', T, () => {
  const v = tmpVault();
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'runlog-home-')); made.push(home);
  const run = path.join(v, 'projects', 'shop', 'tickets', 'ABC-9', 'runs', 'feature-development-r1');
  fs.mkdirSync(run, { recursive: true });
  fs.writeFileSync(path.join(run, 'state.yaml'), 'playbook: "feature-development"\nsubject: "ABC-9"\nstatus: done\nstarted: "2026-11-02T10:00:00Z"\nupdated: "2026-11-02T11:00:00Z"\n');
  const L = (o) => JSON.stringify({ session: 'sess-from-harness', ...o });
  fs.writeFileSync(path.join(run, 'ledger.jsonl'), [
    L({ ts: '2026-11-02T10:02:00Z', kind: 'step', step: 'S1' }),
    L({ ts: '2026-11-02T10:30:00Z', kind: 'gate', id: 'G3.4', result: 'pass' }),
    L({ ts: '2026-11-02T11:00:00Z', kind: 'gate', id: 'G-DOD', result: 'pass' }),
  ].join('\n') + '\n');
  fs.writeFileSync(path.join(run, 'refusals.jsonl'), `${JSON.stringify({ ts: '2026-11-02T10:20:00Z', kind: 'gate', id: 'G3.4', check: 'proof', problem: 'x' })}\n`);
  const tx = path.join(home, '.claude', 'projects', 'c--repo');
  fs.mkdirSync(tx, { recursive: true });
  fs.writeFileSync(path.join(tx, 'sess-from-harness.jsonl'), [
    { type: 'user', origin: { kind: 'human' }, timestamp: '2026-11-02T10:10:00.000Z', message: { content: 'please use the other layout instead' } },
    { type: 'assistant', timestamp: '2026-11-02T10:12:00.000Z', message: { id: 'm1', model: 'claude-sonnet-5-5', usage: { input_tokens: 1, output_tokens: 2, cache_read_input_tokens: 3, cache_creation_input_tokens: 4 }, content: [{ type: 'text', text: 'ok' }] } },
  ].map((o) => JSON.stringify(o)).join('\n') + '\n');
  const note = () => spawnSync(process.execPath, [path.join(import.meta.dirname, 'log.mjs'), 'note', '--project', 'shop', '--subject', 'ABC-9', '--result', 'ok'],
    { env: { ...process.env, EOS_VAULT: v, CLAUDE_CODE_SESSION_ID: 'sess-from-harness', HOME: home, USERPROFILE: home }, encoding: 'utf8', windowsHide: true });
  const first = note();
  assert.equal(first.status, 0, first.stderr);
  const [row] = fs.readFileSync(path.join(v, 'projects', 'shop', 'metrics', 'runs', '2026-11.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(row.owner.unprompted, [{ ts: '2026-11-02T10:10:00.000Z', step: 'S1' }]);
  assert.equal(row.phase_cost.phases.tests.calls, 1);
  assert.equal(row.phase_cost.phases.tests.cache_write, 4);
  assert.equal(row.refusals.by['G3.4/proof'], 1);
  assert.doesNotMatch(JSON.stringify(row), /other layout/);
  // the metrics folder is a file: the derive cannot write its line, and the note still succeeds
  fs.rmSync(path.join(v, 'projects', 'shop', 'metrics'), { recursive: true, force: true });
  fs.writeFileSync(path.join(v, 'projects', 'shop', 'metrics'), 'not a folder');
  const failed = note();
  assert.equal(failed.status, 0, 'a failing derive never fails the note');
  assert.match(failed.stderr, /derive:/);
});

// Plan 056 slice 3 (D2): a run writes no lessons; the note takes one candidate linked to its evidence, and the audit is nudged, never scheduled.
const runFolder = (v, subject, name, state) => {
  const d = path.join(v, 'projects', 'shop', 'tickets', subject, 'runs', name);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(d, 'state.yaml'), Object.entries(state).map(([k, x]) => `${k}: "${x}"`).join('\n') + '\n');
};

test('plan 056: the note CLI keeps a candidate, and has no lesson flag', T, () => {
  const v = tmpVault();
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'log.mjs'), 'note', '--project', 'shop', '--subject', 'ABC-7', '--result', 'partial', '--candidate', 'G1 failed twice on the login screen (E-G1)', '--lesson', 'old flag'],
    { env: { ...process.env, EOS_VAULT: v }, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  const text = fs.readFileSync(path.join(v, 'projects', 'shop', 'tickets', 'ABC-7', 'logs', 'notes.yaml'), 'utf8');
  assert.match(text, /candidate: "G1 failed twice on the login screen \(E-G1\)"/);
  assert.doesNotMatch(text, /lesson/);
  assert.doesNotMatch(fs.readFileSync(path.join(import.meta.dirname, 'log.mjs'), 'utf8'), /--lesson/);
});

test('plan 056: the note nudges the run audit once 10 runs closed since the last one', T, () => {
  const v = tmpVault();
  const note = () => spawnSync(process.execPath, [path.join(import.meta.dirname, 'log.mjs'), 'note', '--project', 'shop', '--subject', 'ABC-8', '--result', 'ok'],
    { env: { ...process.env, EOS_VAULT: v }, encoding: 'utf8', windowsHide: true }).stdout;
  runFolder(v, 'run-audit', 'run-audit-r1', { playbook: 'run-audit', status: 'done', started: '2026-11-10T10:00:00Z', updated: '2026-11-10T12:00:00Z' });
  runFolder(v, 'ABC-0', 'bug-resolution-r1', { status: 'done', updated: '2026-11-09T10:00:00Z' }); // before the audit
  runFolder(v, 'ABC-0', 'bug-resolution-r2', { status: 'active', updated: '2026-11-12T10:00:00Z' }); // still open
  for (let i = 1; i <= 9; i++) runFolder(v, `ABC-${i}`, 'bug-resolution-r1', { status: i % 2 ? 'done' : 'partial', updated: `2026-11-1${i % 8 + 1}T10:00:00Z` });
  assert.equal(auditNudge(v, 'shop'), null);
  assert.doesNotMatch(note(), /run-audit/);
  runFolder(v, 'ABC-10', 'feature-development-r1', { status: 'abandoned', updated: '2026-11-15T10:00:00Z' });
  assert.equal(auditNudge(v, 'shop'), '10 runs since the last audit: run /run-audit?');
  assert.match(note(), /^10 runs since the last audit: run \/run-audit\?$/m);
  runFolder(v, 'run-audit', 'run-audit-r2', { playbook: 'run-audit', status: 'active', started: '2026-11-16T10:00:00Z' });
  assert.equal(auditNudge(v, 'shop'), null, 'an audit started since resets the count');
});

test('plan 056: with no audit yet, every closed run counts', T, () => {
  const v = tmpVault();
  for (let i = 1; i <= 10; i++) runFolder(v, `ABC-${i}`, 'bug-resolution-r1', { status: 'done', updated: '2026-11-12T10:00:00Z' });
  assert.equal(auditNudge(v, 'shop'), '10 runs since the last audit: run /run-audit?');
  assert.equal(auditNudge(v, 'nobody'), null);
});

test('plan 056: SessionEnd starts the derived-line join, hidden and detached, only for a session a line already names', T, () => {
  const v = tmpVault();
  const f = tmpTranscript(path.join(v, 'tx'), 'sess-1234abcd-0000', richSession());
  const started = [];
  const spawnFn = (cmd, args, opts) => { started.push({ args, opts }); return { unref() {} }; };
  runHook(JSON.stringify({ hook_event_name: 'SessionEnd', transcript_path: f }), { vault: v, spawnFn });
  assert.deepEqual(started, [], 'no line names the session: nothing to join');
  const metrics = path.join(v, 'projects', 'shop', 'metrics', 'runs');
  fs.mkdirSync(metrics, { recursive: true });
  fs.writeFileSync(path.join(metrics, 'baseline.jsonl'), `${JSON.stringify({ session: 'sess-1234abcd-0000' })}\n`); // baseline.mjs's, not a derived line
  runHook(JSON.stringify({ hook_event_name: 'SessionEnd', transcript_path: f }), { vault: v, spawnFn });
  assert.deepEqual(started, [], 'only the month files hold derived lines');
  fs.writeFileSync(path.join(metrics, '2026-11.jsonl'), `${JSON.stringify({ v: 1, run: 'shop/tickets/ABC-12/runs/bug-resolution-r1', session_ids: ['sess-1234abcd-0000'] })}\n`);
  runHook(JSON.stringify({ hook_event_name: 'SessionEnd', transcript_path: f }), { vault: v, spawnFn });
  assert.equal(started.length, 1);
  const { args, opts } = started[0];
  assert.ok(args[0].endsWith(path.join('eval', 'collect.mjs')));
  assert.deepEqual(args.slice(1), ['derive', '--projects', path.join(v, 'projects'), '--project', 'shop', '--session', 'sess-1234abcd-0000', '--only-existing']);
  assert.equal(opts.windowsHide, true);
  assert.equal(opts.detached, true);
});

test('review M2 and M4: cursor marks merge, survive another writer, and match any spelling of the path', T, () => {
  const v = tmpVault();
  const root = path.join(v, 'claude-projects');
  const a = tmpTranscript(path.join(root, 'C--w'), 'sess-a', richSession());
  const b = tmpTranscript(path.join(root, 'C--w'), 'sess-b', richSession());
  // The hook gets the path with forward slashes; catch-up lists it with the platform's separator.
  runHook(JSON.stringify({ hook_event_name: 'SessionEnd', transcript_path: a.split(path.sep).join('/') }), { vault: v });
  runHook(JSON.stringify({ hook_event_name: 'SessionEnd', transcript_path: b }), { vault: v });
  const cursor = JSON.parse(fs.readFileSync(path.join(v, 'local', 'run-log-cursor.json'), 'utf8'));
  assert.equal(Object.keys(cursor).length, 2, 'the second mark keeps the first');
  assert.equal(catchup({ vault: v, projectsDir: root, days: 3650 }).digested, 0, 'nothing the hook digested is digested again');
  assert.deepEqual(fs.readdirSync(path.join(v, 'local')).filter((f) => f.endsWith('.tmp')), []);
});

test('plan 070: SessionEnd of a session in an in-repo project writes its digest to the artifacts root, with no Vault', T, () => {
  const repo = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'runlog-inrepo-')));
  made.push(repo);
  execFileSync('git', ['init', '-q', '-b', 'main', repo], { windowsHide: true });
  fs.mkdirSync(path.join(repo, '.eos'), { recursive: true });
  fs.writeFileSync(path.join(repo, '.eos', 'project.yaml'), 'id: team\nmode: in-repo\nbindings:\n  tracker: { key_prefix: [ABC] }\n');
  const recs = richSession().map((l) => JSON.stringify({ ...JSON.parse(l), cwd: repo.split(path.sep).join('/') }));
  const f = tmpTranscript(path.join(repo, '..', `${path.basename(repo)}-tx`), 'sess-inrepo-0001', recs);
  made.push(path.dirname(f));
  runHook(JSON.stringify({ hook_event_name: 'SessionEnd', transcript_path: f }), { vault: null, spawnFn: () => assert.fail('no Vault: nothing to join') });
  const logs = path.join(repo, '.git', 'eos-artifacts', 'tickets', 'ABC-12', 'logs');
  const files = fs.existsSync(logs) ? fs.readdirSync(logs).filter((x) => x.endsWith('.yaml')) : [];
  assert.equal(files.length, 1, `no digest under ${logs}`);
  const text = fs.readFileSync(path.join(logs, files[0]), 'utf8');
  assert.match(text, /^project: "?team"?$/m);
  assert.match(text, /^summary: /m);
});

test('review L5: Stop is not a digest event', T, () => {
  const v = tmpVault();
  const f = tmpTranscript(path.join(v, 'tx'), 'sess-1234abcd-0000', richSession());
  runHook(JSON.stringify({ hook_event_name: 'Stop', transcript_path: f }), { vault: v });
  assert.ok(!fs.existsSync(path.join(v, 'projects', 'shop', 'tickets')));
});

test('catchup: digests changed transcripts once, skips the given session, honours the limit', T, () => {
  const v = tmpVault();
  const root = path.join(v, 'claude-projects');
  tmpTranscript(path.join(root, 'C--work-shop'), 'sess-a', richSession());
  tmpTranscript(path.join(root, 'C--work-shop'), 'sess-b', richSession());
  tmpTranscript(path.join(root, 'C--work-shop'), 'sess-live', richSession());
  const first = catchup({ vault: v, projectsDir: root, skip: 'sess-live', days: 3650 });
  assert.equal(first.digested, 2);
  assert.equal(catchup({ vault: v, projectsDir: root, skip: 'sess-live', days: 3650 }).digested, 0);
  assert.ok(fs.existsSync(path.join(v, 'local', 'run-log-cursor.json')));
  const v2 = tmpVault();
  assert.equal(catchup({ vault: v2, projectsDir: root, days: 3650, limit: 1 }).digested, 1);
});

// Plan 104 S5: a live session's transcript is left to its own SessionEnd, so the catch-up never races its writes.
test('catchup: skips the transcripts of live sessions and digests them once they end', T, () => {
  const v = tmpVault();
  const root = path.join(v, 'claude-projects');
  tmpTranscript(path.join(root, 'C--work-shop'), 'sess-a', richSession());
  tmpTranscript(path.join(root, 'C--work-shop'), 'sess-running', richSession());
  assert.equal(catchup({ vault: v, projectsDir: root, days: 3650, live: new Set(['sess-running']) }).digested, 1);
  assert.equal(catchup({ vault: v, projectsDir: root, days: 3650, live: new Set() }).digested, 1, 'the ended session is digested next time');
});

test('hook: SessionEnd digests the transcript; garbage input never throws and prints nothing', T, () => {
  const v = tmpVault();
  const f = tmpTranscript(path.join(v, 'tx'), 'sess-1234abcd-0000', richSession());
  const out = [];
  const write = (s) => out.push(s);
  assert.equal(runHook(JSON.stringify({ hook_event_name: 'SessionEnd', session_id: 'sess-1234abcd-0000', transcript_path: f }), { vault: v, write }), 0);
  assert.ok(fs.existsSync(path.join(v, 'projects', 'shop', 'tickets', 'ABC-12', 'logs', '2026-11-07-sess-123.yaml')));
  const cursor = JSON.parse(fs.readFileSync(path.join(v, 'local', 'run-log-cursor.json'), 'utf8'));
  const key = process.platform === 'win32' ? path.resolve(f).toLowerCase() : path.resolve(f);
  assert.equal(cursor[key], fs.statSync(f).mtimeMs, 'the next catch-up does not digest it again');
  assert.equal(runHook('not json', { vault: v, write }), 0);
  assert.equal(runHook(JSON.stringify({ hook_event_name: 'SessionEnd', transcript_path: path.join(v, 'missing.jsonl') }), { vault: v, write }), 0);
  assert.deepEqual(out, []);
  const errors = fs.readFileSync(path.join(v, 'local', 'run-log-errors.log'), 'utf8');
  assert.match(errors, /JSON/);
  assert.doesNotMatch(errors, /missing\.jsonl/, 'a session that ended without a transcript has nothing to digest; that is no error');
});

test('redaction: option and user:password secrets go, long mixed-case keys go even with a slash; a long path stays', T, () => {
  // Fake values built at run time, so the repository's secret scanner sees no credential-shaped literal here.
  const pw = ['hun', 'ter2', 'xyz'].join(''), up = ['S3', 'cret', 'Pw'].join('');
  const key = ['AbCdEfGhIjKlMn', 'OpQrStUvWxYz0123456789Ab'].join('/');
  const urlKey = ['AbCdEfGhIjKlMnOpQrStUvWxYz', '0123456789'].join('');
  for (const [text, secret] of [[`mysql -u root --password ${pw} db`, pw], [`mysql --password="${pw}" db`, pw], [`curl -u admin:${up} https://x/api`, up],
    [`aws configure set secret ${key}`, key], [`curl https://x.example/api/v1/hooks/${urlKey}/run`, urlKey]]) {
    assert.ok(!redactText(text).includes(secret), `${secret} kept in: ${redactText(text)}`);
  }
  const p = 'C:/Users/PERESS~1/AppData/Local/Temp/claude/c60f3549949011ae/5c3faeb9-b62f-4bac-a5fb-abca90b62c98/scratchpad/x.md';
  // (A run of ten digits inside a hash still meets the phone-number rule of redact(); that rule is not this one.)
  assert.doesNotMatch(redactText(`cat ${p}`), /<redacted/, 'a Windows short name in a long path is not a secret');
  assert.match(redactText(`cat ${p}`), /PERESS~1\/AppData\/Local\/Temp\/claude\//);
  assert.equal(redactText('git checkout fix-abc-1234-room-drawer-current-jobs-cards'), 'git checkout fix-abc-1234-room-drawer-current-jobs-cards');
});

test('hook: SessionStart starts the catch-up and the PR sync (every 15 min), each detached, hidden and silent', T, () => {
  const v = tmpVault();
  const started = [];
  const spawnFn = (cmd, args, opts) => { started.push({ cmd, args, opts }); return { unref() {} }; };
  assert.equal(runHook(JSON.stringify({ hook_event_name: 'SessionStart', session_id: 'sess-1' }), { vault: v, spawnFn }), 0);
  assert.equal(started.length, 2);
  assert.deepEqual(started[0].args.slice(1), ['catchup', '--skip', 'sess-1']);
  assert.ok(started[1].args[0].split(path.sep).join('/').endsWith('tools/pr-sync/sync.mjs'));
  assert.deepEqual(started[1].args.slice(1), ['--every', '15']);
  for (const s of started) {
    assert.equal(s.cmd, process.execPath);
    assert.deepEqual([s.opts.detached, s.opts.stdio, s.opts.windowsHide, s.opts.env.EOS_VAULT], [true, 'ignore', true, v]);
  }
  // A spawn that throws never fails the session's start.
  assert.equal(runHook(JSON.stringify({ hook_event_name: 'SessionStart' }), { vault: v, spawnFn: () => { throw new Error('no node'); } }), 0);
});

// Plan 020 W1: a playbook the model could not invoke is loaded by reading its SKILL.md; the run log must still name it.
test('digest: a SKILL.md read from outside the session folder counts as a skill loaded by read', T, () => {
  const d = digestLines(lines(
    human(0, 'use the bug playbook'),
    use(1, 'Read', { file_path: 'C:\Projects\engineering-os\playbooks\bug-resolution\SKILL.md' }, 'r1'),
    result(1, 'r1', '1\t---\n2\tname: bug-resolution'),
    use(2, 'Read', { file_path: 'C:/work/shop-app/.claude/skills/zorkskill/SKILL.md' }, 'r2'),
    result(2, 'r2', 'inside the session folder: editing, not running'),
    use(3, 'Read', { file_path: 'C:/Projects/engineering-os/playbooks/bug-resolution/SKILL.md' }, 'r3'),
    result(3, 'r3', 'read again'),
  ));
  assert.deepEqual(d.skills.map((s) => [s.name, s.via, s.result]), [['bug-resolution', 'read', 'ok']]);
});

test('digest: base_context is the first turn input, the load before any work', T, () => {
  const turn = (min, id, u) => base({ type: 'assistant', timestamp: ts(min), message: { id, content: [{ type: 'text', text: 'x' }], usage: u } });
  const d = digestLines(lines(
    human(0, 'go'),
    turn(1, 'a1', { input_tokens: 3, cache_read_input_tokens: 30000, cache_creation_input_tokens: 53000, output_tokens: 9 }),
    turn(2, 'a2', { input_tokens: 1, cache_read_input_tokens: 90000, cache_creation_input_tokens: 500, output_tokens: 9 }),
  ));
  assert.equal(d.base_context, 83003);
  assert.equal(d.peak_context, 90501);
});

// Plan 039: a rename that fails (EPERM on Windows when two sessions write at once) must not leave its .tmp behind.
test('a digest whose rename fails leaves no .tmp file behind', () => {
  const v = tmpVault();
  const dir = path.join(v, 'projects', 'shop', 'tickets', 'T-9', 'logs');
  fs.mkdirSync(path.join(dir, '2026-11-10-deadbeef.yaml', 'held'), { recursive: true });
  assert.throws(() => writeDigest(v, { v: 2, session: 'deadbeef-x', project: 'shop', subject: 'T-9', started: '2026-11-10T00:00:00Z' }));
  assert.deepEqual(fs.readdirSync(dir).filter((f) => f.endsWith('.tmp')), []);
});

test('a cursor whose rename fails leaves no .tmp file behind', () => {
  const v = tmpVault();
  fs.mkdirSync(path.join(v, 'local', 'run-log-cursor.json', 'held'), { recursive: true });
  const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'runlog-projects-'));
  assert.throws(() => catchup({ vault: v, projectsDir: empty }));
  assert.deepEqual(fs.readdirSync(path.join(v, 'local')).filter((f) => f.endsWith('.tmp')), []);
});

// Plan 052 slice 2: the instruments stop distorting the numbers.
const NOVERDICT_HOOK = "The server-side auto mode classifier gave no verdict for Bash: a hook changed this call's input after auto mode reviewed it, so the review does not cover what would run. This is not a judgment that the action is unsafe.";
const NOVERDICT_PEER = "The server-side auto mode classifier gave no verdict for Bash: another call in this response was changed after auto mode reviewed it, or could not be confirmed unchanged, so this call's review no longer applies.";
const apiError = (min, text) => base({ type: 'assistant', isApiErrorMessage: true, error: 'rate_limit', timestamp: ts(min), message: { id: `api${min}`, model: '<synthetic>', content: [{ type: 'text', text }], usage: { input_tokens: 0, output_tokens: 0 } } });

test('plan 052: a classifier no-verdict is no denial; it counts as noverdict with its own flag', T, () => {
  const d = digestLines(lines(
    use(0, 'Bash', { command: 'git status' }, 'n1'), result(0, 'n1', NOVERDICT_HOOK, true),
    use(1, 'Bash', { command: 'git log' }, 'n2'), result(1, 'n2', NOVERDICT_PEER, true),
  ));
  assert.equal(d.denials, 0);
  assert.equal(d.noverdict, 2);
  assert.ok(d.flags.includes('noverdict'));
  assert.ok(!d.flags.includes('denied'));
  // A real classifier refusal and the owner's no stay denials.
  const r = digestLines(lines(
    use(0, 'Bash', { command: 'rm -rf x' }, 'r1'), result(0, 'r1', 'Permission for this action was denied by the Claude Code auto mode classifier.', true),
    use(1, 'Bash', { command: 'rm -rf y' }, 'r2'), result(1, 'r2', "The user doesn't want to proceed with this tool use.", true),
  ));
  assert.equal(r.denials, 2);
  assert.equal(r.noverdict, 0);
  assert.ok(r.flags.includes('denied') && !r.flags.includes('noverdict'));
});

test('plan 052: edit-before-read errors and usage-limit stops are counted, subagents included, and reach the summary', T, () => {
  const d = digestLines(lines(
    use(0, 'Edit', { file_path: 'C:/work/shop-app/a.ts' }, 'e1'), result(0, 'e1', '<tool_use_error>File has not been read yet. Read it first before writing to it.</tool_use_error>', true),
    apiError(1, "You've hit your 5-hour limit · resets 1:10pm (America/Sao_Paulo)"),
    apiError(2, 'API Error: 500 internal server error'),
  ), { subagents: [{ meta: { agentType: 'Explore' }, lines: lines(
    use(0, 'Write', { file_path: 'C:/work/shop-app/b.ts' }, 'e2'), result(0, 'e2', 'File has not been read yet. Read it first before writing to it.', true),
    apiError(3, "You've hit your session limit · resets 12:50pm (America/Sao_Paulo)"),
  ) }] });
  assert.equal(d.edit_before_read, 2);
  assert.equal(d.quota_hit, 2, 'a server error is no quota hit');
  assert.equal(d.quota_hit_at, ts(1), 'the moment of the first usage-limit error, for the cockpit\'s quota window');
  assert.ok(d.flags.includes('quota_hit'));
  const s = summaryOf(d);
  assert.equal(s.noverdict, 0);
  assert.equal(s.edit_before_read, 2);
  assert.equal(s.quota_hit, 2);
  const clean = digestLines(lines(human(0, 'hi')));
  assert.deepEqual([clean.noverdict, clean.edit_before_read, clean.quota_hit], [0, 0, 0]);
  assert.ok(!clean.flags.includes('quota_hit'));
});

test('plan 052: a plan or ticket the session committed wins over the most-cited key', T, () => {
  const cited = (commits) => ({ refs: { keys: [{ key: 'XYZ-7', weight: 9, confirmed: true }], prs: [{ repo: 'shop-app', n: 4 }], plans: ['001'] }, branches: ['main'], commits });
  assert.deepEqual(subjectOf(cited([{ subject: 'Plan 052 review 1: two Lows' }]), { repo: 'eos', prefixes: ['xyz'] }), { subject: 'plan-052', from: 'plan' });
  assert.deepEqual(subjectOf(cited([{ subject: 'fix(login): guard null (plan-033)' }]), { repo: 'eos', prefixes: ['xyz'] }), { subject: 'plan-033', from: 'plan' });
  assert.deepEqual(subjectOf(cited([{ subject: 'ABC-31: guard the null session' }]), { repo: 'eos', prefixes: ['xyz', 'abc'] }), { subject: 'ABC-31', from: 'ticket' });
  // The plan or ticket most commits name wins; a key with no registered prefix the session never cited is no ticket.
  assert.deepEqual(subjectOf(cited([{ subject: 'Plan 040: a' }, { subject: 'Plan 041: b' }, { subject: 'Plan 041: c' }]), { repo: 'eos', prefixes: ['xyz'] }).subject, 'plan-041');
  assert.deepEqual(subjectOf(cited([{ subject: 'Handle UTF-8 names' }]), { repo: 'eos', prefixes: ['xyz'] }), { subject: 'XYZ-7', from: 'ticket' });
  assert.deepEqual(subjectOf(cited([{ subject: 'fix: tidy' }, { sha: 'abc' }]), { repo: 'eos', prefixes: ['xyz'] }), { subject: 'XYZ-7', from: 'ticket' }, 'no plan or ticket committed: the existing order');
  // Read from the session's own commit output.
  const d = digestLines(lines(use(0, 'Bash', { command: 'git commit -F msg.txt' }, 'c1'), result(0, 'c1', '[main 1a2b3c4] Plan 052: instruments\n 2 files changed')));
  assert.equal(subjectOf(d, { repo: 'eos', prefixes: ['abc'] }).subject, 'plan-052');
});

// --- Plan 069 slice 4: digest and note records that serve the audit -----------------------------------------------------
test('plan 069 S4-4: a check keeps the meaningful command, past variable assignments, cd and Set-Location', T, () => {
  const cmdOf = (command, name = 'Bash') => digestLines(lines(use(0, name, { command }, 'c1'), result(0, 'c1', 'ok'))).checks[0].cmd;
  assert.equal(cmdOf('SP="C:/Users/x/AppData/Local/Temp/claude/abc/scratchpad"; R="C:/V/projects/a/runs/r"; cd "$R" && npx zorkbrowser test a.spec.ts --reporter=list'), 'npx zorkbrowser test a.spec.ts --reporter=list');
  assert.equal(cmdOf('$sp = "C:\\Users\\x\\scratchpad"; Set-Location C:\\repo\\e2e; npx zorkbrowser test b.spec.ts', 'PowerShell'), 'npx zorkbrowser test b.spec.ts');
  assert.equal(cmdOf('cd /c/repo/e2e && npm test -- login'), 'npm test -- login');
  assert.equal(cmdOf('cd /c/repo; D=/c/tmp\nnpx zorkrun a.test.ts'), 'npx zorkrun a.test.ts');
  assert.equal(cmdOf('PW_HEADLESS=1 npx zorkbrowser test a.spec.ts'), 'PW_HEADLESS=1 npx zorkbrowser test a.spec.ts', 'an env prefix of the command itself stays');
  assert.equal(cmdOf('npm test'), 'npm test');
});

test('plan 069 S4-4: a session driven through the SDK (turnOrigin sdk) counts its owner turns; a continuation summary and a notification do not', T, () => {
  const sdk = (min, text) => base({ type: 'user', turnOrigin: 'sdk', timestamp: ts(min), message: { role: 'user', content: typeof text === 'string' ? text : text } });
  const d = digestLines(lines(
    sdk(0, '<command-name>/bug-resolution</command-name><command-args>ABC-12</command-args>'),
    meta(0, 'Base directory for this skill: C:/skills/bug-resolution\n\n# Bug resolution v1'),
    sdk(2, [{ type: 'text', text: 'go ahead' }]),
    base({ type: 'user', origin: { kind: 'task-notification' }, turnOrigin: 'task_notification', timestamp: ts(3), message: { role: 'user', content: '<task-notification>done</task-notification>' } }),
    sdk(4, 'This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier part.'),
    sdk(5, [{ type: 'text', text: 'open the pr' }]),
  ));
  assert.equal(d.owner_turns, 3);
});

const runDir = (v, subject, name, started) => {
  const d = path.join(v, 'projects', 'shop', 'tickets', subject, 'runs', name);
  fs.mkdirSync(d, { recursive: true });
  if (started) fs.writeFileSync(path.join(d, 'state.yaml'), `playbook: "x"\nstarted: "${started}"\n`);
};
const lastRow = (file) => fs.readFileSync(file, 'utf8').trim().split('\n').at(-1);

test('plan 069 r2: a note run from inside a run folder of the Vault files under that folder\'s project, not _unregistered', T, () => {
  const v = tmpVault();
  runDir(v, 'doc-sample', 'doc-audit-r1', '2026-11-02T10:00:00Z');
  const cwd = path.join(v, 'projects', 'shop', 'tickets', 'doc-sample', 'runs', 'doc-audit-r1');
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'log.mjs'), 'note', '--subject', 'doc-sample', '--result', 'ok', '--cwd', cwd],
    { env: { ...process.env, EOS_VAULT: v, HOME: v, USERPROFILE: v }, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(v, 'projects', 'shop', 'tickets', 'doc-sample', 'logs', 'notes.yaml')), r.stdout);
  assert.ok(!fs.existsSync(path.join(v, 'projects', '_unregistered')), 'nothing under _unregistered');
});

test('plan 069 r2: the run folder is found when EOS_VAULT and the cwd spell the same folder differently (8.3 short name, junction)', T, () => {
  const v = tmpVault();
  runDir(v, 'doc-sample', 'doc-audit-r1', '2026-11-02T10:00:00Z');
  const alias = path.join(path.dirname(v), `${path.basename(v)}-alias`);
  fs.symlinkSync(v, alias, 'junction');
  try {
    const cwd = path.join(v, 'projects', 'shop', 'tickets', 'doc-sample', 'runs', 'doc-audit-r1');
    const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'log.mjs'), 'note', '--subject', 'doc-sample', '--result', 'ok', '--cwd', cwd],
      { env: { ...process.env, EOS_VAULT: alias, HOME: v, USERPROFILE: v }, encoding: 'utf8', windowsHide: true });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(fs.existsSync(path.join(v, 'projects', 'shop', 'tickets', 'doc-sample', 'logs', 'notes.yaml')), r.stdout);
    assert.ok(!fs.existsSync(path.join(v, 'projects', '_unregistered')), 'nothing under _unregistered');
  } finally { fs.rmSync(alias, { recursive: false, force: true }); }
});

test('plan 069 S4-5: a note carries the run it is about: given by --run, else the subject\'s newest run folder, else none', T, () => {
  const v = tmpVault();
  const none = appendNote(v, { project: 'shop', subject: 'ABC-20', result: 'ok' });
  assert.ok(!/run:/.test(lastRow(none)), 'no run folder: no run key');
  runDir(v, 'ABC-21', 'bug-resolution-r1', '2026-11-02T10:00:00Z');
  runDir(v, 'ABC-21', 'ticket-tester-r1', '2026-11-05T10:00:00Z');
  runDir(v, 'ABC-21', 'bug-resolution-r2', '2026-11-03T10:00:00Z');
  assert.match(lastRow(appendNote(v, { project: 'shop', subject: 'ABC-21', result: 'ok' })), /, run: ticket-tester-r1\b/, 'the newest by started');
  assert.match(lastRow(appendNote(v, { project: 'shop', subject: 'ABC-21', result: 'ok', run: 'bug-resolution-r2' })), /, run: bug-resolution-r2\b/, 'a given run wins');
  assert.throws(() => appendNote(v, { project: 'shop', subject: 'ABC-21', result: 'ok', run: '../x' }), /run/);
  const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'log.mjs'), 'note', '--project', 'shop', '--subject', 'ABC-21', '--result', 'ok', '--run', 'bug-resolution-r1'],
    { env: { ...process.env, EOS_VAULT: v, HOME: v, USERPROFILE: v }, encoding: 'utf8', windowsHide: true });
  assert.equal(r.status, 0, r.stderr);
  assert.match(lastRow(path.join(v, 'projects', 'shop', 'tickets', 'ABC-21', 'logs', 'notes.yaml')), /run: bug-resolution-r1\b/);
});

test('plan 069 review M5: without --run, a note takes the run this session wrote to, before the newest one', T, () => {
  const v = tmpVault();
  runDir(v, 'ABC-22', 'bug-resolution-r1', '2026-11-02T10:00:00Z');
  runDir(v, 'ABC-22', 'ticket-tester-r1', '2026-11-05T10:00:00Z');
  fs.writeFileSync(path.join(v, 'projects', 'shop', 'tickets', 'ABC-22', 'runs', 'bug-resolution-r1', 'ledger.jsonl'), '{"ts":"2026-11-02T10:01:00Z","kind":"step","step":"S1","result":"ok","session":"sess-a"}\n');
  assert.match(lastRow(appendNote(v, { project: 'shop', subject: 'ABC-22', result: 'ok', session: 'sess-a' })), /, run: bug-resolution-r1\b/);
  assert.match(lastRow(appendNote(v, { project: 'shop', subject: 'ABC-22', result: 'ok', session: 'other' })), /, run: ticket-tester-r1\b/);
});

// Plan 070 slice 3b/10: the team EDD fields, derived from the transcript, never written by the model (D5).
test('plan 070: docs_read lists the distinct repo-relative Markdown paths the session read, in order, subagents included', T, () => {
  const d = digestLines(lines(
    use(0, 'Read', { file_path: 'C:/work/shop-app/docs/standards/knowledge-entry.md' }, 'r1'), result(0, 'r1', 'text'),
    use(1, 'Read', { file_path: 'C:\\work\\shop-app\\playbooks\\run-audit\\SKILL.md' }, 'r2'), result(1, 'r2', 'text'),
    use(2, 'Read', { file_path: 'C:/work/shop-app/docs/standards/knowledge-entry.md' }, 'r3'), result(2, 'r3', 'text'),
    use(3, 'Read', { file_path: 'C:/work/shop-app/src/login.ts' }, 'r4'), result(3, 'r4', 'code'),
    use(4, 'Read', { file_path: 'C:/work/shop-app/README.md' }, 'r5'), result(4, 'r5', 'text'),
    use(5, 'Read', { file_path: 'C:/work/shop-app/.eos/knowledge/INDEX.md' }, 'r6'), result(5, 'r6', 'text'),
    use(6, 'Read', { file_path: 'C:/work/shop-app/src/docs/inner.md' }, 'r7'), result(6, 'r7', 'text'),
    use(7, 'Read', { file_path: 'C:/elsewhere/core/rules/core.md' }, 'r8'), result(7, 'r8', 'text'),
  ), { subagents: [{ meta: { agentType: 'Explore' }, lines: lines(use(8, 'Read', { file_path: 'C:/work/shop-app/knowledge/api.md' }, 's1'), result(8, 's1', 'text')) }] });
  assert.deepEqual(d.docs_read, ['docs/standards/knowledge-entry.md', 'playbooks/run-audit/SKILL.md', '.eos/knowledge/INDEX.md', 'rules/core.md', 'knowledge/api.md']);
  assert.equal(summaryOf(d).docs_read, 5);
  assert.deepEqual(digestLines(lines(human(0, 'hi'))).docs_read, []);
});

test('plan 070: docs_read is capped, with the dropped count', T, () => {
  const recs = [];
  for (let i = 0; i < 70; i++) recs.push(use(i, 'Read', { file_path: `C:/work/shop-app/docs/d${i}.md` }, `q${i}`), result(i, `q${i}`, 'text'));
  const d = digestLines(lines(...recs));
  assert.equal(d.docs_read.length, 50);
  assert.equal(d.docs_read_dropped, 20);
  assert.equal(d.docs_read[0], 'docs/d0.md');
});

test('plan 070: trajectory is the run-length-encoded sequence of {tool, status, agent}, no arguments and no text', T, () => {
  const d = digestLines(lines(
    human(0, SECRET_PROMPT),
    use(1, 'Read', { file_path: 'C:/work/shop-app/docs/a.md' }, 't1'), result(1, 't1', 'text'),
    use(2, 'Read', { file_path: 'C:/work/shop-app/docs/b.md' }, 't2'), result(2, 't2', 'text'),
    use(4, 'Bash', { command: 'npm test SENTINEL-CMD' }, 't3'), result(4, 't3', 'Exit code 1\nboom SENTINEL-OUT', true),
    use(5, 'Bash', { command: 'npm test' }, 't4'), result(5, 't4', 'ok'),
  ), { subagents: [{ meta: { agentType: 'Explore' }, lines: lines(use(3, 'Grep', { pattern: 'SENTINEL-GREP' }, 'g1'), result(3, 'g1', 'hit')) }] });
  assert.deepEqual(d.trajectory, [
    { tool: 'Read', status: 'ok', agent: 'main', n: 2 },
    { tool: 'Grep', status: 'ok', agent: 'Explore' },
    { tool: 'Bash', status: 'error', agent: 'main' },
    { tool: 'Bash', status: 'ok', agent: 'main' },
  ]);
  const s = JSON.stringify(d.trajectory);
  for (const leak of ['SENTINEL', 'npm test', 'a.md']) assert.ok(!s.includes(leak), `trajectory leaks ${leak}`);
  assert.deepEqual(digestLines(lines(human(0, 'hi'))).trajectory, []);
});

test('plan 070: a long trajectory is capped and says how many steps it dropped', T, () => {
  const recs = [];
  for (let i = 0; i < 300; i++) recs.push(use(i, i % 2 ? 'Read' : 'Grep', { file_path: `C:/work/shop-app/x${i}.ts` }, `z${i}`), result(i, `z${i}`, 'ok'));
  const d = digestLines(lines(...recs));
  assert.equal(d.trajectory.length, 80);
  assert.equal(d.trajectory_dropped, 220);
});

test('plan 070: the written digest carries docs_read and trajectory as YAML', T, () => {
  const out = toYaml(digestLines(lines(use(1, 'Read', { file_path: 'C:/work/shop-app/docs/a.md' }, 'y1'), result(1, 'y1', 'text'))));
  assert.match(out, /^docs_read: \[docs\/a\.md\]$/m);
  assert.match(out, /^trajectory:\n {2}- \{tool: Read, status: ok, agent: main\}$/m);
});
