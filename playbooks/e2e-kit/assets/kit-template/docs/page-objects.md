# Page and component objects

Read when: a spec repeats a locator or a widget, a selector broke on a screen, or a harvest promotes helpers.

- **Components** (`pages/components.ts`): `Tabs`, `ConfirmDialog`, `Toast`, `Pager`, `VirtualList`, `Select`, `Table`, each found by role and name. `App` (`pages/app.ts`) exposes the common ones: `app.tabs.open('Closed')`, `app.confirm.confirm('Yes, close')`, `app.toast.expectShown('Saved')`, `app.choose('Status', 'Open')`.
- **Screens.** One class per area of `areas/`, composing components, given to `App` as `app.<area>`. Methods are what the user does (`open(<record name>)`, `search(text)`), and a flow of several steps a spec would repeat is one method, with its recipe in `docs/recipes/<action>.md`; assertions stay in specs. A screen class has no locator that a component already wraps.
- **A library quirk** (options in a portal, a list that renders only the rows in view, a dropdown that needs a hover) is fixed once in the component, with a trap in the area's file (`areas/<tag>.md`, section Traps, by `npm run learn`) naming the screen, the quirk and the locator that works.
- **Scope before you match.** Look inside the dialog, row or region first (`app.confirm.root.getByRole(...)`); a name that is a prefix of another ("Close" and "Close ticket") needs `exact: true` or a scope.
- **In a run** a missing helper is written in `specs/tickets/<KEY>/` and named in the report; the run's Kit retro moves it into `pages/` at Finish, or a harvest does. Either one works in the run's kit worktree and merges it by rebase, so two sessions never edit shared support at once. After the move, `npm run check` confirms the area files name only what exists.
