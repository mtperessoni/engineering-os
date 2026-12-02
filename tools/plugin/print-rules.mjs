#!/usr/bin/env node
// print-rules: the plugin's SessionStart hook. Prints the generated team rules (../../rules/team.md) so the session
// starts with them. Fails open: a missing file prints nothing and exits 0.
import fs from 'node:fs';
import path from 'node:path';

try { process.stdout.write(fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'rules', 'team.md'), 'utf8')); } catch { /* print nothing */ }
