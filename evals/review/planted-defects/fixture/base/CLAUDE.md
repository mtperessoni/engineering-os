# Shopfront architecture

Node back end, React front end, one repository, one deployable (modular monolith).

## Rules

- Modules live under `src/modules/<name>/` and own their models and their data access. A model is private to its module, even when another module has an entity with the same name.
- Modules talk to each other only through each module's `index.js` public API. Never require another module's internal files.
- Code shared by several modules lives in `src/shared/`. Check there before writing a helper.
- Every `TODO` comment carries a ticket key, for example `TODO(ABC-123)`.
- Every function exported from a module's `index.js` carries a JSDoc block.
- React components live in `web/components/`, pages in `web/pages/`. Reuse existing components for loading and error states.
