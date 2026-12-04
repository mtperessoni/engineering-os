// Lists each run's browser-tool calls (name and a short input) and its `npm run session` calls.
import fs from 'node:fs';
const W = process.env.EVAL_DIR || (process.env.TEMP || '/tmp').split(String.fromCharCode(92)).join('/') + '/eos/eval-071';
const CFG = (process.env.CLAUDE_CONFIG_DIR || (process.env.USERPROFILE || process.env.HOME) + '/.claude').split(String.fromCharCode(92)).join('/');
const files = new Map();
for (const d of fs.readdirSync(`${CFG}/projects`)) { try { for (const f of fs.readdirSync(`${CFG}/projects/${d}`)) if (f.endsWith('.jsonl')) files.set(f.slice(0, -6), `${CFG}/projects/${d}/${f}`); } catch {} }
const want = process.argv.slice(2);
for (const line of fs.readFileSync(`${W}/runs.tsv`, 'utf8').trim().split('\n')) {
  const [name, , session] = line.split('\t');
  if (want.length && !want.includes(name)) continue;
  console.log(`== ${name}`);
  for (const l of fs.readFileSync(files.get(session), 'utf8').trim().split('\n')) {
    let j; try { j = JSON.parse(l); } catch { continue; }
    for (const b of Array.isArray(j.message?.content) ? j.message.content : []) {
      if (b.type !== 'tool_use') continue;
      if (/^mcp__/.test(b.name)) console.log('  ', b.name.replace(/^mcp__\w+__/, ''), JSON.stringify(b.input).slice(0, 120));
      if (/npm run session/.test(String(b.input?.command))) console.log('   SESSION', String(b.input.command).slice(-50));
    }
  }
}
