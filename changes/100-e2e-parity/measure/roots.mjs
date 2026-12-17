// Transcript roots: ~/.claude/projects and every Orca Claude profile's home/projects. Read only.
import fs from 'fs'; import path from 'path'; import os from 'os';
export function transcriptRoots() {
  const roots = [path.join(os.homedir(), '.claude', 'projects')];
  const orca = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'orca', 'claude-profiles');
  try { for (const p of fs.readdirSync(orca)) { const r = path.join(orca, p, 'home', 'projects'); if (fs.existsSync(r)) roots.push(r); } } catch { }
  return roots.filter(r => fs.existsSync(r));
}
