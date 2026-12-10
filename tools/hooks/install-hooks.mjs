#!/usr/bin/env node
// install-hooks: registers Core's shell guard (guard.mjs: R-GIT-01, R-OPS-01, force push) as a PreToolUse hook of a Claude
// profile, and the tier check (tier-check.mjs: R-AGT-03's main tier, a question at a playbook's start, never a block; plan 075 C1)
// on SessionStart, PostModelSwitch and UserPromptSubmit, so the hard limits hold in every session of that profile (plan 076 slice 6, decision 1: the owner's R-SAFE-01
// yes of 2026-12-09), and adds the ask rules (ASK) of R-OUT-01's outward writes to its permissions (plan 078 decision 3;
// an ask rule still prompts in bypassPermissions mode). A profile is one config folder (`CLAUDE_CONFIG_DIR`, else ~/.claude) with its own settings.json, so
// run it once per profile you use, the cockpit's included (docs/guides/configure-projects.md, Accounts).
//   node tools/hooks/install-hooks.mjs [--settings <file>]... [--core <dir>] [--clickup-server <name>]... [--check]
//   --settings  a profile's settings.json (repeatable); default: $CLAUDE_CONFIG_DIR/settings.json, else ~/.claude/settings.json
//   --clickup-server  a project's own ClickUp MCP server name (repeatable); its write tools get the ask rules too
//   --core      the Core checkout the hook command names (default: the Core this file is in); run it from the main checkout
//   --check     writes nothing; exit 1 when a file lacks the hook or names another Core
// Idempotent: an entry whose command names a script of HOOKS is updated in place, never added twice; every other key
// and hook is kept, in order. A file that is not a JSON object is left untouched (exit 1). The previous bytes are kept as
// <file>.bak-install-hooks before a write. Exit 0 done, 1 a file not installed (or --check found one missing), 2 usage.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** The hooks this tool owns: event, tool matcher (none for an event without tools) and the Core script each runs. */
export const HOOKS = [
  { event: 'PreToolUse', matcher: 'Bash|PowerShell', script: 'tools/hooks/guard.mjs', timeout: 10 },
  ...['SessionStart', 'PostModelSwitch', 'UserPromptSubmit'].map((event) => ({ event, script: 'tools/hooks/tier-check.mjs', timeout: 10 })),
];

/** R-OUT-01's outward writes that no tool of Core refuses on its own: each gets the profile's permission prompt (plan 078
 *  decision 3, the owner's R-SAFE-01 yes; the list from changes/002-playbooks-v0.3/settings-proposal.md, approved then).
 *  Reads never prompt. Existing ask rules (git push, the Bitbucket API, Jira writes) are kept, not owned here. */
const CLICKUP_WRITES = ['create_task', 'update_task', 'delete_task', 'move_task', 'merge_tasks', 'create_task_comment', 'create_comment',
  'update_comment', 'delete_comment', 'add_tag_to_task', 'remove_tag_from_task', 'add_task_to_list', 'remove_task_from_list',
  'add_task_dependency', 'remove_task_dependency', 'add_task_link', 'remove_task_link', 'attach_task_file', 'request_attachment_upload',
  'create_document', 'create_document_page', 'update_document_page', 'create_folder', 'update_folder', 'create_list',
  'create_list_in_folder', 'update_list', 'create_space_tag', 'create_reminder', 'update_reminder', 'send_chat_message',
  'update_chat_message', 'delete_chat_message', 'react_to_chat_message', 'add_time_entry', 'start_time_tracking',
  'stop_time_tracking', 'execute_operator'];
const GH_PR = ['create', 'merge', 'review', 'edit', 'comment', 'close', 'ready', 'reopen'];
/** Each form a gh call reaches the shell in: plain or through the token proxy (`rtk gh`, `rtk proxy gh`), Bash or PowerShell. */
const ghForms = (rest) => ['Bash', 'PowerShell'].flatMap((t) => ['gh', 'rtk gh', 'rtk proxy gh'].map((pre) => `${t}(${pre} ${rest})`));
/** The ask rules for the claude.ai ClickUp connector plus each project's own ClickUp server (`--clickup-server`), whose name is
 *  the project's and so never written in Core. */
export const askRules = (clickupServers = []) => [
  ...GH_PR.flatMap((v) => ghForms(`pr ${v}*`)),
  ...['comment', 'create'].flatMap((v) => ghForms(`issue ${v}*`)), // gh issue comment also comments on a PR
  // A host API write through the CLI: a method or a body flag. A graphql read sent with -f prompts too, the price of
  // catching every write; a gh call a Node script makes is seen by no permission rule (review round 2 of plan 078).
  // A short flag follows a space, so a repository path holding "-f" is no match (review round 3); its value may be
  // attached (-XPOST, -fbody=x), so nothing is required after it (review round 4).
  ...['--method', '--field', '--raw-field', '--input'].flatMap((f) => ghForms(`api*${f}*`)),
  ...['-X', '-f', '-F'].flatMap((f) => ghForms(`api* ${f}*`)),
  ...['claude_ai_ClickUp', ...clickupServers].flatMap((s) => CLICKUP_WRITES.map((t) => `mcp__${s}__clickup_${t}`)),
  ...['createConfluencePage', 'updateConfluencePage', 'createConfluenceFooterComment', 'createConfluenceInlineComment'].map((t) => `mcp__atlassian-rovo__${t}`),
  'mcp__claude_ai_Google_Drive__share_file',
];
export const ASK = askRules();

/** { changed }: adds each ASK rule missing from settings.permissions.ask, after the ones already there. */
function mergeAsk(out, rules) {
  let changed = false;
  if (!out.permissions || typeof out.permissions !== 'object' || Array.isArray(out.permissions)) { out.permissions = {}; changed = true; }
  if (!Array.isArray(out.permissions.ask)) { out.permissions.ask = []; changed = true; }
  for (const r of rules) if (!out.permissions.ask.includes(r)) { out.permissions.ask.push(r); changed = true; }
  return changed;
}

const slash = (p) => String(p).replace(/\\/g, '/').replace(/\/+$/, '');
const commandOf = (core, script) => `node "${slash(core)}/${script}"`;
const owns = (entry, script) => Array.isArray(entry?.hooks) && entry.hooks.some((h) => typeof h?.command === 'string' && slash(h.command).includes(script));

/** The settings file of the profile this process runs in. */
export function defaultSettings(env = process.env, home = os.homedir()) {
  return env.CLAUDE_CONFIG_DIR ? path.join(env.CLAUDE_CONFIG_DIR, 'settings.json') : path.join(home, '.claude', 'settings.json');
}

/** { settings, changed }: `settings` with each hook of HOOKS present once, its command naming `core`. */
export function mergeHooks(settings, core, { clickupServers = [] } = {}) {
  const out = settings && typeof settings === 'object' && !Array.isArray(settings) ? settings : {};
  let changed = false;
  if (!out.hooks || typeof out.hooks !== 'object' || Array.isArray(out.hooks)) { out.hooks = {}; changed = true; }
  for (const h of HOOKS) {
    const hook = { type: 'command', command: commandOf(core, h.script), timeout: h.timeout };
    const ours = (x) => typeof x?.command === 'string' && slash(x.command).includes(h.script);
    const list = Array.isArray(out.hooks[h.event]) ? out.hooks[h.event] : (changed = true, out.hooks[h.event] = []);
    const at = list.findIndex((e) => owns(e, h.script));
    const fresh = () => (h.matcher ? { matcher: h.matcher, hooks: [hook] } : { hooks: [hook] });
    if (at < 0) { list.push(fresh()); changed = true; continue; }
    // Only the guard's own hook is rewritten: the entry's matcher and its other hooks stay (plan 076 final review F8). "*", an
    // empty matcher and none cover every tool (plan 077, F14). An entry whose matcher misses a tool of h.matcher loses the
    // guard to an entry of its own, so no shell is left unguarded and the entry's other hooks keep their matcher (F15).
    const entry = list[at];
    let covers = () => false;
    if (entry.matcher === undefined || entry.matcher === null || entry.matcher === '' || entry.matcher === '*') covers = () => true;
    else { try { const re = new RegExp(`^(?:${entry.matcher})$`); covers = (t) => re.test(t); } catch { /* not a regex: move */ } }
    if ((h.matcher ?? '').split('|').filter(Boolean).some((t) => !covers(t))) {
      const kept = entry.hooks.some((x) => !ours(x));
      for (let i = list.length - 1; i >= at; i--) {
        if (!owns(list[i], h.script)) continue;
        list[i].hooks = list[i].hooks.filter((x) => !ours(x));
        if (!list[i].hooks.length) list.splice(i, 1);
      }
      list.splice(kept ? at + 1 : at, 0, fresh());
      changed = true;
      continue;
    }
    const k = entry.hooks.findIndex(ours);
    if (JSON.stringify(entry.hooks[k]) !== JSON.stringify(hook)) { entry.hooks[k] = hook; changed = true; }
    for (let j = entry.hooks.length - 1; j > k; j--) if (ours(entry.hooks[j])) { entry.hooks.splice(j, 1); changed = true; }
    // A later copy of the hook is dropped; its entry goes only when nothing else is left in it.
    for (let i = list.length - 1; i > at; i--) {
      if (!owns(list[i], h.script)) continue;
      list[i].hooks = list[i].hooks.filter((x) => !ours(x)); changed = true;
      if (!list[i].hooks.length) list.splice(i, 1);
    }
  }
  if (mergeAsk(out, askRules(clickupServers))) changed = true;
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
export function installOne(file, core, { check = false, clickupServers = [] } = {}) {
  let cur = {};
  if (fs.existsSync(file)) {
    const text = fs.readFileSync(file, 'utf8');
    try { cur = JSON.parse(text.replace(/^﻿/, '')); } catch (e) { return new Error(`${file} is not valid JSON (${e.message}); left untouched`); }
    if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return new Error(`${file} is not a JSON object; left untouched`);
  }
  const { settings, changed } = mergeHooks(cur, core, { clickupServers });
  if (!changed) return 'unchanged';
  if (check) return 'missing';
  writeAtomic(file, `${JSON.stringify(settings, null, 2)}\n`);
  return 'installed';
}

function main(argv) {
  const files = []; const clickupServers = []; let core = path.resolve(import.meta.dirname, '..', '..'); let check = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--check') check = true;
    else if (a === '--clickup-server' && /^[\w-]+$/.test(argv[i + 1] ?? '')) clickupServers.push(argv[++i]);
    else if ((a === '--settings' || a === '--core') && argv[i + 1] !== undefined) { if (a === '--settings') files.push(path.resolve(argv[++i])); else core = path.resolve(argv[++i]); }
    else { console.error('usage: install-hooks.mjs [--settings <file>]... [--core <dir>] [--clickup-server <mcp server name>]... [--check]'); return 2; }
  }
  const absent = [...new Set(HOOKS.map((h) => h.script))].filter((s) => !fs.existsSync(path.join(core, s)));
  if (absent.length) { console.error(`install-hooks: ${core} holds no ${absent.join(', ')}; pass --core <the Core checkout>`); return 2; }
  if (!files.length) files.push(defaultSettings());
  let bad = 0;
  for (const f of files) {
    const r = installOne(f, core, { check, clickupServers });
    if (r instanceof Error) { console.error(`install-hooks: ${r.message}`); bad++; continue; }
    if (r === 'missing') bad++;
    console.log(`${r}: ${f}${r === 'missing' ? ' (a hook of HOOKS or an ask rule is absent, or a hook names another Core)' : ''}`);
  }
  return bad ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
