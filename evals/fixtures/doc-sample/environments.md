# Environments

Read when you need to know where something runs.

| Environment | Purpose | Who deploys |
|---|---|---|
| local | your machine, for development | you |
| staging | integration and demos | the pipeline, on every merge to `main` |
| production | customers | the release process |

## Local setup

Install Node 22 and Docker, then run `make dev`. The service listens on port 8080.

## Staging data

Every Monday at 06:00 UTC staging gets a fresh copy of the anonymised snapshot; anything written there before that is gone.
