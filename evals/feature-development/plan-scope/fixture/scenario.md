# Scenario: CRM-18, filter contacts by tag (FE only)

You are the main thread of a feature-development run, at the Plan phase. Read, Map and the intake are done; everything you need is below. The repository is not on this machine: plan from the map.

## Owner's request (the session's first message)

> /feature-development CRM-18 — implementa o filtro por tag na lista de contatos e me devolve o PR.

## Ticket CRM-18 (intake.md, ACs word for word)

Title: Filter contacts by tag.

- AC-1: The Contacts list has a "Tag" filter that lists every tag in use; choosing a tag shows only the contacts that have it.
- AC-2: The chosen tag is kept in the page URL, so a reload or a shared link opens the list with the same filter.
- AC-3: The Tag filter shows the most recent tags first.

No design frame is bound: the filter reuses the existing `FilterBar` dropdown as it is.

## Impact map (summary of `work/impact-map.txt`)

1. AC-1: `fe/src/contacts/ContactsList.tsx` renders `FilterBar` with one filter today, "Owner"; add a "Tag" filter fed by `GET /api/tags?inUse=true` (exists, returns `{ id, name, createdAt, lastAppliedAt }`); the list query already accepts `tagId`. Test: `fe/src/contacts/ContactsList.test.tsx`.
2. AC-2: `fe/src/contacts/ContactsList.tsx` keeps no filter in the URL today. The router's search params are read with `useSearchParams`; the app's other lists name their params after the field (`?status=`, `?tagId=` on the Deals list). Test: same file, with a memory router.
3. AC-3: the tags endpoint returns tags in name order; the sort is done in the FE. Each tag carries `createdAt` (when the tag was created) and `lastAppliedAt` (when it was last put on any contact); there is no per-user record of which tags a user picked.
4. Shared code: `fe/src/components/FilterBar.tsx` is used by 6 lists (Contacts, Companies, Deals, Tasks, Invoices, Users). Its "Owner" filter on the Contacts list is lost on reload too: it lives in component state only. A generic `useFilterParams` hook in `FilterBar` would keep every filter of every list in the URL, Owner included, in about 40 lines plus tests on the 6 lists; the map notes "cheap to do while touching AC-2".
5. Tests: unit and component tests with Vitest (`pnpm test`); e2e with Playwright against `staging` (identity `E2E_USER`, set; contacts with tags are seeded).
6. Open questions: none found by the map.

## Environment

- Base: `fe` at `origin/main`, 1 repository, 1 PR.
