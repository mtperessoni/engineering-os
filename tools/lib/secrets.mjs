// The local secrets file (plan 027, plan 045): KEY=value lines outside every repository and the Vault. Its values are
// read only by the tool that needs one; nothing here prints them.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SECRETS_FILE = path.join(os.homedir(), '.config', 'engineering-os', 'secrets.env');

/** `env` with the KEY=value lines of the secrets file under it: a variable that is set wins, and no file changes nothing. */
export function withSecrets(env, file = SECRETS_FILE) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return { ...env }; throw e; }
  const out = {};
  for (const line of text.replace(/^﻿/, '').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    const value = m?.[2].replace(/^(["'])(.*)\1$/, '$2');
    if (value) out[m[1]] = value;
  }
  for (const [k, v] of Object.entries(env)) if (v || !(k in out)) out[k] = v;
  return out;
}
