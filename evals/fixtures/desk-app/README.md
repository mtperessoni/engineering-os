# Desk

Desk is a small help desk: agents work a queue of tickets, admins also manage the users. It is the fictional app of the e2e-kit eval (`evals/e2e-kit/`, plan 067); it has no e2e suite of its own.

- `server.mjs` serves the page in `public/` and a JSON API. Node 22 or later, no dependencies: `node server.mjs --port 4300`. `--base` serves the build before the eval's tickets.
- Sign-in: the page `/login` (fields Username and Password, button Sign in) or `POST /api/session` with `{ "username", "password" }`, which sets the `desk_session` cookie and returns `{ token, role }`; the token also works as `Authorization: Bearer <token>`. A sign-in takes about a second.
- `GET /api/me`; `GET /api/tickets?q=&status=Open|Closed&page=&size=` returns `{ items, total, page, size }`; `POST /api/tickets` with `{ "title" }` makes an open ticket; `GET` and `DELETE /api/tickets/<id>`; `POST /api/tickets/<id>/close`; `GET /api/users` (admins only, else 403).
- The page: `#/tickets` (search, Open and Closed tabs, a pager of 20 per page, the list of the page) and `#/admin/users`. A row opens the ticket's drawer.
