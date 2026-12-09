// Generic shapes of a check command (a test, lint, type-check or build run), read from the command position of a statement:
// the verb after any tool (`<tool> [run|exec] test`), after a script path (`bash x.sh test:unit`), or a program whose name ends in
// `lint`. Core names no runner: a machine's own runners are rows of its local lists. A reader, a file command and a mention
// (`grep`, `git log --grep build`, `mkdir e2e test`, `echo lint`) are no check, with or without a runner prefix.
const READERS = new Set(['grep', 'rg', 'git', 'gh', 'cat', 'ls', 'echo', 'sed', 'head', 'tail', 'find', 'wc', 'awk', 'cut', 'sort', 'type',
  'mkdir', 'touch', 'cp', 'mv', 'rm', 'rmdir', 'du', 'pushd', 'popd', 'ln', 'code', 'cd', 'test', 'printf', 'read', 'ls-files', 'diff', 'tee', 'set', 'export', 'which', 'where']);
const WRAPPERS = new Set(['rtk', 'proxy', 'time', 'nohup', 'exec', 'sudo', 'command', 'env']);
const VERB = /^(test|lint|typecheck|type-check|build|e2e)(?:[:-][\w:.-]*)?$/;
const KIND = { test: 'test', e2e: 'test', lint: 'lint', typecheck: 'typecheck', 'type-check': 'typecheck', build: 'build' };
const base = (t) => t.replace(/^["']|["']$/g, '').split(/[\\/]/).pop().replace(/\.(?:cmd|exe|ps1|sh|mjs|js)$/i, '');

const tokensOf = (statement) => {
  const toks = String(statement).trim().split(/\s+/).filter(Boolean);
  while (toks.length && (/^\w+=\S*$/.test(toks[0]) || WRAPPERS.has(base(toks[0])))) toks.shift();
  return toks;
};

/** Is this statement a reader or a file command (a runner prefix such as `rtk` does not hide it)? */
export function isReaderStatement(statement) {
  const toks = tokensOf(statement);
  return toks.length > 0 && READERS.has(base(toks[0]).toLowerCase());
}

/** The kind of one statement: 'test' | 'lint' | 'typecheck' | 'build', or null. */
export function checkKindOf(statement) {
  const toks = tokensOf(statement);
  if (!toks.length) return null;
  const prog = base(toks[0]).toLowerCase();
  if (READERS.has(prog)) return null;
  if (prog === 'node' && toks[1] === '--test') return 'test';
  const kindOf = (t) => { const m = VERB.exec(t ?? ''); return m ? KIND[m[1]] : null; };
  const rest = toks.slice(1);
  if (VERB.test(prog)) return kindOf(prog);
  if (/lint$/.test(prog) && prog !== 'lint') return 'lint';
  // the verb is the first or second word after the program: `<tool> test`, `<tool> run test`, `<launcher> <tool> test`
  const words = rest.filter((t) => !t.startsWith('-'));
  const viaVerb = kindOf(words[0]) ?? kindOf(words[1]);
  if (viaVerb) return viaVerb;
  // a script or a program path given to an interpreter: the program's own name ends in lint, or a verb follows it
  if (['node', 'bash', 'sh', 'zsh', 'pwsh', 'powershell', 'python', 'python3'].includes(prog)) {
    const script = rest.find((t) => !t.startsWith('-')) ?? '';
    if (/lint$/.test(base(script)) && base(script) !== 'lint') return 'lint';
    const after = rest.filter((t) => !t.startsWith('-'))[1];
    return kindOf(after);
  }
  return null;
}

/** The kind of the first statement of a command line that is a check: statements split on `;`, `&&`, `||`, a pipe or a newline,
 *  `do`/`then`/`else` and a leading `cd x` dropped. */
export function checkShapeIn(command) {
  for (const raw of String(command).split(/\n|;|&&|\|\||\|/)) {
    const s = raw.trim().replace(/^(?:do|then|else)\s+/, '');
    const k = checkKindOf(s);
    if (k) return k;
  }
  return null;
}
