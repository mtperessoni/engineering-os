// Read-only audit of e2e/browser phases in eos runs and in plain sessions (plan 071; patched in plan 088; plan 100 S1 adds cost, token classes and calls by class).
// Plan 100 review: raw intermediates hold client text, so every relative path resolves in this folder, whose .gitignore covers them.
process.chdir(decodeURIComponent(new URL('.', import.meta.url).pathname).slice(process.platform === 'win32' ? 1 : 0));
// Usage: node analyze.mjs [runs.json|sessions.json] [results.json]. A session entry has noLedger: true (no ledger, no playbook).
import fs from 'fs'; import path from 'path';
import { messageCost } from './prices.mjs';
const IN = process.argv[2] || 'runs.json', OUT = process.argv[3] || 'results.json';
const runs = JSON.parse(fs.readFileSync(IN, 'utf8'));
const MIN = 60000;
const GAP = 10 * MIN; // cluster gap for e2e activity outside e2e-designated subagents

function textOf(c) {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map(b => typeof b === 'string' ? b : (b.text || (b.type === 'tool_reference' ? '' : ''))).join('\n');
  return '';
}
const clip = s => s.length > 9000 ? s.slice(0, 3500) + '\n...[clip]...\n' + s.slice(-5500) : s;
const stripHeredocs = cmd => cmd.replace(/<<-?\s*['"]?(\w+)['"]?[^\n]*\n[\s\S]*?\n\s*\1\b/g, '<<HEREDOC');
const heredocs = cmd => { const out = []; const re = /(?:cat|tee)\s*>+\s*("[^"]+"|'[^']+'|\S+)\s*<<-?\s*['"]?(\w+)['"]?[^\n]*\n([\s\S]*?)\n\s*\2\b/g; let m; while ((m = re.exec(cmd))) out.push({ file: m[1].replace(/["']/g, ''), body: m[3] }); return out; };
const base = f => (f || '').split(/[\/\\]/).pop();
const BROWSER_CONTENT = /chromium\.(launch|connect)|launchPersistentContext|firefox\.launch|webkit\.launch|connectOverCDP/;

function parseTranscript(file, win, keep) {
  const dropMsg = new Set(); let headText = '';
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const uses = [], results = {}, notifs = {}, usage = {}, tss = []; let first = null, last = null;
  for (const line of lines) {
    if (!line) continue; let j; try { j = JSON.parse(line) } catch { continue }
    const ts = Date.parse(j.timestamp); if (isNaN(ts)) continue;
    if (win && (ts < win[0] || ts > win[1])) continue;
    if (first === null) first = ts; last = ts; tss.push(ts);
    const m = j.message; if (!m) continue;
    if (j.type === 'assistant' && m.usage && m.id) {
      if (keep && Array.isArray(m.content) && m.content.some(b => b.type === 'tool_use') && !m.content.some(b => b.type === 'tool_use' && keep(b))) dropMsg.add(m.id);
      const u = m.usage; usage[m.id] = { ts, raw: u, cost: messageCost(m.model, u), in: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), out: u.output_tokens || 0, model: m.model };
    }
    const c = m.content;
    if (headText.length < 4000 && j.type === 'user') headText += textOf(c).slice(0, 2000);
    if (typeof c === 'string') { if (c.includes('<task-notification>')) addNotif(c, ts); continue; }
    if (!Array.isArray(c)) continue;
    for (const b of c) {
      if (b.type === 'tool_use' && keep && !keep(b)) continue;
      if (b.type === 'tool_use') uses.push({ id: b.id, mid: m.id, ts, name: b.name, input: b.input || {} });
      else if (b.type === 'tool_result') { const t = textOf(b.content); results[b.tool_use_id] = { ts, text: clip(t), isError: !!b.is_error }; }
      else if (b.type === 'text' && b.text && b.text.includes('<task-notification>')) addNotif(b.text, ts);
    }
  }
  function addNotif(s, ts) {
    const re = /<task-notification>([\s\S]*?)<\/task-notification>/g; let m;
    while ((m = re.exec(s))) { const x = m[1]; const id = (x.match(/<tool-use-id>([^<]+)/) || [])[1]; if (!id) continue;
      notifs[id] = { ts, status: (x.match(/<status>([^<]+)/) || [])[1], summary: (x.match(/<summary>([\s\S]*?)<\/summary>/) || [])[1] || '' }; }
  }
  for (const id of dropMsg) delete usage[id];
  if (keep) { const ids = new Set(uses.map(u => u.id)); for (const k of Object.keys(results)) if (!ids.has(k)) delete results[k]; }
  return { file, uses, results, notifs, usage, first, last, headText, tss };
}

// command classification
const METHOD = /[\\/]playbooks[\\/]|[\\/](engineering-os|eos-wt-\d+)[\\/](docs|shared|rules)[\\/]|[\\/]skills[\\/][^\\/]+[\\/](references|assets|_shared)[\\/]|[\\/]_shared[\\/]|SKILL\.md|EOS_CORE[\\/}]?[^\s]*(docs|playbooks|shared)/i;
const KITCER = /npm\s+(run\s+)?(brief|learn|catalog|retro)\b|kit-retro|kit[\s-]+card|scripts[\\/](brief|learn|catalog|card|retro)/i;
const RUNREC = /ledger\.mjs|log\.mjs|checks\.mjs|verify\.mjs|state\.yaml|[\\/]evidence[\\/]|-lines\.txt|-state-\d|>>\s*\S*runs[\\/]/i;
const SETUP2 = /scripts[\\/](stack|session|smoke)|npm\s+(run\s+)?(env|preflight|prove:secrets|check|browsers|typecheck)\b/i;
const SERVE = /nx\s+(run\s+\S+:serve|serve)|npm\s+(run\s+)?(start|dev)\b|next\s+dev|vite\b(?!st)|serve(-build)?\.m?js|spa-serve|static-server|http-server|node\s+dist[\/\\]src[\/\\]main\.js|docker\s+(compose\s+)?(up|start)/i;
const BUILD = /nx\s+run\s+\S+:build|npm\s+run\s+build|npm\s+(ci|install|i)\b|playwright\s+install|generate-typings/i;
const AUTHSETUP = /storageState|auth\.json|login\.m?js|global-setup|env-check|preflight|prove-secrets|identities|curl\s.*(localhost|127\.0\.0\.1)|until\s|wait-on|netstat|Test-NetConnection|Get-NetTCPConnection/i;

// run-level browser-script set: files written (Write or heredoc) in any transcript of the run whose body launches a browser,
// imports playwright, or imports another browser script; plus on-disk fallback for scripts run from an earlier run.
const IMPORTS_PW = /from\s+['"](@playwright\/test|playwright|playwright-core)['"]|require\(\s*['"](@playwright\/test|playwright|playwright-core)['"]\s*\)/;
const diskCache = new Map();
function isBrowserBody(body, set) {
  if (BROWSER_CONTENT.test(body) || IMPORTS_PW.test(body)) return true;
  const imps = [...body.matchAll(/(?:from\s+|require\(\s*|import\(\s*)['"]\.{1,2}\/([^'"]+)['"]/g)].map(m => base(m[1]));
  return imps.some(b => set.has(b) || set.has(b + '.mjs') || set.has(b + '.js'));
}
function runScriptSet(tr) {
  const bodies = [];
  for (const t of tr) for (const u of t.uses) {
    if (u.name === 'Write' && /\.(m?js|cjs|sh|ts)$/.test(u.input.file_path || '')) bodies.push({ f: base(u.input.file_path), body: u.input.content || '' });
    if (u.name === 'Bash' || u.name === 'PowerShell') for (const h of heredocs(u.input.command || '')) if (/\.(m?js|cjs|sh|ts)$/.test(h.file)) bodies.push({ f: base(h.file), body: h.body });
  }
  const set = new Set();
  for (let pass = 0; pass < 3; pass++) for (const b of bodies) {
    if (set.has(b.f) || /\.spec\.ts$/.test(b.f)) continue;
    if (/\.sh$/.test(b.f) ? (/playwright/.test(b.body) || [...set].some(s => b.body.includes(s))) : isBrowserBody(b.body, set)) set.add(b.f);
  }
  return set;
}
function onDiskBrowser(cmd, file) {
  const cds = [...cmd.matchAll(/(?:^|[;&|]\s*)(?:cd|Set-Location)\s+["']?([^"';&|\s]+)/g)].map(m => m[1]);
  const dir = (cds.pop() || '').replace(/^\/([a-z])\//i, (x, d) => d.toUpperCase() + ':/');
  const p = /^[A-Za-z]:|^\//.test(file) ? file.replace(/^\/([a-z])\//i, (x, d) => d.toUpperCase() + ':/') : (dir ? dir + '/' + file : null);
  if (!p) return false;
  if (diskCache.has(p)) return diskCache.get(p);
  let r = false; try { const body = fs.readFileSync(p, 'utf8'); r = isBrowserBody(body, new Set()); if (!r) { const imps = [...body.matchAll(/(?:from\s+|require\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)].map(m => m[1]); for (const i of imps) { try { const b2 = fs.readFileSync(path.join(path.dirname(p), i.match(/\.\w+$/) ? i : i + '.mjs'), 'utf8'); if (isBrowserBody(b2, new Set())) { r = true; break; } } catch { } } } } catch { }
  diskCache.set(p, r); return r;
}
function classifyExec(cmd, scripts) {
  const c = stripHeredocs(cmd).replace(/(echo|printf|Write-Output|Write-Host)\s+("[^"]*"|'[^']*')/gi, "$1 STR");
  if (/show-report|playwright\s+install|--list\b|codegen/i.test(c)) return null;
  const segs = c.split(/&&|\|\||;|\n|\||\$\(|\{/);
  for (let seg of segs) {
    seg = seg.trim().replace(/^(\$?[\w:]+=("[^"]*"|'[^']*'|\S+)\s+)+/, '').replace(/^((timeout|gtimeout)\s+(-\S+\s+)*\d+\w?\s+|time\s+|exec\s+|&\s*|cmd(\.exe)?\s+\/c\s+|Measure-Command\s*|\(|\{|rtk\s+(proxy\s+)?|"|`")+/i, '').trim();
    if (/^playwright\s+test\b/i.test(seg)) return 'pw-test';
    if (/^(npx\s+(--?\S+\s+)*playwright|["']?node["']?\s+["']?\S*(playwright|cli\.js)\S*|["']?\S*\.bin[\/\\]playwright(\.cmd)?["']?|pnpm\s+(exec\s+)?playwright|yarn\s+playwright|npm\s+exec\s+(--\s+)?playwright)["']?\s+test\b/i.test(seg)) return 'pw-test';
    if (/Start-Process|spawn\(|execFileSync|spawnSync/i.test(seg)) {
      if (/scripts[\/\\]+run\.ps1|scripts[\/\\]+run\.mjs/i.test(seg)) return 'kit-run';
      if (/playwright['",\s]+test\b|['"]test['"].*playwright/i.test(seg)) return 'pw-test';
      if (/[-\w]*(e2e|repro|run|pw|proof|prove)[-\w]*\.ps1/i.test(seg)) return 'ps1-run';
      const sm = seg.match(/([-\w.]+\.(?:mjs|cjs|js))/g); if (sm && sm.some(x => scripts.has(x))) return 'browser-script';
    }
    if (/^npm\s+(run\s+)?(test:e2e|e2e|smoke|area)\b/i.test(seg) || /^npm\s+run\s+run\b/i.test(seg)) return 'kit-run';
    if (/^["']?node["']?\s+["']?\S*scripts[\/\\]run\.mjs/i.test(seg)) return 'kit-run';
    if (/^(pwsh|powershell)(\.exe)?\s.*\.ps1|^["']?[.~$\w:\\\/{}-]*\.ps1\b/i.test(seg)) { if (/run\.ps1/i.test(seg) && /e2e-kit|scripts[\/\\]run/i.test(seg)) return 'kit-run'; if (/e2e|repro|run|pw|proof|prove/i.test(seg)) return 'ps1-run'; }
    const m = seg.match(/^["']?(?:node|bash|sh)["']?\s+(?:--?\S+\s+)*["']?([^\s"'|;&>]+\.(?:mjs|cjs|js|sh))/i);
    if (m && (scripts.has(base(m[1])) || onDiskBrowser(c, m[1]))) return 'browser-script';
    const m2 = seg.match(/^\.\/([\w.-]+\.sh)\b/); if (m2 && scripts.has(m2[1])) return 'browser-script';
  }
  return null;
}
function isE2eFile(p, scripts) { return /\.spec\.|playwright\.config|[\/\\]e2e[\/\\-]|e2e-kit|[\/\\](pages|specs|tests)[\/\\]/i.test(p || '') || scripts.has(base(p)); }

function outcome(execUse, res, notif, laterTexts) {
  let t = (res?.text || '') + '\n' + (notif?.summary || '');
  const all = t + '\n' + laterTexts.join('\n');
  const num = (re, s) => { let n = 0, m; const r = new RegExp(re, 'g'); while ((m = r.exec(s))) n = Math.max(n, +m[1]); return n; };
  for (const s of [t, all]) {
    const failed = num('\\b(\\d+) failed\\b', s), passed = num('\\b(\\d+) passed\\b', s), flaky = num('\\b(\\d+) flaky\\b', s);
    if (failed || passed || flaky) return { result: failed ? 'red' : 'green', failed, passed, flaky, src: s === t ? 'own' : 'later' };
  }
  const ec = (all.match(/exit(?:[ _]?code)?[=: ]+(\d+)/i) || [])[1];
  if (res?.isError || /status>failed/.test(notif?.status || '') || (ec && ec !== '0')) return { result: 'red', src: 'exit' };
  if (/TimeoutError|\bError: |✘|FAILED|\bFAIL\b/.test(t)) return { result: 'red', src: 'text' };
  if (ec === '0' || /\bOK\b|PASS|✓/.test(t)) return { result: 'green', src: 'exit' };
  if (res && !res.isError && !/running in background/.test(res.text)) return { result: 'green?', src: 'noerr' };
  return { result: 'unknown', src: 'none' };
}

function causeFromText(s) {
  let t = (s || '').replace(/\x1b\[[0-9;]*m/g, '').replace(/\{login:[^}]*\}/g, '');
  const firstErr = (t.match(/(TimeoutError|Error|expect)[\s\S]{0,450}/) || [t.slice(0, 800)])[0];
  const pick = x => [
    [/Cannot find module|MODULE_NOT_FOUND|No tests found|Executable doesn't exist|ENOENT|EPERM|EBUSY|is not recognized|command not found|unknown option|Project\(s\)|Cannot use import|playwright\.config/i, 'kit/infra (module, config, harness)'],
    [/SyntaxError|Unterminated|Unexpected end of input|ReferenceError|TypeError(?!: Failed to fetch)|is not a function|is not defined|Unexpected token|TS\d{4}/, 'spec/script code error'],
    [/ECONNREFUSED|ERR_CONNECTION|net::ERR|ENOTFOUND|EADDRINUSE|\b50[234]\b|Bad Gateway|Failed to fetch/i, 'env/server not up'],
    [/auth\.setup|[\/\\]auth[\/\\.]|login|sign[- ]?in|TENANT_NOT_REACHED|\b401\b|\b403\b|Unauthorized|storageState|password|PROPERTY_NOT|input\[type="(text|password)"|button\[type="submit"\]|name: \/Add Job/i, 'login/auth/tenant'],
    [/PRE not met|precondition|HARD RULE guard|throwaway|holds a|must be (Not Started|in|on)|no (rows|jobs|items|data)|already exists|duplicate|seed|fixture/i, 'test data/precondition'],
    [/strict mode violation|resolved to \d+ elements|waiting for (getBy|locator|page\.locator)|locator\.\w+: (Test )?[Tt]imeout|element is not|intercepts pointer|not attached/i, 'locator (wrong selector or element never appeared)'],
    [/expect\(locator\)\.\w+\(/, 'UI assertion (app state, selector or intended red)'],
    [/expect\(received\)|toEqual|toMatchObject|toBe\(|HTTP \d{3}|BAD_USER_INPUT|GraphQL|Expected:|Received:/i, 'value/API assertion (app behaviour, data or intended red)'],
    [/waitForURL|waitForResponse|waitForLoadState|waitForFunction|Test timeout|TimeoutError|Timeout \d+ms exceeded|has been closed|timed out/i, 'timing/test timeout'],
  ].find(([re]) => re.test(x));
  const p = pick(firstErr) || pick(t);
  return p ? p[1] : 'other/unclassified';
}
function causeFromEdit(edits) {
  let txt = edits.map(e => (e.newS || '') + '\n').join('');
  let old = edits.map(e => (e.oldS || '') + '\n').join('');
  if (!txt.trim()) return null;
  const d = re => (txt.match(re) || []).length - (old.match(re) || []).length;
  const sc = { selector: d(/getBy\w+|locator\(|\.filter\(|\.nth\(|\.first\(\)|hasText|data-testid|\[role=|exact:/g), timing: d(/waitFor\w*|timeout|networkidle|toPass|poll\(|waitForTimeout|sleep/gi), data: d(/seed|fixture|create\w*\(|api\.|identities|tenant|property|DAYS|date/gi), auth: d(/login|storageState|auth|password|signIn/gi) };
  const best = Object.entries(sc).sort((a, b) => b[1] - a[1])[0];
  return best[1] > 0 ? best[0] : null;
}

function union(iv) { iv = iv.filter(x => x[1] > x[0]).sort((a, b) => a[0] - b[0]); const out = []; for (const x of iv) { const l = out[out.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else out.push([...x]); } return out; }
const sum = iv => union(iv).reduce((a, x) => a + x[1] - x[0], 0);
const inIv = (ts, iv) => iv.some(x => ts >= x[0] && ts <= x[1]);
function intersect(a, b) { const out = []; for (const x of union(a)) for (const y of union(b)) { const s = Math.max(x[0], y[0]), e = Math.min(x[1], y[1]); if (e > s) out.push([s, e]); } return out; }

function ledgerInfo(r) {
  if (r.noLedger) return { wait: 0, waits: [], ledgerTests: null };
  const L = fs.readFileSync(r.dir + '/ledger.jsonl', 'utf8').trim().split('\n').map(s => { try { return JSON.parse(s) } catch { return null } }).filter(Boolean);
  let wait = 0, waitStart = null; const waits = [];
  for (const x of L) { const ts = Date.parse(x.ts);
    if (x.kind === 'gate' && x.result === 'waiting') { if (waitStart === null) waitStart = ts; }
    else if (x.kind === 'answer' || (x.kind === 'gate' && x.result !== 'waiting')) { if (waitStart !== null) { waits.push([waitStart, ts]); wait += ts - waitStart; waitStart = null; } } }
  // feature-development ledger tests phase: from first entry with next=tests to first later entry whose next is ship/finish/review-after
  let tStart = null, tEnd = null;
  for (const x of L) { const ts = Date.parse(x.ts); if (x.next === 'tests' && x.result !== 'waiting' && tStart === null) tStart = ts; else if (tStart !== null && tEnd === null && x.next && x.next !== 'tests' && x.kind !== 'answer' && ts > tStart) tEnd = ts; }
  return { wait, waits, ledgerTests: tStart && tEnd ? [tStart, tEnd] : null };
}

function invokeStart(r) {
  if (r.noLedger) return r.start;
  let best = r.start; const pb = r.run.replace(/-(r\d+|\d{8}-\w+)$/, '');
  const cmdRe = new RegExp('<command-name>/?' + pb), lineRe = new RegExp('^/?' + pb + '\\b');
  for (const m of r.mains) { if (!m) continue;
    for (const line of fs.readFileSync(m, 'utf8').split('\n')) { if (!line.includes('"type":"user"') || !line.includes(pb)) continue;
      let j; try { j = JSON.parse(line) } catch { continue } const ts = Date.parse(j.timestamp); if (isNaN(ts) || ts > r.start || ts < r.start - 90 * MIN) continue;
      const t = textOf(j.message?.content); if (cmdRe.test(t) || lineRe.test(t.trim())) { if (ts < best) best = ts; } } }
  return best;
}
const out = [];
for (const r of runs) {
  r.start = invokeStart(r);
  const win = [r.start - 2 * MIN, r.end + 2 * MIN];
  const others = runs.filter(o => o !== r && o.sessions.some(x => r.sessions.includes(x)) && o.start < win[1] && o.end > win[0]);
  const lc = x => x.toLowerCase();
  const keyUnique = !others.some(o => lc(o.tk) === lc(r.tk));
  const tag = keyUnique ? lc(r.tk) : lc(r.dir.split('/tickets/')[1]);
  const mentions = str => { const l = lc(str); return l.includes(lc(r.dir)) || l.includes(lc(r.dir.split('/tickets/')[1])) || l.includes(tag); };
  const keep = others.length ? (b => mentions(JSON.stringify(b.input || {}))) : null;
  const li = ledgerInfo(r);
  const tr = [];
  for (const m of r.mains) { if (!m) continue;
    tr.push({ kind: 'main', desc: 'main', ...parseTranscript(m, win, keep) });
    const sd = m.slice(0, -6) + '/subagents';
    if (fs.existsSync(sd)) for (const f of fs.readdirSync(sd)) { if (!f.endsWith('.jsonl')) continue;
      const p = sd + '/' + f; const t = parseTranscript(p, null); if (t.first === null || t.first < win[0] - 13 * MIN || t.first > win[1]) continue;
      if (others.length && !mentions(t.headText)) continue;
      let meta = {}; try { meta = JSON.parse(fs.readFileSync(p.replace(/\.jsonl$/, '.meta.json'), 'utf8')) } catch { }
      tr.push({ kind: 'sub', desc: meta.description || f, agentType: meta.agentType, agentId: f.replace(/^agent-|\.jsonl$/g, ''), ...t });
    } }
  const shared = others.map(o => o.tk + '/' + o.run);
  const runScripts = runScriptSet(tr);
  { const subFirst = Math.min(...tr.filter(t => t.kind === "sub" && t.first).map(t => t.first)); if (subFirst < r.start) r.start = subFirst; }
  const R = { shared, dir: r.dir, proj: r.proj, tk: r.tk, run: r.run, playbook: r.noLedger ? 'none' : r.run.replace(/-(r\d+|\d{8}-\w+)$/, ''), start: r.start, wallMin: (r.end - r.start) / MIN, ownerWaitMin: li.wait / MIN, transcripts: [], execs: [], mcp: {}, other: { orca: 0 }, e2eIv: [], ledgerTests: li.ledgerTests };
  R.activeMin = R.wallMin - R.ownerWaitMin;
  let tokRun = { in: 0, out: 0 }, tokE2e = { in: 0, out: 0 };
  const allSetupIv = [], allExecIv = [];
  for (const t of tr) {
    // browser scripts: files written whose content looks like a browser script
    const scripts = runScripts;
    const ev = []; // e2e-ish events: [ts, endTs, type]
    const execs = []; const mcpCalls = []; const fileEdits = []; let firstSpecWrite = null, firstMcp = null;
    for (let i = 0; i < t.uses.length; i++) { const u = t.uses[i]; const res = t.results[u.id]; const end = res ? res.ts : u.ts;
      if (/^mcp__(playwright|browser)__/.test(u.name)) { const k = u.name.replace(/^mcp__(playwright|browser)__browser_/, ''); R.mcp[k] = (R.mcp[k] || 0) + 1; mcpCalls.push(u); if (firstMcp === null) firstMcp = u.ts; ev.push([u.ts, end, 'mcp']); continue; }
      if (/^mcp__.*(browser|chrome|Claude_Browser)/i.test(u.name)) { R.other[u.name] = (R.other[u.name] || 0) + 1; ev.push([u.ts, end, 'mcp']); continue; }
      if (u.name === 'Write' || u.name === 'Edit' || u.name === 'MultiEdit') { const p = u.input.file_path; if (isE2eFile(p, scripts)) { fileEdits.push({ ts: u.ts, path: p, newS: u.input.new_string || u.input.content || (u.input.edits || []).map(e => e.new_string).join('\n'), oldS: u.input.old_string || (u.input.edits || []).map(e => e.old_string).join('\n'), write: u.name === 'Write' }); if (firstSpecWrite === null && u.name === 'Write') firstSpecWrite = u.ts; ev.push([u.ts, end, 'edit']); } continue; }
      if (u.name === 'Bash' || u.name === 'PowerShell') { const cmd = u.input.command || ''; const sc = stripHeredocs(cmd);
        if (/orca\s+browser|orca\s+.*\bbrowser\b/i.test(sc)) { R.other.orca++; ev.push([u.ts, end, 'orca']); }
        const hd = heredocs(cmd).filter(h => isE2eFile(h.file, scripts));
        if (hd.length || (/sed\s+-i|python|perl\s+-pi/.test(sc) && /\.spec\.|e2e[\/\\]/.test(sc))) { fileEdits.push({ ts: u.ts, path: hd[0]?.file || 'bash-edit', newS: hd.map(h => h.body).join('\n') || sc, oldS: '', write: !!hd.length }); if (firstSpecWrite === null && hd.length) firstSpecWrite = u.ts; ev.push([u.ts, end, 'edit']); }
        const kind = classifyExec(cmd, scripts);
        if (kind) { const bg = !!u.input.run_in_background; const n = t.notifs[u.id]; const eTs = bg ? (n ? n.ts : null) : (res ? res.ts : null);
          execs.push({ i, ts: u.ts, end: eTs, bg, kind, cmd: sc.replace(/\s+/g, ' ').slice(0, 300), res, notif: n, agent: t.kind === 'sub' ? t.agentId : 'main', desc: t.desc }); ev.push([u.ts, eTs || end, 'exec']); continue; }
        if (SERVE.test(sc) || BUILD.test(sc) || AUTHSETUP.test(sc)) { const eTs = u.input.run_in_background ? end : end; allSetupIv.push([u.ts, eTs]); ev.push([u.ts, eTs, 'setup']); }
      }
    }
    // drop commands a hook blocked (never ran)
    for (let k = execs.length - 1; k >= 0; k--) { const tx = execs[k].res?.text || ''; if (/^PreToolUse|hook error|Blocked:|To wait for a condition, use Monitor|Do not chain/.test(tx.slice(0, 400))) execs.splice(k, 1); }
    // outcomes
    for (let k = 0; k < execs.length; k++) { const e = execs[k]; const nextI = k + 1 < execs.length ? execs[k + 1].i : t.uses.length; const later = [];
      for (let q = e.i + 1; q < Math.min(nextI, e.i + 8); q++) { const rr = t.results[t.uses[q].id]; if (rr && rr.ts - e.ts < 40 * MIN) later.push(rr.text); }
      if (e.notif) later.unshift(e.notif.summary);
      e.out = outcome(e, e.res, e.notif, later);
      const failTxt = (e.res?.text || '') + '\n' + later.join('\n');
      const edits = fileEdits.filter(f => f.ts > e.ts && f.ts < (k + 1 < execs.length ? execs[k + 1].ts : Infinity));
      e.editInCmd = /sed\s+-i|python3?\s+-|perl\s+-pi|writeFileSync|cat\s*>+\s*\S*\.(ts|js|mjs|cjs)\b|Set-Content|Out-File\s+\S*\.ts|apply_patch|patch-?\w*\.(c?js|mjs)/i.test(t.uses[e.i].input.command || '');
      const nextE = execs[k + 1];
      e.editsAfter = edits.length + (nextE && /sed\s+-i|python3?\s+-|perl\s+-pi|writeFileSync|cat\s*>+\s*\S*\.(ts|js|mjs|cjs)\b|Set-Content|Out-File\s+\S*\.ts|apply_patch|patch-?\w*\.(c?js|mjs)/i.test(t.uses[nextE.i].input.command || '') ? 1 : 0);
      if (e.out.result === 'red' && !e.causeEdit) { const nx = nextE ? t.uses[nextE.i].input.command || '' : ''; const mm = nx.match(/(sed\s+-i[\s\S]{0,600}|python3?\s+-[\s\S]{0,1500})/); if (mm) e._inlineEdit = mm[0]; }
      if (e.out.result === 'red') { const ft = failTxt.match(/(Error:|TimeoutError|expect\(|✘|failed)[\s\S]{0,1500}/); e.causeText = causeFromText(ft ? ft[0] : failTxt.slice(-2000)); e.causeEdit = causeFromEdit(edits) || (e._inlineEdit ? causeFromEdit([{ newS: e._inlineEdit, oldS: "" }]) : null); e.failSnippet = (ft ? ft[0] : failTxt.slice(-600)).replace(/\x1b\[[0-9;]*m/g, '').replace(/\s+/g, ' ').slice(0, 260); }
      e.durS = e.end ? (e.end - e.ts) / 1000 : null;
      e.gapBeforeS = k > 0 && execs[k - 1].end ? (e.ts - execs[k - 1].end) / 1000 : null;
      if (e.end) allExecIv.push([e.ts, e.end]);
    }
    // e2e intervals
    const designated = t.kind === 'sub' && /e2e|\btests?\b|prove|proof|repro|\bqa\b|browser|kit|served|playwright/i.test(t.desc) && !/review|judge|map\b|plan\b/i.test(t.desc);
    let iv = [];
    if (designated && t.first !== null) { let cur = null; for (const ts of t.tss) { if (ts < win[0] - 13 * MIN || ts > win[1]) continue; if (cur && ts - cur[1] <= GAP) cur[1] = ts; else { if (cur) iv.push(cur); cur = [ts, ts]; } } if (cur) iv.push(cur); }
    else if (ev.length && (execs.length || mcpCalls.length)) { // cluster e2e-ish events
      ev.sort((a, b) => a[0] - b[0]); let cur = null;
      for (const x of ev) { if (cur && x[0] - cur[1] <= GAP) cur[1] = Math.max(cur[1], x[1]); else { if (cur) iv.push(cur); cur = [x[0], x[1]]; } }
      if (cur) iv.push(cur);
      iv = iv.filter(c => ev.some(x => (x[2] === 'exec' || x[2] === 'mcp') && x[0] >= c[0] && x[0] <= c[1]));
    }
    R.e2eIv.push(...iv); t._iv = iv;
    // category accounting of e2e agent-time: tool time by category + model time (gap between a tool result and the next tool call)
    R.cat ||= {};
    { const execIds = new Set(execs.map(e => t.uses[e.i].id)); let prevEnd = null, prevIv = -1; const ivs = union(iv);
      const us = t.uses.filter(u => inIv(u.ts, iv)).sort((a, b) => a.ts - b.ts);
      for (const u of us) { const res = t.results[u.id]; let end = res ? res.ts : u.ts; if (u.input.run_in_background && !execIds.has(u.id)) end = res ? res.ts : u.ts;
        if (execIds.has(u.id)) { const e = execs.find(x => t.uses[x.i].id === u.id); end = e.end || end; }
        const cmd = stripHeredocs(u.input.command || '');
        let c;
        if (execIds.has(u.id)) { const e = execs.find(x => t.uses[x.i].id === u.id); c = e.out.result === 'red' ? 'spec run (red)' : 'spec run (green/other)'; }
        else if (/^mcp__(playwright|browser)__/.test(u.name)) c = 'browser MCP';
        else if (/^(Read|Grep|Glob)$/.test(u.name)) c = 'read/search code & docs';
        else if (/^(Edit|Write|MultiEdit)$/.test(u.name)) c = /eos-vault[\/\\]projects[\/\\][^\/\\]+[\/\\]tickets/i.test(u.input.file_path || '') && !isE2eFile(u.input.file_path, scripts) ? 'run records (ledger/evidence/state)' : (isE2eFile(u.input.file_path, scripts) ? 'write/edit spec & helpers' : 'edit other files');
        else if (u.name === 'Bash' || u.name === 'PowerShell') {
          if (SERVE.test(cmd) || BUILD.test(cmd)) c = 'setup: server/build/install';
          else if (AUTHSETUP.test(cmd)) c = 'setup: login/env/port checks';
          else if (/ledger\.mjs|log\.mjs|checks\.mjs|evidence[\/\\]|state\.yaml|-lines\.txt|-report|-state-\d|>>\s*\S*runs[\/\\]/i.test(cmd)) c = 'run records (ledger/evidence/state)';
          else if (heredocs(u.input.command || '').some(h => isE2eFile(h.file, scripts)) || (/sed\s+-i|python|perl\s+-pi/.test(cmd) && /\.spec\.|e2e[\/\\]/.test(cmd))) c = 'write/edit spec & helpers';
          else if (/^\s*(cd\s+\S+\s*(&&|;)\s*)?(cat|sed\s+-n|head|tail|grep|rg|ls|find|Get-Content|Select-String|git\s+(show|diff|log|grep))\b/i.test(cmd)) c = 'read output/code via shell';
          else if (/sleep|Start-Sleep|until\s|while\s/i.test(cmd)) c = 'waiting/polling';
          else { c = 'other shell'; (globalThis.OTH ||= []).push(cmd.replace(/\s+/g, ' ').slice(0, 160)); }
        }
        else if (u.name === 'Monitor' || u.name === 'TaskOutput') c = 'waiting/polling';
        else c = 'other tool (' + u.name.replace(/^mcp__([^_]+)__.*/, 'mcp:$1') + ')';
        const ivIdx = ivs.findIndex(x => u.ts >= x[0] && u.ts <= x[1]); if (ivIdx !== prevIv) { prevEnd = null; prevIv = ivIdx; }
        if (prevEnd !== null && u.ts > prevEnd) { R.cat['model (thinking/generating)'] = (R.cat['model (thinking/generating)'] || 0) + (u.ts - prevEnd); R.catPrep ||= {}; R.catPrep[c] = (R.catPrep[c] || 0) + (u.ts - prevEnd); }
        R.cat[c] = (R.cat[c] || 0) + Math.max(0, end - Math.max(u.ts, prevEnd ?? u.ts));
        prevEnd = Math.max(prevEnd ?? 0, end);
      } }
    // split each e2e interval: before first exec, between execs (after red / after green), inside execs, after last exec
    R.split ||= { pre: 0, inside: 0, gapAfterRed: 0, gapAfterGreen: 0, gapOther: 0, post: 0, nGapRed: 0 };
    for (const v of union(iv)) {
      const ex = execs.filter(e => e.ts >= v[0] && e.ts <= v[1]).sort((a, b) => a.ts - b.ts);
      if (!ex.length) { R.split.pre += v[1] - v[0]; continue; }
      R.split.pre += ex[0].ts - v[0];
      let cursor = ex[0].ts;
      for (let k = 0; k < ex.length; k++) { const e = ex[k]; const end = e.end || (ex[k + 1] ? ex[k + 1].ts : e.ts);
        R.split.inside += Math.max(0, Math.min(end, v[1]) - Math.max(e.ts, cursor)); cursor = Math.max(cursor, end);
        if (k + 1 < ex.length) { const g = Math.max(0, ex[k + 1].ts - cursor); if (e.out.result === 'red') { R.split.gapAfterRed += g; R.split.nGapRed++; } else if (/green/.test(e.out.result)) R.split.gapAfterGreen += g; else R.split.gapOther += g; cursor = Math.max(cursor, ex[k + 1].ts); } }
      R.split.post += Math.max(0, v[1] - cursor);
    }
    // plan 088: turns (assistant messages), snapshot calls and snapshot-file reads inside this transcript's e2e window
    R.turns = (R.turns || 0) + Object.values(t.usage).filter(u => inIv(u.ts, iv)).length;
    R.snapCalls = (R.snapCalls || 0) + t.uses.filter(u => inIv(u.ts, iv) && /^mcp__(playwright|browser)__browser_snapshot$/.test(u.name)).length;
    // a snapshot file is read through Read (file_path), or through Grep or a shell command that names it; both slash kinds count
    const SNAPFILE = /page-[^\\/'"\s]*\.ya?ml\b|[\\/]eos[\\/]mcp[\\/]/i;
    R.snapReads = (R.snapReads || 0) + t.uses.filter(u => inIv(u.ts, iv) && SNAPFILE.test(u.input.file_path || u.input.path || u.input.command || u.input.pattern || '')).length;
    R.mcpTotal = (R.mcpTotal || 0) + mcpCalls.filter(u => inIv(u.ts, iv)).length;
    // plan 100 S1: calls, turns and cost by class inside this transcript's e2e window
    { const execBy = new Map(execs.map(e => [t.uses[e.i].id, e]));
      const classOf = u => {
        const e = execBy.get(u.id); if (e) return e.out.result === 'red' ? 'spec run red' : 'spec run green';
        if (/^mcp__(playwright|browser)__|^mcp__.*(browser|chrome|Claude_Browser)/i.test(u.name)) return 'browser tool';
        if (/^(Agent|Task|SendMessage|TeamCreate)$/.test(u.name)) return 'subagent dispatch and hand-over';
        const arg = u.input.file_path || u.input.path || u.input.pattern || ''; const cmd = stripHeredocs(u.input.command || '');
        if (u.name === 'Skill') return 'method docs read';
        if (/^(Read|Grep|Glob)$/.test(u.name) && METHOD.test(arg)) return 'method docs read';
        if (u.name === 'Bash' || u.name === 'PowerShell') {
          if (KITCER.test(cmd)) return 'kit ceremony';
          if (RUNREC.test(cmd)) return 'run records';
          if (/^\s*(cd\s+\S+\s*(&&|;)\s*)?(cat|sed\s+-n|head|tail|grep|rg|ls|Get-Content|Select-String)\b/i.test(cmd) && METHOD.test(cmd)) return 'method docs read';
          if (SERVE.test(cmd) || BUILD.test(cmd) || AUTHSETUP.test(cmd) || SETUP2.test(cmd)) return 'setup';
          if (heredocs(u.input.command || '').some(h => isE2eFile(h.file, scripts)) || (/sed\s+-i|python|perl\s+-pi/.test(cmd) && /\.spec\.|e2e[\/\\]/.test(cmd))) return 'write/edit spec and helpers';
          const lead = cmd.replace(/^\s*(?:(?:cd|Set-Location)\s+("[^"]*"|'[^']*'|\S+)\s*(?:&&|;)\s*|\$?\w+\s*=\s*("[^"]*"|'[^']*'|\$\([^)]*\)|\S+)\s*;?\s*|export\s+[^;]*;\s*|\$env:\w+\s*=\s*("[^"]*"|'[^']*'|\S+)\s*;?\s*)+/, '');
          if (/^(cat|sed\s+-n|head|tail|grep|rg|ls|find|wc|diff|Get-Content|Select-String|Get-ChildItem|Test-Path|git\s+(show|diff|log|grep|status|rev-parse|branch|ls-files)|node\s+-e)\b/i.test(lead)) return 'read and search code';
          if (/Get-CimInstance|Get-Process|Stop-Process|netstat|Get-NetTCPConnection|tasklist/i.test(cmd)) return 'setup';
          if (/<<-?\s*['"]?\w+/.test(u.input.command || '') && /^(python3?|node|perl)\b/.test(lead)) return 'edit other files';
          if (/sleep|Start-Sleep|until\s|while\s/i.test(cmd)) return 'waiting and polling';
          return 'other shell';
        }
        if (/^(Edit|Write|MultiEdit)$/.test(u.name)) return /eos-vault[\/\\]projects[\/\\][^\/\\]+[\/\\]tickets/i.test(u.input.file_path || '') ? 'run records' : (isE2eFile(u.input.file_path, scripts) ? 'write/edit spec and helpers' : 'edit other files');
        if (/^(Read|Grep|Glob)$/.test(u.name)) return 'read and search code';
        if (u.name === 'Monitor' || u.name === 'TaskOutput' || u.name === 'TaskStop') return 'waiting and polling';
        return 'other tool';
      };
      const midCls = new Map();
      for (const u of t.uses) { const c = classOf(u); (midCls.get(u.mid) || midCls.set(u.mid, []).get(u.mid)).push(c); if (inIv(u.ts, iv)) { R.calls ||= {}; R.calls[c] = (R.calls[c] || 0) + 1; } }
      R.tokCls ||= { fresh: 0, cacheWrite: 0, cacheRead: 0, out: 0 }; R.cost ||= 0; R.unpricedTurns ||= 0; R.modelOnlyTurns ||= 0; R.clsCost ||= {}; R.clsTurns ||= {};
      for (const [mid, x] of Object.entries(t.usage)) { if (!inIv(x.ts, iv)) continue;
        const us = x.raw || {}; R.tokCls.fresh += us.input_tokens || 0; R.tokCls.cacheWrite += us.cache_creation_input_tokens || 0; R.tokCls.cacheRead += us.cache_read_input_tokens || 0; R.tokCls.out += us.output_tokens || 0;
        if (x.cost == null) { if (x.in + x.out > 0) R.unpricedTurns++; } else R.cost += x.cost;
        const cs = midCls.get(mid); if (!cs) R.modelOnlyTurns++;
        const share = cs || ['model-only turn']; for (const c of share) { R.clsCost[c] = (R.clsCost[c] || 0) + (x.cost || 0) / share.length; R.clsTurns[c] = (R.clsTurns[c] || 0) + 1 / share.length; } }
    }
    // tokens
    for (const u of Object.values(t.usage)) { R.runTurns = (R.runTurns || 0) + 1; R.runCost = (R.runCost || 0) + (u.cost || 0); tokRun.in += u.in; tokRun.out += u.out; if (inIv(u.ts, iv)) { tokE2e.in += u.in; tokE2e.out += u.out; } }
    R.transcripts.push({ kind: t.kind, desc: t.desc, agentId: t.agentId, designated, spanMin: t.first ? (t.last - t.first) / MIN : 0, e2eMin: sum(iv) / MIN, execs: execs.length, mcp: mcpCalls.length, specEdits: fileEdits.length, firstMcp, firstSpecWrite });
    R.execs.push(...execs.map(e => ({ agent: e.agent, desc: e.desc, kind: e.kind, ts: e.ts, bg: e.bg, durS: e.durS, gapBeforeS: e.gapBeforeS, result: e.out.result, discovery: /discover|explore|probe|disc-|zz-|debug|scan/i.test(e.cmd), last: e === execs[execs.length - 1], failed: e.out.failed, passed: e.out.passed, src: e.out.src, editsAfter: e.editsAfter, editInCmd: e.editInCmd, causeText: e.causeText, causeEdit: e.causeEdit, failSnippet: e.failSnippet, cmd: e.cmd })));
  }
  { const bi = []; for (const t of tr) { let cur = null; for (const ts of t.tss) { if (ts < win[0] - 13 * MIN || ts > win[1]) continue; if (cur && ts - cur[1] <= GAP) cur[1] = ts; else { if (cur) bi.push(cur); cur = [ts, ts]; } } if (cur) bi.push(cur); } R.busyMin = sum(bi) / MIN; }
  R.e2eIv = union(R.e2eIv);
  if (R.e2eIv.length) { const s0 = R.e2eIv[0][0] - 2 * MIN, s1 = R.e2eIv[R.e2eIv.length - 1][1];
    for (const t of tr) { if (t.kind !== 'main' || !t._iv) continue; const seen = new Set();
      for (const u of t.uses) { if (!/^(Agent|Task|SendMessage|TeamCreate)$/.test(u.name) || u.ts < s0 || u.ts > s1 || inIv(u.ts, t._iv)) continue;
        R.calls ||= {}; R.calls['subagent dispatch and hand-over'] = (R.calls['subagent dispatch and hand-over'] || 0) + 1;
        const x = t.usage[u.mid]; if (x && !seen.has(u.mid) && !inIv(x.ts, t._iv)) { seen.add(u.mid); R.turns++; R.cost += x.cost || 0; const us = x.raw || {}; R.tokCls.fresh += us.input_tokens || 0; R.tokCls.cacheWrite += us.cache_creation_input_tokens || 0; R.tokCls.cacheRead += us.cache_read_input_tokens || 0; R.tokCls.out += us.output_tokens || 0; R.clsCost['subagent dispatch and hand-over'] = (R.clsCost['subagent dispatch and hand-over'] || 0) + (x.cost || 0); R.clsTurns['subagent dispatch and hand-over'] = (R.clsTurns['subagent dispatch and hand-over'] || 0) + 1; } } } }
  R.e2eMin = sum(R.e2eIv) / MIN;
  R.e2eWallMin = R.e2eIv.length ? (Math.max(...R.e2eIv.map(x => x[1])) - Math.min(...R.e2eIv.map(x => x[0]))) / MIN : 0;
  R.e2eExecMin = sum(intersect(allExecIv, R.e2eIv)) / MIN;
  R.e2eSetupMin = sum(intersect(allSetupIv, R.e2eIv)) / MIN;
  R.tok = { run: tokRun, e2e: tokE2e };
  R.ledgerTestsMin = li.ledgerTests ? (li.ledgerTests[1] - li.ledgerTests[0]) / MIN : null;
  R.mcpBeforeSpec = R.transcripts.some(t => t.firstMcp && (!t.firstSpecWrite || t.firstMcp < t.firstSpecWrite));
  delete R.ledgerTests;
  out.push(R);
}
if (!runs.every(r => r.noLedger)) fs.writeFileSync('other-shell.txt', (globalThis.OTH || []).sort(() => Math.random() - 0.5).slice(0, 60).join(String.fromCharCode(10)));
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
for (const R of out) console.log(R.tk, R.run, 'wall', R.wallMin.toFixed(0), 'act', R.activeMin.toFixed(0), 'e2e', R.e2eMin.toFixed(0), 'execs', R.execs.length, 'red', R.execs.filter(e => e.result === 'red').length, 'mcp', Object.values(R.mcp).reduce((a, b) => a + b, 0));
