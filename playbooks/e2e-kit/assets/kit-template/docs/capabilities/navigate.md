# navigate

Read when: a spec opens a screen (every spec), or a run meets `AREA_NOT_MAPPED`.

## Interface

`capabilities/navigate.ts:7`:

- `user.nav.to('<area>')` goes by the area's route when it has one, else through its menu, then waits until the area's `ready` locator is visible. A spec acts only after that, so an absence is never asserted on an empty page.
- `user.nav.to('<area>', 'menu')` clicks through the menu even when a route exists, for a criterion about the menu itself.
- `user.nav.areas()` lists the mapped areas.

## Adapter

`adapter.nav.areas` (`capabilities/types.ts:31`), one entry per area (`areas/<tag>.md`):

- `route`: a direct path (`/jobs`, `/#/tickets`).
- `menu`: the clicks a user makes. Each step is a visible name, matched whole (a string) or by a RegExp, or a function returning a locator. A name is looked up as a link in the navigation first, then a menu item, then any link, whatever their order on the page.
- `ready(page)`: what shows only once the area has loaded its data (a list, its first row, a heading next to the data), not the page frame.

An area a run needs but the adapter lacks: the run reaches it with a direct `goto` in its ticket folder, names it in its report, and a kit retro, when the owner asks for one, adds it.

## Traps

- **A `ready` that is the page frame** (a heading drawn before the data) lets an absence pass at the base too. Use what arrives with the data.
- **Menus hidden on narrow viewports** behind a toggle: add the toggle as the first menu step for a mobile spec.
- **A route that redirects** (a default tab, a tenant prefix). Make `ready` the screen the user lands on, not the route's own.
