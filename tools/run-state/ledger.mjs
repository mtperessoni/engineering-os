#!/usr/bin/env node
// ledger: the run's append-only history (run contract §4). Node, no dependencies.
//   node ledger.mjs append <run> <kind> <json | @file | ->   validate the kind's fields, add ts, append one line
//   node ledger.mjs has <run> --kind <kind> [--<field> <value>]...   exit 0 when a matching line exists (prints it), 1 when none
//   node ledger.mjs validate <run>                                 state.yaml in the subset with its keys; every ledger line valid
// Exit 2 on a usage error, a refused entry or a ledger it cannot read: `has` fails closed, so a corrupt ledger never
// reads as "not done" before an outward action.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from '../lib/yaml-subset.mjs';

const LEDGER = 'ledger.jsonl';
const STATE = 'state.yaml';
const STR = 'string';
const NUM = 'number';
const ID = 'id'; // string or number
const LIST = 'list';

/** Each kind: required fields with their type, and enums where the contract fixes the values. Extra fields are kept. */
export const KINDS = {
  step: { required: ['step', 'result'], types: { step: STR, result: STR } },
  gate: { required: ['id', 'result', 'evidence'], types: { id: STR, result: STR, evidence: STR }, enums: { result: ['pass', 'fail', 'waiting'] } },
  answer: { required: ['sheet', 'item', 'verbatim'], types: { sheet: STR, item: ID, verbatim: STR } },
  side_effect: { required: ['action', 'target', 'host_id'], types: { action: STR, target: STR, host_id: ID } },
  evidence: { required: ['id', 'claim', 'status', 'artifact'], types: { id: STR, claim: STR, status: STR, artifact: STR }, enums: { status: ['confirmed', 'probable', 'unverified', 'refuted'] } },
  process: { required: ['pid', 'command', 'event'], types: { pid: NUM, command: STR, event: STR }, enums: { event: ['started', 'stopped'] } },
  review: { required: ['round', 'critical', 'high', 'medium', 'low', 'result'], types: { round: NUM, critical: NUM, high: NUM, medium: NUM, low: NUM, result: STR } },
  baseline: { required: ['repo', 'sha', 'file', 'failing', 'status'], types: { repo: STR, sha: STR, file: STR, failing: LIST, status: STR }, enums: { status: ['running', 'done'] } },
  learning: { required: ['candidate', 'destination'], types: { candidate: STR, destination: STR } },
};

export const STATE_KEYS = ['playbook', 'subject', 'run', 'previous', 'status', 'next', 'started', 'elapsed_min', 'stop_at_min', 'route', 'repos', 'handoff'];
export const STATUS = ['active', 'waiting-human', 'blocked', 'done', 'partial', 'abandoned'];
const REPO_KEYS = ['base', 'anchor', 'worktree'];

// Credential shapes that must never reach the ledger (contract §4a); the caller redacts before appending.
const CREDENTIAL = [/\b(?:Bearer|Basic)\s+[A-Za-z0-9+/_.=-]{12,}/, /\beyJ[\w-]{4,}\.[\w-]{4,}\.[\w-]*/, /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\/\/[^/\s:@]+:[^/\s@]+@/];

function typeOk(type, v) {
  if (type === STR) return typeof v === 'string' && v.trim() !== '';
  if (type === NUM) return Number.isInteger(v) && v >= 0;
  if (type === ID) return (typeof v === 'string' && v.trim() !== '') || Number.isInteger(v);
  if (type === LIST) return Array.isArray(v) && v.every((x) => typeof x === 'string');
  return true;
}

function strings(v, out = []) {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out));
  return out;
}

/** Errors of one entry (without ts and kind) for a kind; [] when valid. */
export function checkEntry(kind, entry) {
  const spec = KINDS[kind];
  if (!spec) return [`unknown kind ${kind} (one of ${Object.keys(KINDS).join(', ')})`];
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return ['the entry must be a JSON object'];
  const errs = [];
  if (Object.hasOwn(entry, 'ts')) errs.push('ts is added by the script, never by the caller');
  if (Object.hasOwn(entry, 'kind') && entry.kind !== kind) errs.push(`kind ${entry.kind} differs from ${kind}`);
  for (const f of spec.required) {
    if (!Object.hasOwn(entry, f)) { errs.push(`${kind}: missing field ${f}`); continue; }
    if (!typeOk(spec.types[f], entry[f])) errs.push(`${kind}: field ${f} must be ${spec.types[f] === LIST ? 'a list of strings' : spec.types[f] === NUM ? 'a non-negative integer' : spec.types[f] === ID ? 'a string or an integer' : 'a non-empty string'}`);
    else if (spec.enums?.[f] && !spec.enums[f].includes(entry[f])) errs.push(`${kind}: field ${f} must be one of ${spec.enums[f].join(', ')}`);
  }
  if (strings(entry).some((s) => CREDENTIAL.some((re) => re.test(s)))) errs.push(`${kind}: a value looks like a credential; redact it (run contract §4a) before appending`);
  return errs;
}

function readLedger(run) {
  const file = path.join(run, LEDGER);
  if (!fs.existsSync(file)) return { file, text: '', entries: [], errors: [] };
  const text = fs.readFileSync(file, 'utf8');
  const entries = []; const errors = [];
  const rows = text.split('\n');
  if (rows.at(-1) === '') rows.pop();
  else if (rows.length) errors.push(`${LEDGER}:${rows.length}: partial last line (no newline)`);
  rows.forEach((raw, i) => {
    const n = i + 1;
    let o;
    try { o = JSON.parse(raw); } catch { errors.push(`${LEDGER}:${n}: not a JSON object`); return; }
    if (!o || typeof o !== 'object' || Array.isArray(o)) { errors.push(`${LEDGER}:${n}: not a JSON object`); return; }
    const { ts, kind, ...rest } = o;
    if (typeof ts !== 'string' || Number.isNaN(Date.parse(ts))) errors.push(`${LEDGER}:${n}: missing or invalid ts`);
    for (const e of checkEntry(kind, rest)) errors.push(`${LEDGER}:${n}: ${e}`);
    entries.push({ line: n, ...o });
  });
  return { file, text, entries, errors };
}

function requireRun(run) {
  if (!run || !fs.existsSync(run) || !fs.statSync(run).isDirectory()) throw new Error(`no run folder at ${run}`);
}

/** Append one entry; returns the written object. Throws on a refused entry or an unsafe ledger. */
export function append(run, kind, entry) {
  requireRun(run);
  const errs = checkEntry(kind, entry);
  if (errs.length) throw new Error(errs.join('; '));
  const file = path.join(run, LEDGER);
  if (fs.existsSync(file)) {
    const size = fs.statSync(file).size;
    if (size > 0) {
      const fd = fs.openSync(file, 'r'); const b = Buffer.alloc(1);
      fs.readSync(fd, b, 0, 1, size - 1); fs.closeSync(fd);
      if (b[0] !== 0x0a) throw new Error(`${LEDGER} ends with a partial line; run validate and repair it before appending`);
    }
  }
  const { kind: _k, ...fields } = entry;
  const obj = { ts: new Date().toISOString(), kind, ...fields };
  const line = Buffer.from(JSON.stringify(obj) + '\n', 'utf8');
  const fd = fs.openSync(file, 'a'); // one write in append mode: the line lands whole after every earlier line
  try { fs.writeSync(fd, line, 0, line.length); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  return obj;
}

/** Entries of a kind whose fields equal every filter (compared as strings). Throws when the ledger cannot be read exactly. */
export function has(run, kind, filters = {}) {
  requireRun(run);
  if (!KINDS[kind]) throw new Error(`unknown kind ${kind}`);
  const { entries, errors } = readLedger(run);
  if (errors.length) throw new Error(errors.join('; '));
  return entries.filter((e) => e.kind === kind && Object.entries(filters).every(([k, v]) => Object.hasOwn(e, k) && String(e[k]) === String(v)));
}

/** All errors of a run: state.yaml (subset, keys, values) and every ledger line. [] when valid. */
export function validateRun(run) {
  requireRun(run);
  const errs = [];
  const sf = path.join(run, STATE);
  if (!fs.existsSync(sf)) errs.push(`${STATE}: missing`);
  else {
    let s;
    try { s = parse(fs.readFileSync(sf, 'utf8')); } catch (e) { errs.push(`${STATE}: ${e.message}`); }
    if (s) {
      for (const k of STATE_KEYS) if (!Object.hasOwn(s, k)) errs.push(`${STATE}: missing key ${k}`);
      if (Object.hasOwn(s, 'status') && !STATUS.includes(s.status)) errs.push(`${STATE}: status must be one of ${STATUS.join(', ')}`);
      if (Object.hasOwn(s, 'run')) {
        if (!/^r[1-9]\d*$/.test(String(s.run))) errs.push(`${STATE}: run must be r<N>`);
        const m = path.basename(path.resolve(run)).match(/-(r[1-9]\d*)$/);
        if (m && String(s.run) !== m[1]) errs.push(`${STATE}: run ${s.run} does not match the folder (${m[1]})`);
      }
      for (const k of ['elapsed_min', 'stop_at_min']) if (Object.hasOwn(s, k) && s[k] !== null && !(Number.isFinite(s[k]) && s[k] >= 0)) errs.push(`${STATE}: ${k} must be a number or ~`);
      if (Object.hasOwn(s, 'repos')) {
        if (!s.repos || typeof s.repos !== 'object' || Array.isArray(s.repos)) errs.push(`${STATE}: repos must be a map by repository key`);
        else for (const [key, r] of Object.entries(s.repos)) {
          if (!r || typeof r !== 'object' || Array.isArray(r)) { errs.push(`${STATE}: repos.${key} must be a map`); continue; }
          for (const f of REPO_KEYS) if (!Object.hasOwn(r, f)) errs.push(`${STATE}: repos.${key}: missing ${f}`);
        }
      }
      if (Object.hasOwn(s, 'handoff') && (!s.handoff || typeof s.handoff !== 'object' || Array.isArray(s.handoff))) errs.push(`${STATE}: handoff must be a map`);
    }
  }
  errs.push(...readLedger(run).errors);
  return errs;
}

function readJson(arg) {
  let text;
  if (arg === '-') text = fs.readFileSync(0, 'utf8');
  else if (arg?.startsWith('@')) text = fs.readFileSync(arg.slice(1), 'utf8');
  else text = arg;
  if (text === undefined) throw new Error('missing <json>');
  try { return JSON.parse(text.replace(/^﻿/, '')); } catch (e) { throw new Error(`the entry is not valid JSON: ${e.message}`); }
}

const USAGE = 'usage: ledger.mjs append <run> <kind> <json|@file|-> | has <run> --kind <kind> [--<field> <value>]... | validate <run>';

function main(argv) {
  const [cmd, run, ...rest] = argv;
  try {
    if (cmd === 'append') {
      const [kind, json] = rest;
      if (!run || !kind || json === undefined) { console.error(USAGE); return 2; }
      const obj = append(path.resolve(run), kind, readJson(json));
      console.log(`appended ${kind} at ${obj.ts}`);
      return 0;
    }
    if (cmd === 'has') {
      const filters = {}; let kind;
      for (let i = 0; i < rest.length; i += 2) {
        const k = rest[i]; const v = rest[i + 1];
        if (!k?.startsWith('--') || v === undefined) { console.error(USAGE); return 2; }
        if (k === '--kind') kind = v; else filters[k.slice(2)] = v;
      }
      if (!run || !kind) { console.error(USAGE); return 2; }
      const found = has(path.resolve(run), kind, filters);
      for (const e of found) console.log(JSON.stringify(e));
      if (!found.length) console.log('none');
      return found.length ? 0 : 1;
    }
    if (cmd === 'validate') {
      if (!run) { console.error(USAGE); return 2; }
      const errs = validateRun(path.resolve(run));
      if (errs.length) { for (const e of errs) console.error(e); return 1; }
      console.log('valid');
      return 0;
    }
    console.error(USAGE);
    return 2;
  } catch (e) { console.error(`ledger: ${e.message}`); return 2; }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) process.exitCode = main(process.argv.slice(2));
