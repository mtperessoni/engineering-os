// rules: the `team` rule profile (plan 070 D11). Rule lines of rules/*.md are filtered by ID through profiles/<name>.yaml
// and written unchanged, so no rule text is forked (R-SSOT-01). Pure functions except readRules. Node, no dependencies.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '../lib/yaml-subset.mjs';

const RULE_LINE = /^(R-[A-Z0-9]+-\d+): (.+)$/;
const SOURCES = ['core.md', 'delivery.md', 'index.md']; // always-loaded first; index.md holds the rules loaded on their trigger

/** The rule lines of a Markdown text: `ID: sentence`. A table row and a merged ID (`merged into`) are not rules. An ID moved
 *  to the working defaults (`moved to`, plan 085) is, marked `moved`: the profile keeps or drops it like any rule, and a kept
 *  one ships its line, which names the section the plugin's copy of the working defaults holds. */
export function parseRules(text) {
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const m = RULE_LINE.exec(line);
    if (m && !/^merged into /.test(m[2])) out.push({ id: m[1], line, ...(/^moved to /.test(m[2]) ? { moved: true } : {}) });
  }
  return out;
}

/** Every rule of rules/{core,delivery,index}.md in that order; an ID twice is an error. */
export function readRules(rulesDir) {
  const out = []; const seen = new Set();
  for (const f of SOURCES) {
    const file = path.join(rulesDir, f);
    if (!fs.existsSync(file)) continue;
    for (const r of parseRules(fs.readFileSync(file, 'utf8'))) {
      if (seen.has(r.id)) throw new Error(`rule ${r.id} is defined twice (${f})`);
      seen.add(r.id); out.push(r);
    }
  }
  return out;
}

/** The profile: { name, preamble, rules: Map id -> { keep: true } | { keep: false, reason }, excludePlaybooks: Map name -> reason }. */
export function loadProfile(text) {
  const y = parse(text);
  if (!y.profile) throw new Error('the profile has no `profile:` name');
  const rules = new Map();
  for (const [id, v] of Object.entries(y.rules ?? {})) {
    if (v === 'keep') rules.set(id, { keep: true });
    else if (typeof v === 'string' && v.startsWith('drop:')) {
      const reason = v.slice(5).trim();
      if (!reason) throw new Error(`${id}: a dropped rule needs a reason`);
      rules.set(id, { keep: false, reason });
    } else throw new Error(`${id}: the value must be \`keep\` or \`drop: <reason>\``);
  }
  const excludePlaybooks = new Map();
  for (const [name, reason] of Object.entries(y.exclude_playbooks ?? {})) {
    if (typeof reason !== 'string' || !reason.trim()) throw new Error(`${name}: a playbook left out of the plugin needs a reason`);
    excludePlaybooks.set(name, reason.trim());
  }
  return { name: String(y.profile), preamble: String(y.preamble ?? ''), rules, excludePlaybooks };
}

/** Problems of a profile against the rules: a rule it does not list, an ID no rule has. */
export function checkProfile(profile, rules) {
  const ids = new Set(rules.map((r) => r.id));
  return [
    ...rules.filter((r) => !profile.rules.has(r.id)).map((r) => `${r.id} is not classified in the ${profile.name} profile`),
    ...[...profile.rules.keys()].filter((id) => !ids.has(id)).map((id) => `${id} is in the ${profile.name} profile but no rule has that ID`),
  ];
}

/** The kept rule lines, unchanged, in source order. */
export function filterRules(rules, profile) {
  return rules.filter((r) => profile.rules.get(r.id)?.keep).map((r) => r.line);
}

/** A rule line with each Core-root path of a shipped doc (`docs/...`, not already under a root) read from the plugin root,
 *  so a team session reads the plugin's copy, never its own repository's (plan 085 review). */
export function pluginDocPaths(line, docs = []) {
  let out = line;
  for (const d of docs) out = out.replace(new RegExp(`(?<![\\w}/.-])${d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g'), `\${CLAUDE_PLUGIN_ROOT}/${d}`);
  return out;
}

/** The text of the generated rules file; `docs` are the Core docs the plugin ships, named from its root. */
export function generateTeamRules(profile, rules, { docs = [] } = {}) {
  return [
    `<!-- generated from rules/*.md by tools/plugin/build.mjs through profiles/${profile.name}.yaml; never edit -->`,
    `# Engineering OS rules, profile ${profile.name}`,
    '',
    profile.preamble,
    '',
    ...filterRules(rules, profile).map((l) => pluginDocPaths(l, docs)),
    '',
  ].join('\n');
}
