# Onboarding

Background for new people. Nothing here is needed to change code.

## Day one

- Get access to the repository, the staging database and the team chat.
- Clone the repository and run `npm install`.
- Copy `.env.example` to `.env` and ask a teammate for the staging values.
- Run `npm test`. All tests should pass without network access.

## Week one

- Pair with a teammate on a small ticket. Pick one labelled `good first issue`.
- Read the architecture section of the root `AGENTS.md`. It is short.
- Walk through one order from the form to the invoice with a teammate, reading
  the code as you go.
- Attend the weekly planning meeting on Monday and the demo on Thursday.

## How we work

- Tickets are written by the product owner and contain acceptance items.
- A pull request is small, usually under three hundred changed lines.
- Every pull request has one reviewer who is not the author.
- We merge to `main` when the build is green and the reviewer approves.
- We deploy from `main` every weekday morning.

## Tools

- Editor: anything. The repository has an `.editorconfig`.
- Database client: any PostgreSQL client. Staging is read-only for new joiners
  for their first two weeks.
- Provider dashboard: ask for a sandbox login. Never use the live dashboard to
  test.

## Who to ask

| Topic | Person |
|---|---|
| Orders | the orders owner |
| Payments | the payments owner |
| Email and campaigns | the growth owner |
| Deployments | whoever is on call this week |

## On call

- You join the rota after three months.
- The runbook lives in the team wiki. The first step is always to check the
  dashboard for failed jobs.
- Write down what you did, even if it was nothing.

## Meetings

- Monday planning, thirty minutes.
- Daily stand-up, ten minutes, in chat unless something is blocked.
- Thursday demo, thirty minutes, optional but recommended.
- Monthly retrospective, one hour.

## Growing

- Every person has a learning budget for books and courses.
- We run a monthly reading group. Suggest a paper or a chapter.
- Ask questions in public channels; the answer helps the next person.
