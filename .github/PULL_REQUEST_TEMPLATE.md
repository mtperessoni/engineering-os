## What and why

<!-- One or two sentences: what changes and which issue or failure it answers. -->

## Evidence

<!-- The commands you ran and what they printed, with each claim labelled as CONTRIBUTING.md asks. -->

- [ ] `node --test "tools/**/*.test.mjs"` passes
- [ ] `node tools/doc-audit/check.mjs --no-terms` passes (when Markdown changed)
- [ ] `gitleaks git --no-banner --redact .` finds nothing
- [ ] A bug fix includes a test that fails without it
- [ ] No client names, credentials, personal data or machine paths
- [ ] Rules, standards or safety nets are untouched, or an issue with the maintainer's approval is linked
