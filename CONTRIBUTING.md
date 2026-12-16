# Contributing to Engineering OS

Thank you for looking at this project. It is early, maintained by one person, and some of its parts assume that person's own setup, so a short conversation before a big change saves everyone time.

## Before you start

1. **Open an issue first** for anything beyond a typo or a broken link. Say what you saw, what you expected, and the evidence (a command, its output, a run record).
2. **Know what kind of change it is.** Changes are classed by how far they reach ([governance](docs/architecture/governance.md)):
   - **Constitution** (`docs/architecture/`, `docs/standards/`, `docs/decisions/`, `rules/`, the guard hooks, the budgets in `eos.yaml`): changes only on the maintainer's explicit approval. Propose it as an issue first, show *today versus proposed*, and expect questions.
   - **Playbooks, agents and profiles**: a playbook is added or changed only for a recorded failure, with a failing case first ([the gate](docs/standards/skill-authoring/README.md#the-gate-no-skill-without-a-measured-gap), [evaluation](docs/standards/evaluation.md)). "It reads better" is not enough.
   - **Docs, tools and tests**: pull requests are welcome directly.

## Setup

Requirements: Node 24, git and [gitleaks](https://github.com/gitleaks/gitleaks).

```sh
git clone https://github.com/mtperessoni/engineering-os.git
cd engineering-os
node --test "tools/**/*.test.mjs"          # offline unit tests; no network, no services
node tools/doc-audit/check.mjs --no-terms  # mechanical document checks
gitleaks git --no-banner --redact .        # secret scan
```

**About the commit hooks.** The repository's own `hooks/` also run a *registered-term check* that reads a private list from the maintainer's Vault, and it fails closed without one. As an outside contributor you will not have that list, so run the three commands above instead; the maintainer runs the full hooks when merging. Making the term check optional for outside contributors is a known gap.

## What a good change looks like

- **Smallest change that solves the stated problem.** An unrelated problem you notice goes in its own issue, not in your pull request.
- **Test first.** A bug fix includes a test that fails without the fix. Tests are offline, use fakes and have timeouts. Do not loosen an assertion or regenerate a snapshot to turn a test green.
- **One source of truth.** Every fact has one canonical file; other files link to it. Link rather than copy, and `doc-audit` warns on repeated sentences.
- **Documentation conventions.** A file under `docs/` starts with a `> Load this when …` line, is listed in its folder's `INDEX.md`, and uses relative links that resolve. `node tools/doc-audit/check.mjs --no-terms` checks these.
- **English.** Code, comments, commits and docs are in English ([R-LANG-01](rules/core.md)).
- **No client or personal data.** Do not commit names of clients or projects, credentials, personal e-mail addresses or machine paths.
- **No dependencies without a reason.** The tools are plain Node with the standard library. A new dependency needs an issue first.

## Pull requests

- Describe what changed, why, and the evidence: which commands you ran and what they printed. Label each claim *confirmed* (you ran it) or *probable* (you inferred it).
- Keep a pull request to one slice of work: roughly one idea, small enough to review in one sitting.
- Expect an independent review. Critical and High findings are fixed before merge.

## Conduct and security

Participation is covered by the [code of conduct](CODE_OF_CONDUCT.md). Do not report a vulnerability in a public issue; follow [SECURITY.md](SECURITY.md).

## License

Contributions are accepted under the project's license once one is added (see the README). Until then, open an issue before sending code, so the terms can be settled first.
