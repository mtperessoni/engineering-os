// Medians per arm and round from metrics.jsonl, grade.jsonl and practices.jsonl.
import fs from 'node:fs';
const W = process.env.EVAL_DIR || (process.env.TEMP || '/tmp').split(String.fromCharCode(92)).join('/') + '/eos/eval-071';
const read = (f) => fs.readFileSync(`${W}/${f}`, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse);
const M = read('metrics.jsonl'), G = read('grade.jsonl'), P = read('practices.jsonl');
const med = (xs) => { const s = xs.filter((x) => x !== null && x !== undefined && !Number.isNaN(x)).sort((a, b) => a - b); if (!s.length) return '-'; const m = s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; return +m.toFixed(1); };
const sum = (xs) => xs.reduce((a, b) => a + (b || 0), 0);
const rows = [];
for (const round of ['main', 'nr']) for (const arm of ['A', 'B', 'C']) {
  const ms = M.filter((m) => m.arm === arm && (round === 'nr') === m.label.includes('-nr-'));
  if (!ms.length) continue;
  const labels = new Set(ms.map((m) => m.label));
  const gs = G.filter((g) => labels.has(g.label)), ps = P.filter((p) => labels.has(p.label));
  rows.push({ round, arm, n: ms.length, right: `${gs.filter((g) => g.right).length}/${gs.length}`,
    wall_min: med(ms.map((m) => m.wall_min)), calls: med(ms.map((m) => m.calls)), calls_before_first_run: med(ms.map((m) => m.calls_before_first_run)),
    min_before_first_run: med(ms.map((m) => m.min_before_first_run)), runner_invocations: med(ms.map((m) => m.runner_invocations)),
    head_reds_total: sum(ms.map((m) => m.runner_failed_head)), runs_with_head_red: ms.filter((m) => m.runner_failed_head > 0).length,
    logins_total: sum(ms.map((m) => m.logins)), reads: med(ms.map((m) => m.reads)), app_source_reads_total: sum(ms.map((m) => m.app_source_reads)),
    runs_reading_app_source: ms.filter((m) => m.app_source_reads > 0).length,
    context_k: med(ms.map((m) => m.context_chars / 1000)), new_tokens_k: med(ms.map((m) => m.new_work_tokens / 1000)),
    browser_calls: med(ms.map((m) => m.browser_calls)), runs_using_browser: ms.filter((m) => m.browser_calls > 0).length,
    snapshots_total: sum(ms.map((m) => m.browser_snapshots)), screenshots_total: sum(ms.map((m) => m.browser_screenshots)),
    red_s: med(ms.map((m) => m.red_s_median)), green_s: med(ms.map((m) => m.green_s_median)),
    css_locators_total: sum(ps.map((p) => p.css_locators)), sleeps_total: sum(ps.map((p) => p.fixed_sleeps)), networkidle_total: sum(ps.map((p) => p.network_idle)),
    element_refs_total: sum(ps.map((p) => p.element_refs)), secret_reads_total: sum(ps.map((p) => p.browser_reads_secrets)), typed_passwords_total: sum(ps.map((p) => p.browser_typed_password)),
    headed_total: sum(ps.map((p) => p.headed)), kit_helper_calls: med(ps.map((p) => p.kit_helper_calls)), role_locators: med(ps.map((p) => p.role_label_text_locators)) });
}
fs.writeFileSync(`${W}/summary.json`, JSON.stringify(rows, null, 1));
const keys = Object.keys(rows[0]);
console.log(keys.join('\t'));
for (const r of rows) console.log(keys.map((k) => r[k]).join('\t'));
for (const g of G.filter((g) => !g.right)) console.log('WRONG', g.label, g.why);
