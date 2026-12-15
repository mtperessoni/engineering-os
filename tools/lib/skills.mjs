// skills: where the playbook files are for the tools that run beside them (plan 091). A tool runs from one of three layouts:
//   Core checkout        <core>/playbooks/<name>/..., <core>/playbooks/_shared/...
//   plugin               <plugin>/skills/<name>/..., shared files under <plugin>/skills/<any name>/shared/...
//   repository install   <repo>/.eos/core/tools/..., skills under <repo>/.claude/skills/<name>/, shared files once in
//                        <repo>/.claude/skills/_shared/ (plan 093)
// `playbookFile('_shared/state.yaml')` and `playbookFile('bug-resolution/assets/x.md')` give the file in whichever layout
// this copy of the tools sits in; null when it is nowhere.
import fs from 'node:fs';
import path from 'node:path';

const CORE = path.resolve(import.meta.dirname, '..', '..');

/** The folder holding `<name>/SKILL.md` for this layout, or null in a Core checkout. */
export function skillsDir(core = CORE) {
  const repoSkills = path.resolve(core, '..', '..', '.claude', 'skills');
  if (path.basename(core) === 'core' && path.basename(path.dirname(core)) === '.eos' && fs.existsSync(repoSkills)) return repoSkills;
  const pluginSkills = path.join(core, 'skills');
  return fs.existsSync(pluginSkills) ? pluginSkills : null;
}

/** A playbook file by its Core path under `playbooks/`: `<name>/<rest>` or `_shared/<rest>`. */
export function playbookFile(rel, core = CORE) {
  const direct = path.join(core, 'playbooks', ...rel.split('/'));
  if (fs.existsSync(direct)) return direct;
  const dir = skillsDir(core);
  if (!dir) return null;
  const [first, ...rest] = rel.split('/');
  if (first !== '_shared') { const f = path.join(dir, first, ...rest); return fs.existsSync(f) ? f : null; }
  const once = path.join(dir, '_shared', ...rest); // a repository install keeps one copy beside the skills (plan 093)
  if (fs.existsSync(once)) return once;
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!e.isDirectory()) continue;
    const f = path.join(dir, e.name, 'shared', ...rest);
    if (fs.existsSync(f)) return f;
  }
  return null;
}
