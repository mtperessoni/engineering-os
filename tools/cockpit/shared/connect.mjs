// @ts-check
// Connect a project's tracker (owner, 2026-11-11): Engineering OS binds no tracker of its own, so each project names its
// source and its own credential keys, and the board guides the owner through what is left, step by step. Pure: the
// server reads the project.yaml and which key names the secrets file holds (never a value), the page words nothing more.

/** Where the keys' values live: outside every repository and the Vault (tools/tracker-sync/README.md). */
export const SECRETS_PATH = '~/.config/engineering-os/secrets.env';

const EGRESS = { jira: 'tracker:jira-api', clickup: 'tracker:clickup-api' };

/** @param {unknown} v */
const str = (v) => (v === null || v === undefined || v === '' ? null : String(v));

/** Where a binding reads and with which keys, for the board's source line. A value never passes here.
 *  @param {Record<string, unknown>|null|undefined} t */
export function sourceWhere(t) {
  const keys = [t?.user_env, t?.token_env].map(str).filter((k) => k !== null);
  if (t?.kind === 'jira') {
    try { return { where: new URL(String(t.site)).hostname, keys }; } catch { return { where: null, keys }; }
  }
  if (t?.kind === 'clickup') return { where: str(t.team) ? `ClickUp workspace ${t.team}` : null, keys };
  return { where: null, keys };
}

/**
 * The steps that connect a tracker, each done or not, in the order the owner takes them.
 * @param {{tracker: Record<string, unknown>, egress?: unknown, secrets: Set<string>, dir: string, error?: string|null}} a
 * @returns {{done: boolean, text: string}[]}
 */
export function connectSteps({ tracker: t, egress, secrets, dir, error = null }) {
  const kind = String(t?.kind ?? '');
  const file = `projects/${dir}/project.yaml`;
  if (!EGRESS[kind]) return [{ done: false, text: `There is no adapter for ${kind} yet: tools/tracker-sync reads jira and clickup.` }];
  const steps = [];
  const clash = /also bound by .*/.exec(String(error ?? ''))?.[0];
  if (clash) steps.push({ done: false, text: `Give this project keys of its own: its keys are ${clash.replace(/:.*$/, '')}. Rename them in ${file} and in ${SECRETS_PATH}, one pair per company.` });
  const allowed = Array.isArray(egress) && egress.includes(EGRESS[kind]);
  const has = (/** @type {unknown} */ k) => Boolean(str(k) && secrets.has(String(k)));
  if (kind === 'jira') {
    const user = str(t.user_env) ?? '<NAME>_USER';
    const token = str(t.token_env) ?? '<NAME>_TOKEN';
    steps.push(
      { done: Boolean(t.site && t.user_env && t.token_env), text: `In ${file}, bindings.tracker names the site and keys only this project uses: { kind: jira, site: "https://<site>.atlassian.net", key: <PROJECT>, user_env: ${user}, token_env: ${token} }.` },
      { done: has(t.user_env) && has(t.token_env), text: `In ${SECRETS_PATH}, add ${user}=<your account email> and ${token}=<an Atlassian API token: id.atlassian.com, Security, API tokens>. Never paste a token in a chat.` },
    );
  } else {
    const token = str(t.token_env) ?? '<NAME>_TOKEN';
    steps.push(
      { done: Boolean(t.team && t.token_env), text: `In ${file}, bindings.tracker names the workspace and a key only this project uses: { kind: clickup, team: <workspace id>, token_env: ${token} }. The workspace id is the number after app.clickup.com/ in its address.` },
      { done: has(t.token_env), text: `In ${SECRETS_PATH}, add ${token}=<a personal API token: ClickUp, Settings, Apps>. Never paste a token in a chat.` },
    );
  }
  steps.push(
    { done: allowed, text: `Add "${EGRESS[kind]}" to egress in ${file}. It is a safety field: it changes only with your yes.` },
    { done: false, text: 'Press Refresh: the tasks show here once the tracker answers.' },
  );
  return steps;
}
