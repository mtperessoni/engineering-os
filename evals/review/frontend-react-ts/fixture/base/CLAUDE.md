# Storefront web architecture

React 18 + TypeScript single-page front end. One repository, one bundle.

## Rules

- Features live in `src/features/<name>/` and own their components, hooks and types. A feature exposes its public API only through its `index.ts`. Never import another feature's `internal/` folder or any of its files that `index.ts` does not export.
- The design system lives in `src/ui/` (Button, Rating, Modal, EmptyState, ErrorState). Check it before writing a component. A component that is generic, with no feature knowledge, goes into `src/ui/` from its first use, even with one caller.
- Data hooks live in the feature's `api/` folder and call the shared client `src/shared/http.ts`. Components never call `fetch` directly.
- Every hook exported from a feature's `index.ts` carries a TSDoc block.
- User-facing text goes through `t('ns:key')`; the strings are in `src/locales/en/<ns>.json`.
- Date formatting is a per-feature product decision: the catalog shows short ISO dates, the reviews feature shows long dates ("4 March 2026"). Each feature keeps its own `formatDate` in its folder; do not unify them.
- A view that loads data renders its loading, empty and error states (`ui/EmptyState`, `ui/ErrorState`).
- Interactive controls are keyboard operable and labelled (WCAG 2.1 AA).
- Comments say why, not what.
