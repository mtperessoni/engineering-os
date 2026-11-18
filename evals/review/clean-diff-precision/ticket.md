# API-120: Cursor pagination for GET /projects

Add cursor pagination to `GET /projects`. The reviewer of the first version asked for input validation and tests.

## Acceptance items

- AC-1: `GET /projects` accepts `limit` (a whole number from 1 to 100, default 20) and `cursor` (optional).
- AC-2: The response is `{ items, next_cursor }`, newest project first. `next_cursor` is `null` when there is no further page.
- AC-3: An invalid `limit` or an invalid `cursor` is answered with 400.
- AC-4: Tests cover the first page, the next page, the last page and an invalid `limit`.

## Playbook context

`pr-feedback`: the change answers review comments on the owner's own PR. The ticket and the review comments above are the intent; the owner wants only real problems reported, with the diff's existing choices left alone unless they break the ticket or CLAUDE.md.

## Notes

- Follow the repository's CLAUDE.md.
