# Engineering standards a review covers

Read when: you review or fix a change under any brief: the reviewer of bug-resolution, feature-development, pr-feedback and ticket-tester (its P6 fix review), the reviews of product's P3 build, and the passes of pr-review. Writers keep to the same bar.

Every review covers every area below. Each area states the bar the code must meet and some signs that it does not. The signs are examples, not a checklist and not a limit: follow any risk the code shows you, in any area, including ones not named here. How to look is yours to choose.

## First, read the project

Judge in the project's terms, never in the abstract:
- **What it is.** Language, framework, front end or back end or both, and the shape of its architecture: layers, modules, bounded contexts, packages, and where shared code lives.
- **What it says about itself.** The project's instructions reach you through the harness, and the brief may add a conventions map. Steer by them, and read what they tell you to read for the code the change touches.
- **Only when that is not enough** to tell the stack, the architecture or where shared code lives: look at what sits next to the change (its manifest, its sibling files, the code it is modelled on), and no further. Every extra file is paid on every turn of the review.

The project's rules tell you where to look hardest. A change that breaks one is a finding that cites the rule (file and line), weighed by its consequence like any other. A written rule of the project wins over a general principle here. A general principle never asks for a pattern the project does not use. What the linter or formatter already enforces is not a finding.

## Areas

1. **Design and responsibility.** The change fits the design already there. Each unit has one reason to change, and each concern stays in its own layer: domain rules, data access, transport, presentation. Dependencies point toward the stable and abstract parts, never from the core out to a detail. Where the design already extends by new types or modules, new behaviour follows that path, and a subtype or implementation honours the contract of what it stands in for. Signs: a unit doing several jobs; a business rule inside a controller, component, resolver or query; a layer reaching past its neighbour; an interface its clients only half use; a switch every new case must touch where the project extends otherwise.

2. **Coupling and cohesion.** What changes together lives together, and what crosses a boundary is small, explicit and stable. Signs: a module reading another's internals or tables; a circular dependency; one change that forces edits in distant places; an import across a boundary the project draws; a stable module that now depends on a volatile one.

3. **Duplication and reuse, judged by knowledge, not by text.** Each piece of knowledge (a business rule, a calculation, a mapping, a validation) has one owner.
    - The same rule written twice inside one module or context is a finding: the copies drift.
    - Look-alike code in two modules or bounded contexts that each own their own view of a concept is not duplication. Name the boundary that makes it legitimate.
    - Inside the diff the bar is to reuse what exists. Each new helper, hook, component or service meets it against what the project already has; one that rebuilds an existing one is a finding, and names the existing one.
    - Code the change copies within one context, or a helper it writes whose callers in several modules share the same concept (not each its own view of it), belongs in the shared place the project uses. Say where it should go. Extracting new shared code is in scope only when the approved files allow it; otherwise the finding asks to reuse what exists, or names the extraction as a follow-up. An existing helper that now deserves to move is reported as adjacent (last section).
    - The opposite is a finding too: a premature or wrong abstraction, such as a generic layer, a helper driven by flags, or a shared module with one caller where no project convention asks for it (a design system, a shared kernel). Duplication is cheaper than the wrong abstraction.

4. **Simplicity and necessity.** The code does what the change needs and no more. Signs: speculative options, parameters or extension points; handling for states that cannot happen; a new file, module, type, layer or dependency the change does not need; wrappers that only forward.

5. **Clean code.**
    - Names say intent, and each function reads in one pass at one level of abstraction.
    - No dead code: unused exports, branches nothing reaches, parameters or flags nobody reads, commented-out code, debug output, leftover TODOs (a TODO in the project's own convention, such as one carrying a ticket key, is not leftover).
    - Code is not a diary. A comment earns its place only by saying what the code cannot: why, a constraint, a trap. A comment that narrates the code, restates the ticket, describes the change ("now we…", "updated to…", "added for…") or talks to a reader as in a chat belongs in the commit or nowhere. So do comments in excess: a doc block on trivial private code, or a comment on every line. Generated code is prone to both. API documentation the project asks for on a public API (JSDoc, docstrings, OpenAPI) is not such a comment.
    - Errors are handled where something can be done about them, never swallowed silently, and their messages help the next reader.

6. **Front end, when the change has one.**
    - Components do one job and compose. Avoid one large component configured by many flags.
    - The design system and existing components come before a new one.
    - State lives at its lowest common owner. Values derivable from props or state are computed, not stored and kept in sync; a side effect only synchronises with something outside the UI's own state (in a component framework, an effect).
    - Fetching and side effects follow the project's pattern, outside purely presentational components.
    - Every state a user can reach (loading, empty, error, disabled) is rendered.
    - Accessibility: semantic elements, labels, keyboard use and focus.
    - Styling goes through the project's tokens and styling approach.
    - Render cost: re-renders a keystroke triggers, long lists, the bundle weight of a new dependency.

7. **Back end and data, when the change has them.**
    - Contracts (APIs, schemas, events, messages) stay compatible, or their consumers change with them.
    - A call that can be retried or run concurrently is safe under retry and concurrent runs.
    - Migrations are safe on existing data and follow the project's way back (a rollback, or a forward fix where it works forward only).
    - Nulls, time zones and encodings are settled at the boundary.
    - A failure that matters is logged with enough context to act on, and without personal data.

8. **Security.** Nobody can do or see what they should not, through any path the change opens. The current OWASP Top 10 and CWE Top 25 map the ground:
    - access control on every new read and write, down to the object (another user's id, a URL the server fetches);
    - injection of every kind (query, command, template, HTML or script);
    - authentication and sessions;
    - secrets, credentials and personal data kept out of code, logs, fixtures and error messages;
    - input validated at the trust boundary, on the server;
    - safe defaults and configuration;
    - a new dependency that is needed, maintained and pinned;
    - cryptography taken from the platform;
    - exceptional conditions that fail closed.

    The list is not the limit.

9. **Performance.** The cost is plausible on a real path. Signs:
    - a query or remote call inside a loop;
    - a query, list or payload with no bound or pagination;
    - work repeated per request or per render that could run once;
    - blocking I/O on an async path;
    - memory that grows without bound (a cache with no eviction, a listener never removed);
    - heavy work on the UI thread.

    "Could be faster" with no path that hurts is not a finding.

10. **Tests as code.** Tests read as a specification of behaviour, not of implementation details. They are deterministic (no wall clock, order or network).

## Weighing a finding

This is the one severity scale; every review and every playbook uses it.

- **A scenario, always.** Every finding names its failure scenario: the input or state, and the wrong outcome. For a design finding, that scenario is the change that will hurt: the next rule edit that misses the copy, the new case that must touch five files, the module that can no longer be deployed alone.
- **Severity follows the consequence, not the area.** A performance issue that takes a main page down is Critical; a style remark is never above Low.
    - **Critical**: data loss or corruption, an exploitable hole, another tenant's or user's data or actions exposed, an outage on a main path, a safety net bypassed, on a path anyone can reach.
    - **High**: the same behind a precondition; a real path broken for some users or inputs (a defect, a cost that times it out); an acceptance criterion not delivered; a regression of existing behaviour; changed logic whose only test cannot fail; a safety net weakened.
    - **Medium**: a bounded real defect; changed logic with no test; a business rule duplicated where it will drift; a boundary or layer broken against a written convention; a security weakness with no known path yet; a cost that grows with data.
    - **Low**: maintainability with a stated cost; readability, naming, a narrating comment; a cited written convention on style; a cheaper alternative with no hurt today.
- **Restructuring is its own delivery** ([R-DEL-03]). Judge every line the change adds, alters or removes (a removed check is a finding like an added hole). A problem that was already there is reported as adjacent and never asks for a refactor in this run, in a bug fix or a feature alike.
- **One finding per root cause,** with every location it shows up in.