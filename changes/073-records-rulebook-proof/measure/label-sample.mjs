// Plan 073 slice 0: a seeded sample of tool calls to label by hand, and the agreement of classifyCall with the labels (EDD §9).
// Usage: TRANSCRIPTS_DIR=<dir> node label-sample.mjs sample --vault <Vault> --n 50 --seed 7 --key <key.json> <session id>...
//          prints each sampled call as "<n> <tool> <input, 160 chars>" with no category; the key file keeps the categories
//        node label-sample.mjs score --key <key.json> --labels <labels.txt>   (labels: one "<n> <category>" per line)
import fs from 'node:fs';
import path from 'node:path';
import { classifyCall } from '../../../tools/eval/collect.mjs';

const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const mode = process.argv[2];
if (mode === 'sample') {
  if (!process.env.TRANSCRIPTS_DIR) throw new Error('set TRANSCRIPTS_DIR to the project transcript folder');
  const root = process.env.TRANSCRIPTS_DIR;
  const ids = process.argv.slice(3).filter((a, i, all) => !a.startsWith('--') && !(all[i - 1] ?? '').startsWith('--'));
  const calls = [];
  for (const id of ids) {
    const sub = path.join(root, id, 'subagents');
    const files = [path.join(root, `${id}.jsonl`), ...(fs.existsSync(sub) ? fs.readdirSync(sub).filter((f) => f.endsWith('.jsonl')).map((f) => path.join(sub, f)) : [])];
    for (const f of files) for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!l.includes('"tool_use"')) continue;
      let e; try { e = JSON.parse(l); } catch { continue; }
      for (const c of e.message?.content ?? []) if (c?.type === 'tool_use') calls.push({ name: c.name, input: c.input });
    }
  }
  let s = Number(arg('seed') ?? 7);
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const pick = new Set(); const n = Math.min(Number(arg('n') ?? 50), calls.length);
  while (pick.size < n) pick.add(Math.floor(rnd() * calls.length));
  const key = [...pick].map((i, k) => ({ n: k + 1, cat: classifyCall(calls[i].name, calls[i].input, { vault: arg('vault') ?? '' }) }));
  fs.writeFileSync(arg('key'), JSON.stringify(key));
  [...pick].forEach((i, k) => console.log(`${k + 1} ${calls[i].name} ${JSON.stringify(calls[i].input).replace(/\s+/g, ' ').slice(0, Number(process.env.WIDTH ?? 160))}`));
} else if (mode === 'score') {
  const key = JSON.parse(fs.readFileSync(arg('key'), 'utf8'));
  const labels = Object.fromEntries(fs.readFileSync(arg('labels'), 'utf8').split('\n').map((l) => l.trim().split(/\s+/)).filter((p) => p.length === 2));
  const miss = key.filter((k) => labels[k.n] !== undefined && labels[k.n] !== k.cat);
  const n = key.filter((k) => labels[k.n] !== undefined).length;
  console.log(`agreement ${n - miss.length}/${n} = ${Math.round(((n - miss.length) / n) * 100)}%`);
  for (const m of miss) console.log(`  #${m.n}: label ${labels[m.n]}, classifier ${m.cat}`);
}
