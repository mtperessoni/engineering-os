#!/usr/bin/env node
// session-start: the SessionStart hook of a repository install (plan 091). It does three reads and one append:
//   - prints the version and the update command of the install (`.eos/install.json`),
//   - prints the generated team rules, `$EOS_CORE` written as this install's own folder (`.eos/core`),
//   - appends `export EOS_CORE=...` to the file Claude Code names in CLAUDE_ENV_FILE, so the Bash commands of the skills
//     (`node "$EOS_CORE/tools/..."`) run this repository's copy, whatever the machine's own EOS_CORE says.
// Fails open: a missing file prints nothing and exits 0. It writes nothing but that env file.
import fs from 'node:fs';
import path from 'node:path';

const core = path.resolve(import.meta.dirname, '..', '..');
const coreSlash = core.replace(/\\/g, '/');
const repo = path.dirname(path.dirname(core));
try {
  const m = JSON.parse(fs.readFileSync(path.join(repo, '.eos', 'install.json'), 'utf8'));
  process.stdout.write(`engineering-os ${m.version} is installed in this repository (skills in .claude/skills, tools in .eos/core). Update: node .eos/core/tools/install/install.mjs update\n`);
} catch { /* no manifest: print the rules only */ }
try { process.stdout.write(fs.readFileSync(path.join(core, 'rules', 'team.md'), 'utf8').split('$EOS_CORE').join(coreSlash)); } catch { /* print nothing */ }
const envFile = process.env.CLAUDE_ENV_FILE;
if (envFile) {
  try {
    const line = `export EOS_CORE="${coreSlash}"\n`;
    const cur = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
    if (!cur.includes(line)) fs.appendFileSync(envFile, line);
  } catch { /* the skills then use the machine's own EOS_CORE */ }
}
