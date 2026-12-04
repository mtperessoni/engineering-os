// Runs the eval queue: one `claude -p --agent <agent>` per run, hidden, at most 2 at a time and never two of one arm
// at once (each arm has one head server, whose login counter is read before and after each run).
//   node drive.mjs <queue.json>    queue: [{ name, arm, agent, cwd, brief, port, disallow? }]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const E = process.env.EVAL_DIR || (process.env.TEMP || '/tmp').split(String.fromCharCode(92)).join('/') + '/eos/eval-071';
fs.mkdirSync(path.join(E, 'logs'), { recursive: true });
const queue = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const runsFile = path.join(E, 'runs.tsv');
const logins = async (port) => { try { return JSON.stringify(await (await fetch(`http://127.0.0.1:${port}/api/debug/logins`)).json()); } catch (e) { return `err:${e.message}`; } };
const running = new Set();
let active = 0;
function start(r) {
  return new Promise(async (done) => {
    const before = await logins(r.port);
    const t0 = new Date().toISOString();
    const args = ['-p', '--agent', r.agent, '--model', 'claude-sonnet-5-5', '--permission-mode', 'bypassPermissions', '--add-dir', 'C:/Projects/engineering-os', '--add-dir', E, '--output-format', 'json'];
    if (r.disallow) args.push('--disallowedTools', ...r.disallow);
    const out = fs.openSync(path.join(E, 'logs', `${r.name}.json`), 'w');
    const err = fs.openSync(path.join(E, 'logs', `${r.name}.err`), 'w');
    const c = spawn('claude', args, { cwd: r.cwd, shell: true, windowsHide: true, stdio: ['pipe', out, err], env: { ...process.env, EOS_CORE: 'C:/Projects/engineering-os' } });
    c.stdin.end(fs.readFileSync(r.brief, 'utf8'));
    c.on('exit', async (code) => {
      const after = await logins(r.port);
      let session = '';
      try { session = JSON.parse(fs.readFileSync(path.join(E, 'logs', `${r.name}.json`), 'utf8')).session_id; } catch {}
      fs.appendFileSync(runsFile, [r.name, r.arm, session, t0, new Date().toISOString(), code, before, after].join('\t') + '\n');
      console.log(new Date().toISOString(), 'done', r.name, code);
      done();
    });
  });
}
const pending = [...queue];
await new Promise((all) => {
  const tick = () => {
    if (!pending.length && !active) return all();
    while (active < 2) {
      const i = pending.findIndex((r) => !running.has(r.arm));
      if (i < 0) break;
      const r = pending.splice(i, 1)[0];
      active++; running.add(r.arm);
      console.log(new Date().toISOString(), 'start', r.name);
      start(r).then(() => { active--; running.delete(r.arm); tick(); });
    }
  };
  tick();
});
