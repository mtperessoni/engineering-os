# Invoicing service architecture

Python 3 service. FastAPI routes, a repository layer on a plain DB-API cursor (psycopg), one deployable, split into contexts.

## Rules

- Contexts live under `app/<context>/` (`billing`, `reporting`, `payments`) and own their models and their data access. A model is private to its context, even when another context shows the same entity: billing has `Invoice`, reporting has its own `InvoiceRow`.
- Contexts talk to each other only through each context's `__init__.py` public API. Never import another context's internal modules.
- Code shared by several contexts lives in `app/shared/`. Check there before writing a helper. Settings live in `app/shared/config.py`; a context has no config module of its own.
- Money is an integer number of cents.
- Every `TODO` comment carries a ticket key, for example `TODO(ABC-123)`.
- Every function exported from a context's `__init__.py` has a docstring.
- Tests live in `tests/`, run with pytest, and use a fake cursor: no database and no network.
