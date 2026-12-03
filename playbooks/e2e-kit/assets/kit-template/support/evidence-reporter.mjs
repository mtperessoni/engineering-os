// A Playwright reporter on every invocation: writes <output>/evidence.json, one row per test run (a test repeated
// with --repeat-each has one row per repeat), so a run cites the file instead of parsing the log (plan 071: reading
// and parsing test output took about 19 % of e2e time). The scrub reporter runs after it and redacts this file too.
import fs from 'node:fs';
import path from 'node:path';

const ANSI = /\u001b\[[0-9;]*m/g;
const firstLine = (message) => (message ?? '').replace(ANSI, '').split('\n').map((l) => l.trim()).find(Boolean) ?? null;

export default class EvidenceReporter {
  onBegin(config) {
    const out = config.projects[0]?.outputDir;
    this.dir = out ? path.dirname(out) : undefined;
    this.started = new Date().toISOString();
    this.rows = [];
    this.errors = [];
  }

  // An error outside any test after the run began (a failing global setup or teardown): no row carries it. A spec
  // that does not load fails before onBegin, so no evidence file is written and the runner falls back to the log.
  onError(error) {
    const line = firstLine(error?.message);
    if (line) this.errors?.push(line);
  }

  onTestEnd(test, result) {
    const attachment = (name) => result.attachments?.find((a) => a.name === name)?.path ?? null;
    this.rows.push({
      title: test.title,
      file: `${path.relative(process.cwd(), test.location.file)}:${test.location.line}`,
      project: test.parent?.project?.()?.name ?? null,
      tags: test.tags ?? [],
      ac: [...new Set(test.title.match(/\bAC-[\w.]+/g) ?? [])],
      status: result.status,
      durationMs: result.duration,
      repeat: test.repeatEachIndex ?? 0,
      error: firstLine(result.errors?.[0]?.message ?? result.error?.message),
      errorContext: attachment('error-context'),
      trace: attachment('trace'),
      screenshot: attachment('screenshot'),
    });
  }

  onEnd(result) {
    if (!this.dir) return;
    const totals = {};
    for (const r of this.rows) {
      // The scrub reporter may have removed the trace of a test that signed in.
      if (r.trace && !fs.existsSync(r.trace)) r.trace = null;
      totals[r.status] = (totals[r.status] ?? 0) + 1;
    }
    fs.mkdirSync(this.dir, { recursive: true });
    fs.writeFileSync(path.join(this.dir, 'evidence.json'), JSON.stringify({
      started: this.started,
      ended: new Date().toISOString(),
      status: result.status,
      baseURL: process.env.E2E_BASE_URL ?? null,
      totals,
      errors: this.errors,
      tests: this.rows,
    }, null, 1));
  }

  printsToStdio() {
    return false;
  }
}
