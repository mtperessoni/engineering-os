# Security policy

## Reporting a vulnerability

Please do not open a public issue for a security problem. Use GitHub's private vulnerability reporting: on the repository's **Security** tab, choose **Report a vulnerability**. Include what you found, how to reproduce it, and the impact you expect.

You can expect an acknowledgement, a first assessment, and a coordinated fix and disclosure. This is a one-maintainer project, so response times are best effort.

## What is in scope

Engineering OS runs with the rights of the developer who installs it, so the parts worth the most scrutiny are the ones that execute or decide:

- the agent hooks in `tools/hooks/` (the shell guard, the account guard) and the git hooks in `hooks/`;
- the plugin and repository install (`tools/plugin/`, `tools/install/`), including the settings they merge and the inventory of hook commands each build lists with a hash ([plugin](plugin/README.md));
- the ledger tool, which refuses credential-shaped values, and the redaction rules for run records, which are instructions to the agent rather than checks ([redaction](playbooks/_shared/redaction.md));
- anything that writes outside its declared scope, or sends content to an outside service.

How the system treats secrets, untrusted input and data classes is in [security and privacy](docs/architecture/security-and-privacy.md), and the reasoning about an agent that reads untrusted content, holds private data and can act outward is in the [rule of two](docs/architecture/security-rule-of-two.md).

## What is not in scope

- Weaknesses of the model or the harness itself (report those to their vendors).
- A rule an agent chose not to follow when no hook enforces it: the [rule index](rules/index.md) states which rules are enforced mechanically and which are advisory. A report that shows a mechanical guard being bypassed is in scope.

## Supported versions

Only the latest commit of `main` is supported; the plugin has no release yet.
