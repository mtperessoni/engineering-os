#!/usr/bin/env node
// session-context: SessionStart hook (plan 003 W3.2). Prints at most three short lines the agent needs before its
// first step: the active project and where its maps and knowledge index are, and whether the installed playbooks
// drifted from Core. Fails open: any error prints nothing and exits 0. Budget: about 100 tokens.
//   echo '{"cwd":"C:/repo"}' | node tools/hooks/session-context.mjs [--vault <dir>] [--skills <dir>]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveProject } from '../which-lite.mjs';
import { locateVault } from '../lib/locate.mjs';
import { drift } from '../install-skill.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');
const fwd = (p) => p.replace(/\\/g, '/');

/** The context lines for a working directory. */
export function contextLines({ vault, cwd, core = CORE, skills }) {
  const lines = [];
  const res = vault ? resolveProject({ vault, cwd }) : { status: 1 };
  if (res.status === 0) {
    const dir = `${fwd(vault)}/projects/${res.project.dir}`;
    const has = (f) => fs.existsSync(path.join(vault, 'projects', res.project.dir, f));
    const maps = ['environment.md', 'conventions.md'].filter(has);
    const repo = res.repo === '?' ? `repo ? (${res.candidates.join(', ')})` : `repo ${res.repo}`;
    lines.push(`engineering-os: project ${res.project.id}, ${repo}. Maps: ${maps.length ? maps.map((m) => `${dir}/${m}`).join(', ') : 'none'}. Knowledge: ${has('INDEX.md') ? `${dir}/INDEX.md (search it before guessing a project fact)` : 'no index yet'}.`);
  } else if (res.status === 2) lines.push('engineering-os: the project of this directory is ambiguous; which-lite --hint <PR or ticket URL> settles it.');
  const root = path.join(core, 'playbooks');
  if (skills && fs.existsSync(root)) {
    const drifted = fs.readdirSync(root, { withFileTypes: true })
      .filter((d) => d.isDirectory() && fs.existsSync(path.join(root, d.name, 'SKILL.md')))
      .map((d) => d.name)
      .filter((n) => {
        try { const x = drift(path.join(root, n), path.join(skills, n)); return x.missing.length + x.changed.length + x.stale.length > 0; } catch { return true; } // unreadable counts as drifted
      });
    if (drifted.length) lines.push(`engineering-os: installed playbooks differ from Core: ${drifted.join(', ')}. Reinstall with tools/install-skill.mjs before running them.`);
  }
  return lines;
}

function main(argv) {
  try {
    const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
    let input = {};
    try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { input = {}; }
    const vault = opt('--vault') ?? locateVault({ env: process.env, core: CORE }).vault;
    const skills = opt('--skills') ?? path.join(os.homedir(), '.claude', 'skills');
    const lines = contextLines({ vault: vault && path.resolve(vault), cwd: path.resolve(input.cwd ?? process.cwd()), skills });
    if (lines.length) process.stdout.write(lines.join('\n') + '\n');
  } catch { /* fail open */ }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
