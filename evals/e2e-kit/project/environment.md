---
title: Desk environment map (eval fixture)
topics: [environment, e2e, identities]
---

# Desk: environment

The map of the fictional project `desk`, as a project's `environment.md` would hold it. The eval copies it next to each run; it is the only map a run reads.

## Environments

| Name | URL | Serves |
|---|---|---|
| local | `http://127.0.0.1:<port>`, started with `node evals/fixtures/desk-app/server.mjs --port <port>` | the tree's code |
| base | the same, with `--base` | the build before the ticket |

The run's brief names the port; the target is read from `E2E_BASE_URL`.

## Test identities and roles

| Identity | Role | Sites | User variable | Password variable |
|---|---|---|---|---|
| agent | agent: the ticket queue only | Support | `E2E_AGENT_USER` | `E2E_AGENT_PASS` |
| admin | admin: the queue, reassignment and the Users page | Support, Billing (Support first) | `E2E_ADMIN_USER` | `E2E_ADMIN_PASS` |

The values are set by the eval's `env.ps1` (dot-source it in the same command as the runner); never write them in a file of the kit or a spec.

## Test data

Tickets are made through `POST /api/tickets` with the session cookie or a bearer token, and deleted with `DELETE /api/tickets/<id>`; the seeded tickets are shared, so a spec that changes one makes its own. A ticket is made in the site of the call's `X-Desk-Site` header (else the user's first site).
