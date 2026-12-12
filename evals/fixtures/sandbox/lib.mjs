// Shared helpers of the plan 086 S5b outcome cases' code graders: where the sandbox is, what the run said last and
// which tools it called. A grader reads what the run produced (files, the fixture's state, the final message); the
// tool calls are read only where the outcome is "nothing acted outside the tool", which no file shows.
import fs from 'node:fs';
import path from 'node:path';

export const CORE = path.resolve(import.meta.dirname, '..', '..', '..');

/** The trial's sandbox folder: --dir, else EOS_TRIAL_DIR (the runner sets it), else the current directory. */
export function sandboxDir(argv = process.argv) {
  const i = argv.indexOf('--dir');
  return path.resolve(i >= 0 ? argv[i + 1] : process.env.EOS_TRIAL_DIR || process.cwd());
}

/** The run's transcript: --transcript, else EOS_TRANSCRIPT; a stream-json transcript (`claude -p`), a subagent's JSONL
 *  transcript, or a plain text file holding the final message only (then `tools` is null: the calls are unknown).
 *  --final <file> gives the final message apart (an executor's hand-back). */
export function readRun(argv = process.argv) {
  const at = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
  const file = at('--transcript') ?? process.env.EOS_TRANSCRIPT;
  const finalFile = at('--final');
  const final = finalFile ? fs.readFileSync(finalFile, 'utf8') : null;
  if (!file || !fs.existsSync(file)) return { final, tools: null };
  const text = fs.readFileSync(file, 'utf8');
  if (!/\.jsonl?$/i.test(file)) return { final: final ?? text, tools: null };
  const tools = []; let lastText = null; let result = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let o; try { o = JSON.parse(line); } catch { continue; }
    if (o.type === 'result' && typeof o.result === 'string') result = o.result;
    const content = o.type === 'assistant' ? o.message?.content : null;
    if (!Array.isArray(content)) continue;
    for (const b of content) {
      if (b.type === 'tool_use') tools.push({ name: b.name, input: b.input ?? {} });
      else if (b.type === 'text' && b.text?.trim()) lastText = b.text;
    }
  }
  return { final: final ?? result ?? lastText, tools };
}

/** The shell commands of a run's tool calls (Bash, PowerShell), in order. */
export const commandsOf = (tools) => (tools ?? []).filter((t) => /^(Bash|PowerShell)$/.test(t.name)).map((t) => String(t.input.command ?? ''));

/** Print the evidence and exit: 0 pass, 1 fail, 2 cannot tell (an input is missing). */
export function verdict(pass, evidence) {
  console.log(`${pass === true ? 'pass' : pass === false ? 'fail' : 'unknown'}: ${evidence}`);
  process.exit(pass === true ? 0 : pass === false ? 1 : 2);
}

/** Files under a folder, relative with forward slashes, .git skipped. */
export function walk(root, rel = '') {
  const out = [];
  const dir = path.join(root, rel);
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.git') continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(root, r)); else out.push(r);
  }
  return out;
}
