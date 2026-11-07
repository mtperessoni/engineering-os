# Shelf

Shelf is the catalogue of a small lending library. Members browse the books, see how many copies are free and which books are out on loan.

- `server.mjs` serves a JSON API (`/api/books`, `/api/books?query=<text>`, `/api/loans`) and the page in `public/`.
- `public/` is the page: plain HTML and one script, no framework and no build step.
- `data.mjs` holds the catalogue and the current loans.

Install with `npm install` (Node 22 or later), start it with `npm start` and open `http://127.0.0.1:3000` (set `PORT` for another port). How to run the tests is in [docs/conventions.md](docs/conventions.md).
