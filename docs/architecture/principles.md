# Architecture principles

> Load this when a design choice is contested. Ten principles. Every other document derives from these; when a document conflicts with a principle, the principle wins and the document is a defect. The reasons and the mechanisms are in the ADRs, which cite P-n.

## P1 — Own the context, rent the intelligence
Canonical content is plain Markdown with YAML frontmatter in git repositories the owner controls. No vendor format, database or SaaS is canonical.

## P2 — One owner, one source
Every piece of information has exactly one canonical file, chosen by **owner and sharing boundary first, topic second**. Everything else references it by stable ID or path, or is generated from it and marked as generated.

## P3 — Discover everything, load almost nothing
Everything is discoverable through short metadata; full content loads only when a task step needs it. Every loading tier has a token budget, and a linter enforces it.

## P4 — Separate constraint, capability, process and fact
Rules constrain, Skills enable, Playbooks orchestrate, Knowledge informs, Agents isolate, Evals verify. A component never carries another type's content; it links to it.

## P5 — Project-local by default, global by promotion
A learning stays in the project (or personal overlay) where it was observed. It becomes global only through an explicit, sanitised, human-approved promotion that records provenance.

## P6 — Evidence over assertion
Nothing is "reproduced", "fixed", "done", "validated" or "production-ready" without recorded evidence. Components are promoted by eval results and field use, never by being complete on paper.

## P7 — Humans own the constitution
Agents may propose changes to anything, but changes to principles, core rules, standards and safety nets require the owner's explicit approval, enforced mechanically where the harness allows.

## P8 — Smallest mechanism that works, upgrades behind measured triggers
Start with Markdown, git, generated indexes and the harness's native search. Databases, vector search, knowledge graphs and orchestrators are added only when a documented, measured trigger fires.

## P9 — Harness-native first, polyfill second
Use each harness's own mechanisms (skills, rules, subagents, hooks) for discovery and loading. Where a harness lacks one, polyfill it with the smallest instruction plus a generated catalog.

## P10 — The OS measures itself
Every skill and playbook has evals; field metrics are collected from real runs; components that are unused, regressing or superseded are deprecated on a schedule.
