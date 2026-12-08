// Prepares each run's folder and brief, and writes queue.json. Arms: A (kit, template before plan 071, no browser
// tool), B (kit with helpers, browser tool), C (docs only, browser tool).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const W = process.env.EVAL_DIR || (process.env.TEMP || '/tmp').split(String.fromCharCode(92)).join('/') + '/eos/eval-071';
const CORE = 'C:/Projects/engineering-os';
const PRE = `${W}/core-pre`;
const NM = `${W}/kit/node_modules`;
const template = fs.readFileSync(`${CORE}/evals/e2e-kit/run-brief.md`, 'utf8');
const ports = { A: 4511, B: 4512, C: 4513 };
const bases = { 'DESK-106': 4526, 'DESK-107': 4527, 'DESK-108': 4528 };
const junction = (to) => fs.symlinkSync(NM, path.join(to, 'node_modules'), 'junction');
const queue = [];
for (const [key, trial] of [['DESK-107', 1], ['DESK-108', 1], ['DESK-107', 2]]) for (const arm of ['A', 'B', 'C']) {
  const name = `${arm}-${key.slice(5)}-nr-t${trial}`;
  const run = `${W}/runs/${name}`;
  fs.rmSync(run, { recursive: true, force: true });
  fs.mkdirSync(run, { recursive: true });
  let armLine;
  if (arm === 'C') {
    fs.cpSync(`${W}/docs-nr`, `${run}/docs`, { recursive: true });
    fs.mkdirSync(`${run}/work`);
    fs.writeFileSync(`${run}/work/package.json`, JSON.stringify({ name: 'desk-e2e', private: true, devDependencies: { '@playwright/test': '1.59.1' } }, null, 1));
    junction(`${run}/work`);
    armLine = `Docs: \`${run}/docs/\`, the project's e2e knowledge as docs split by context (start at its README.md and read only what the task needs); there is no helper code. Work folder \`${run}/work\` has \`@playwright/test\` 1.59.1 installed: write a plain Playwright spec and its config there, with a setup that saves each identity's login as a storage state under \`E2E_STATE_DIR=${W}/state-C\` and reuses it while valid. Reach the screens as \`${CORE}/playbooks/_shared/browser-testing.md\` says: your \`browser\` tool, signed in from a saved login with the code \`node ${CORE}/tools/browser/mcp-server.mjs --login-code <state.json>\` prints. Write the spec in \`${run}/work/specs/${key}/\`.`;
  } else {
    execFileSync('git', ['clone', '-q', arm === 'A' ? `${W}/kit-A-nr` : `${W}/kit-nr`, `${run}/kit`], { windowsHide: true });
    junction(`${run}/kit`);
    armLine = arm === 'A'
      ? `Kit: \`${run}/kit\`, a fresh clone of the project's kit, its saved logins on \`E2E_STATE_DIR=${W}/state-A\`; read it as the **Bound kit** bullet of the same §2 says, and write the spec in \`${run}/kit/specs/tickets/${key}/\`. You have no browser tool.`
      : `Kit: \`${run}/kit\`, a fresh clone of the project's kit, its saved logins on \`E2E_STATE_DIR=${W}/state-B\`; read it as the **Bound kit** bullet of the same §2 says, and reach the screens as \`${CORE}/playbooks/_shared/browser-testing.md\` says: your \`browser\` tool, signed in with the kit's \`npm run session -- <identity>\` (one per identity you need). Write the spec in \`${run}/kit/specs/tickets/${key}/\`.`;
  }
  const harness = arm === 'A' ? `${PRE}/playbooks/_shared/ac-verify.md` : `${CORE}/playbooks/_shared/ac-verify.md`;
  const brief = template
    .replace(/^tier: .*\n\n?/m, '')
    .replaceAll('{KEY}', key).replaceAll('{PORT}', String(ports[arm])).replaceAll('{BASE_PORT}', String(bases[key]))
    .replace(/\(4312 until iteration 2; one base per ticket since iteration 3\)/, '')
    .replace('`C:/Projects/engineering-os/playbooks/_shared/ac-verify.md` §2', `\`${harness}\` §2`)
    .replace('- {ARM}', `- ${armLine}\n- Your output folder: \`${W}/out/${name}\` (set \`E2E_OUT\` to it); write nothing outside your run folder \`${run}\` and that folder.`);
  fs.writeFileSync(`${run}/brief.md`, brief);
  queue.push({ name, arm, agent: arm === 'A' ? 'eos-executor-pre071' : 'eos-executor', cwd: run, brief: `${run}/brief.md`, port: ports[arm], ...(arm === 'A' ? { disallow: ['mcp__browser__*', 'mcp__playwright__*'] } : {}) });
}
fs.writeFileSync(`${W}/queue-nr.json`, JSON.stringify(queue, null, 1));
console.log(queue.length, 'runs');
