#!/usr/bin/env node
// print-rules: the plugin's SessionStart hook. Prints the generated team rules (../../rules/team.md) so the session
// starts with them, `${CLAUDE_PLUGIN_ROOT}` written as the plugin's own folder (a shipped doc a rule names is read there).
// Fails open: a missing file prints nothing and exits 0.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..', '..');
try { process.stdout.write(fs.readFileSync(path.join(root, 'rules', 'team.md'), 'utf8').split('${CLAUDE_PLUGIN_ROOT}').join(root.replace(/\\/g, '/'))); } catch { /* print nothing */ }
