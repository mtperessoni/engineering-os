// Model tiers of a run (plan 065 slice A): which model each dispatch and the main thread ran on, and the R-AGT-03 verdict.
// The tier lives in the agent type (agents/eos-*.md frontmatter); an eos dispatch that passes `model` or `effort` overrides
// it, and a general-purpose fallback must carry `tier: deep|balanced` in its prompt and the matching model. Read-only.
import fs from 'node:fs';
import path from 'node:path';
import { messageCost } from '../cockpit/prices.mjs';

/** deep, balanced or light for a model id or alias; null when unknown. */
export function tierOf(model) {
  const m = String(model ?? '').toLowerCase();
  if (/opus|fable|mythos/.test(m)) return 'deep';
  if (/sonnet/.test(m)) return 'balanced';
  if (/haiku/.test(m)) return 'light';
  return null;
}

/** type -> tier, from the `model:` line of each agents/*.md frontmatter. */
export function agentTiers(dir) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const fm = /^---\n([\s\S]*?)\n---/.exec(fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n'))?.[1] ?? '';
    const name = /^name:\s*(\S+)/m.exec(fm)?.[1];
    const tier = tierOf(/^model:\s*(\S+)/m.exec(fm)?.[1]);
    if (name && tier) out[name] = tier;
  }
  return out;
}

/** playbook -> its main thread's tier, from the `eos-main-tier` metadata of each playbooks/<name>/SKILL.md. */
export function mainTiers(dir) {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const f = path.join(dir, name, 'SKILL.md');
    if (!fs.existsSync(f)) continue;
    const tier = /^\s*eos-main-tier:\s*"?(deep|balanced|light)"?/m.exec(fs.readFileSync(f, 'utf8'))?.[1];
    if (tier) out[name] = tier;
  }
  return out;
}

/** The tier a dispatch prompt opens with (`tier: deep` on its first non-empty line), or null. */
export function promptTier(prompt) {
  const first = String(prompt ?? '').split('\n').find((l) => l.trim()) ?? '';
  return /^\s*tier:\s*(deep|balanced)\b/i.exec(first)?.[1]?.toLowerCase() ?? null;
}

const ms = (s) => Date.parse(s);
const lineObjs = (file) => fs.readFileSync(file, 'utf8').split('\n').flatMap((l) => { if (!l || l[0] !== '{') return []; try { return [JSON.parse(l)]; } catch { return []; } });

/** Dispatches, the main thread's model per API message, and each subagent's models and cost, inside [from, to] (ms). */
export function scanTiers(file, from = -Infinity, to = Infinity) {
  const inside = (e) => { const t = ms(e.timestamp); return !Number.isNaN(t) && t >= from && t <= to; };
  const dispatches = []; const mainModels = {}; const seen = new Set(); const seenTool = new Set();
  for (const e of lineObjs(file)) {
    if (e.type !== 'assistant' || e.isSidechain === true || !inside(e)) continue;
    const m = e.message ?? {};
    if (m.id && !seen.has(m.id) && m.model && m.model !== '<synthetic>') { seen.add(m.id); mainModels[m.model] = (mainModels[m.model] ?? 0) + 1; }
    for (const c of Array.isArray(m.content) ? m.content : []) {
      if (c?.type !== 'tool_use' || !['Agent', 'Task'].includes(c.name) || seenTool.has(c.id)) continue;
      seenTool.add(c.id);
      const i = c.input ?? {};
      dispatches.push({ ts: e.timestamp, type: i.subagent_type ?? 'general-purpose', model: i.model ?? null, effort: i.effort ?? null, tier: promptTier(i.prompt), description: String(i.description ?? '').slice(0, 80) });
    }
  }
  const agents = [];
  const sub = path.join(file.slice(0, -'.jsonl'.length), 'subagents');
  if (fs.existsSync(sub)) {
    for (const f of fs.readdirSync(sub).filter((x) => /^agent-.*\.jsonl$/.test(x)).sort()) {
      let meta = {}; try { meta = JSON.parse(fs.readFileSync(path.join(sub, f.replace(/\.jsonl$/, '.meta.json')), 'utf8')); } catch { /* no meta */ }
      const ids = new Set(); const models = new Set(); let usd = 0;
      for (const e of lineObjs(path.join(sub, f))) {
        const m = e.message;
        if (e.type !== 'assistant' || !m?.usage || !m.id || ids.has(m.id) || !inside(e) || m.model === '<synthetic>') continue;
        ids.add(m.id); models.add(m.model);
        const c = messageCost(m.model, m.usage);
        usd = usd === null || c === null ? null : usd + c;
      }
      if (ids.size) agents.push({ type: meta.agentType ?? null, description: String(meta.description ?? '').slice(0, 80), models: [...models], usd: usd === null ? null : Math.round(usd * 10000) / 10000 });
    }
  }
  return { dispatches, main_models: mainModels, agents };
}

const ALIAS = { deep: 'opus', balanced: 'sonnet' };

/** R-AGT-03: an eos dispatch never overrides its type's tier; a general-purpose one declares its tier and passes its model. */
export function tierVerdict(dispatches, types) {
  if (!dispatches.length) return { v: 'n/a', why: 'no dispatch' };
  const bad = [];
  for (const d of dispatches) {
    if (/^eos-/.test(d.type)) {
      if (d.model || d.effort) bad.push(`${d.type} "${d.description}": ${d.model ? `model ${d.model}` : `effort ${d.effort}`} override of its ${types[d.type] ?? 'unknown'} tier`);
    } else if (d.type === 'general-purpose') {
      if (!d.tier) bad.push(`general-purpose "${d.description}": no tier line in its prompt`);
      else if (tierOf(d.model) !== d.tier) bad.push(`general-purpose "${d.description}": tier ${d.tier} but model ${d.model ?? 'inherited'} (pass ${ALIAS[d.tier]})`);
    }
  }
  return bad.length ? { v: 'fail', why: `${bad.length} of ${dispatches.length} dispatch(es): ${bad[0]}`.slice(0, 220) } : { v: 'pass', why: `${dispatches.length} dispatch(es) on their tier` };
}
