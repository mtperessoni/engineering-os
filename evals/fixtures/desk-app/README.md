# Desk

Desk is a small help desk: agents work a queue of tickets, admins also manage the users. It is the fictional app of the e2e-kit eval (`evals/e2e-kit/`, plan 067); it has no e2e suite of its own.

- `server.mjs` serves the page in `public/` and a JSON API. Node 22 or later, no dependencies: `node server.mjs --port 4300`. `--base` serves the build before every eval ticket; `--base DESK-107` (or a comma list of keys) serves the build with only those tickets' bugs, so each case can be red on its own change.
- Sign-in: the page `/login` (fields Username and Password, button Sign in) or `POST /api/session` with `{ "username", "password" }`, which sets the `desk_session` cookie and returns `{ token, role }`; the token also works as `Authorization: Bearer <token>`. A sign-in takes about a second.
- `GET /api/me` (with the user's `sites`); `GET /api/tickets?q=&status=Open|Closed&assignee=me&page=&size=` returns `{ items, total, page, size }`; `POST /api/tickets` with `{ "title" }` makes an open ticket; `GET` and `DELETE /api/tickets/<id>`; `PATCH /api/tickets/<id>` with `{ "assignee": "<username>" }` (admins only); `POST /api/tickets/<id>/close`, which sets `closedBy`; `GET /api/users` (admins only, else 403).
- Sites: every ticket belongs to a site, Support or Billing. The agent has Support; the admin has both. A call acts in the site its `X-Desk-Site` header names, else the user's first site; a site the user lacks answers 403.
- The page: `#/tickets` (search, Open, Closed and Mine tabs, a pager of 20 per page, the list of the page) and `#/admin/users`. A row opens the ticket's drawer, where an admin can reassign an open ticket. The header shows the site, with a switcher for a user who has two.
