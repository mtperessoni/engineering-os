// Machine-local lists (<Vault>/local/<name>): what Core's tools take from a machine instead of naming it in code (a runner, a
// browser, a tracker, a person's skills). Core knows generic shapes only; a machine adds its own as rows. An absent list is no
// error, but a tool says so once: `no <name>: generic shapes only`.
import fs from 'node:fs';
import path from 'node:path';
import { locateVault } from './locate.mjs';

const CORE = path.resolve(import.meta.dirname, '..', '..');

/** The text of <Vault>/local/<name>, or null when there is no such list. `vault` omitted: the located Vault; '' : none. */
export function readMachineList(name, vault) {
  let v = vault;
  if (v === undefined) { try { v = locateVault({ core: CORE })?.vault ?? ''; } catch { v = ''; } }
  if (!v) return null;
  try { return fs.readFileSync(path.join(v, 'local', name), 'utf8'); } catch { return null; }
}

/** A function that says the list is absent, once however often it is called (stderr unless `warn` is given). */
export function absentNote(name, warn = (m) => process.stderr.write(`${m}\n`)) {
  let said = false;
  return () => { if (said) return; said = true; warn(`no ${name}: generic shapes only`); };
}
