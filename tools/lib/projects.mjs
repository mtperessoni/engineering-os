// The registry's work projects (plan 045 slice 2): every projects/<id>/project.yaml whose sensitivity is confidential or
// restricted, that is the client work, as opposed to Engineering OS itself, personal notes and fixtures. Tools that
// measure or tidy the work projects (diet, baseline) read their ids here, never from a hardcoded list.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from './yaml-subset.mjs';

const WORK = ['confidential', 'restricted'];

/** Sorted ids of the registered work projects in `vault`. */
export function workProjects(vault) {
  const dir = path.join(vault, 'projects');
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'project.yaml')))
    .filter((d) => WORK.includes(parse(fs.readFileSync(path.join(dir, d.name, 'project.yaml'), 'utf8')).sensitivity))
    .map((d) => d.name).sort();
}
