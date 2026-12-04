// Starts the desk fixture servers hidden and detached; writes their PIDs to pids.json. `stop` stops them by PID.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const E = process.env.EVAL_DIR || (process.env.TEMP || '/tmp').split(String.fromCharCode(92)).join('/') + '/eos/eval-071';
fs.mkdirSync(path.join(E, 'logs'), { recursive: true });
const SERVER = 'C:/Projects/engineering-os/evals/fixtures/desk-app/server.mjs';
const pidsFile = path.join(E, 'pids.json');
if (process.argv[2] === 'stop') {
  const pids = JSON.parse(fs.readFileSync(pidsFile, 'utf8'));
  for (const [name, pid] of Object.entries(pids)) { try { process.kill(pid); console.log('stopped', name, pid); } catch { console.log('gone', name, pid); } }
  fs.rmSync(pidsFile);
} else {
  const list = { grade: [4501], build: [4510], A: [4511], B: [4512], C: [4513], 'base-106': [4526, 'DESK-106'], 'base-107': [4527, 'DESK-107'], 'base-108': [4528, 'DESK-108'] };
  const pids = {};
  for (const [name, [port, base]] of Object.entries(list)) {
    const out = fs.openSync(path.join(E, 'logs', `server-${name}.log`), 'a');
    const c = spawn(process.execPath, [SERVER, '--port', String(port), ...(base ? ['--base', base] : [])], { detached: true, windowsHide: true, stdio: ['ignore', out, out] });
    c.unref();
    pids[name] = c.pid;
  }
  fs.writeFileSync(pidsFile, JSON.stringify(pids, null, 1));
  console.log(pids);
}
