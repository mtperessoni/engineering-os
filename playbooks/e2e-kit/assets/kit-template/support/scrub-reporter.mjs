// A Playwright reporter on every invocation: removes the trace of each test that signed in, then redacts the
// identities' passwords from the text files of the output folder (support/scrub.mjs says why).
import fs from 'node:fs';
import path from 'node:path';
import { passwordEnvs, scrubDir, secretsOf, tracesToDrop } from './scrub.mjs';

export default class ScrubReporter {
  onBegin(config) {
    const out = config.projects[0]?.outputDir;
    this.dir = out ? path.dirname(out) : undefined;
  }
  onTestEnd(test, result) {
    for (const file of tracesToDrop([...test.annotations, ...(result.annotations ?? [])], result.attachments)) fs.rmSync(file, { force: true });
  }
  onEnd() {
    if (!this.dir) return;
    const changed = scrubDir(this.dir, secretsOf(process.env, passwordEnvs(process.env)));
    if (changed.length) console.log(`scrub: redacted a typed password in ${changed.length} file(s) of ${this.dir}`);
  }
  printsToStdio() {
    return false;
  }
}
