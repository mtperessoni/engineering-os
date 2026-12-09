#!/usr/bin/env node
// install-hooks: registers Core's shell guard (guard.mjs: R-GIT-01, R-OPS-01, force push) as a PreToolUse hook of a Claude
// profile, so the hard limits hold in every session of that profile (plan 076 slice 6, decision 1: the owner's R-SAFE-01
// yes of 2026-12-09). A profile is one config folder (`CLAUDE_CONFIG_DIR`, else ~/.claude) with its own settings.json, so
// run it once per profile you use, the cockpit's included (docs/guides/configure-projects.md, Accounts).
//   node tools/hooks/install-hooks.mjs [--settings <file>]... [--core <dir>] [--check]
//   --settings  a profile's settings.json (repeatable); default: $CLAUDE_CONFIG_DIR/settings.json, else ~/.claude/settings.json
//   --core      the Core checkout the hook command names (default: the Core this file is in); run it from the main checkout
//   --check     writes nothing; exit 1 when a file lacks the hook or names another Core
// Idempotent: an entry whose command names tools/hooks/guard.mjs is updated in place, never added twice; every other key
// and hook is kept, in order. A file that is not a JSON object is left untouched (exit 1). The previous bytes are kept as
// <file>.bak-install-hooks before a write. Exit 0 done, 1 a file not installed (or --check found one missing), 2 usage.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** The hooks this tool owns: event, tool matcher and the Core script each runs. */
export const HOOKS = [{ event: 'PreToolUse', matcher: 'Bash|PowerShell', script: 'tools/hooks/guard.mjs', timeout: 10 }];

const slash = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '');
const commandOf = (core, script) => `node "${slash(core)}/${script}"`;
const owns = (entry, script) => Array.isArray(entry?.hooks) && entry.hooks.some((h) => typeof h?.command === 'string' && slash(h.command).includes(script));

/** The settings file of the profile this process runs in. */
export function defaultSettings(env = process.env, home = os.homedir()) {
  return env.CLAUDE_CONFIG_DIR ? path.join(env.CLAUDE_CONFIG_DIR, 'settings.json') : path.join(home, '.claude', 'settings.json');
}

/** { settings, changed }: `settings` with each hook of HOOKS present once, its command naming `core`. */
export function mergeHooks(settings, core) {
  const out = settings && typeof settings === 'object' && !Array.isArray(settings) ? settings : {};
  let changed = false;
  if (!out.hooks || typeof out.hooks !== 'object' || Array.isArray(out.hooks)) { out.hooks = {}; changed = true; }
  for (const h of HOOKS) {
    const hook = { type: 'command', command: commandOf(core, h.script), timeout: h.timeout };
    const ours = (x) => typeof x?.command === 'string' && slash(x.command).includes(h.script);
    const list = Array.isArray(out.hooks[h.event]) ? out.hooks[h.event] : (changed = true, out.hooks[h.event] = []);
    const at = list.findIndex((e) => owns(e, h.script));
    if (at < 0) { list.push({ matcher: h.matcher, hooks: [hook] }); changed = true; continue; }
    // Only the guard's own hook is rewritten: the entry's matcher and its other hooks stay (plan 076 final review F8). "*", an
    // empty matcher and none cover every tool (plan 077, F14). An entry whose matcher misses a tool of h.matcher loses the
    // guard to an entry of its own, so no shell is left unguarded and the entry's other hooks keep their matcher (F15).
    const entry = list[at];
    let covers = () => false;
    if (entry.matcher === undefined || entry.matcher === null || entry.matcher === '' || entry.matcher === '*') covers = () => true;
    else { try { const re = new RegExp(`^(?:${entry.matcher})$`); covers = (t) => re.test(t); } catch { /* not a regex: move */ } }
    if (h.matcher.split('|').some((t) => !covers(t))) {
      const kept = entry.hooks.some((x) => !ours(x));
      for (let i = list.length - 1; i >= at; i--) {
        if (!owns(list[i], h.script)) continue;
        list[i].hooks = list[i].hooks.filter((x) => !ours(x));
        if (!list[i].hooks.length) list.splice(i, 1);
      }
      list.splice(kept ? at + 1 : at, 0, { matcher: h.matcher, hooks: [hook] });
      changed = true;
      continue;
    }
    const k = entry.hooks.findIndex(ours);
    if (JSON.stringify(entry.hooks[k]) !== JSON.stringify(hook)) { entry.hooks[k] = hook; changed = true; }
    for (let j = entry.hooks.length - 1; j > k; j--) if (ours(entry.hooks[j])) { entry.hooks.splice(j, 1); changed = true; }
    // A later copy of the guard is dropped; its entry goes only when nothing else is left in it.
    for (let i = list.length - 1; i > at; i--) {
      if (!owns(list[i], h.script)) continue;
      list[i].hooks = list[i].hooks.filter((x) => !ours(x)); changed = true;
      if (!list[i].hooks.length) list.splice(i, 1);
    }
  }
  return { settings: out, changed };
}

function writeAtomic(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) fs.copyFileSync(file, `${file}.bak-install-hooks`);
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

/** 'installed' | 'unchanged' | 'missing' (--check) | an Error for a file it will not touch. */
export function installOne(file, core, { check = false } = {}) {
  let cur = {};
  if (fs.existsSync(file)) {
    const text = fs.readFileSync(file, 'utf8');
    try { cur = JSON.parse(text.replace(/^﻿/, '')); } catch (e) { return new Error(`${file} is not valid JSON (${e.message}); left untouched`); }
    if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return new Error(`${file} is not a JSON object; left untouched`);
  }
  const { settings, changed } = mergeHooks(cur, core);
  if (!changed) return 'unchanged';
  if (check) return 'missing';
  writeAtomic(file, `${JSON.stringify(settings, null, 2)}\n`);
  return 'installed';
}

function main(argv) {
  const files = []; let core = path.resolve(import.meta.dirname, '..', '..'); let check = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') check = true;
    else if ((a === '--settings' || a === '--core') && argv[i + 1] !== undefined) { if (a === '--settings') files.push(path.resolve(argv[++i])); else core = path.resolve(argv[++i]); }
    else { console.error('usage: install-hooks.mjs [--settings <file>]... [--core <dir>] [--check]'); return 2; }
  }
  if (!fs.existsSync(path.join(core, 'tools', 'hooks', 'guard.mjs'))) { console.error(`install-hooks: ${core} holds no tools/hooks/guard.mjs; pass --core <the Core checkout>`); return 2; }
  if (!files.length) files.push(defaultSettings());
  let bad = 0;
  for (const f of files) {
    const r = installOne(f, core, { check });
    if (r instanceof Error) { console.error(`install-hooks: ${r.message}`); bad++; continue; }
    if (r === 'missing') bad++;
    console.log(`${r}: ${f}${r === 'missing' ? ' (the guard hook is absent or names another Core)' : ''}`);
  }
  return bad ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
