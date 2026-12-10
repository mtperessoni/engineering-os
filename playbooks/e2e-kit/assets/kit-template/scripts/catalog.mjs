#!/usr/bin/env node
// `npm run catalog`: writes `catalog.md` from `areas/*.md` (one line per area, plus what is shared by every area). The
// file is generated, never edited; `npm run check` fails when it is stale. `--check` compares and writes nothing.
import fs from 'node:fs';
import path from 'node:path';
import { generateCatalog } from './areas-lib.mjs';

const KIT = path.resolve(import.meta.dirname, '..');
const file = path.join(KIT, 'catalog.md');
const next = generateCatalog(KIT);
if (process.argv.includes('--check')) {
  const now = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') : '';
  if (now !== next) {
    console.error('catalog.md is stale: run `npm run catalog` and commit it');
    process.exit(1);
  }
  console.log('catalog.md is current');
} else {
  fs.writeFileSync(file, next);
  console.log('catalog.md written from areas/');
}
