# Knowledge entry standard

> Load this when you write, update, supersede or index a knowledge entry (reference, decision, research, context, learning, glossary) in any store. When to capture and how to promote is in [../architecture/knowledge-lifecycle.md](../architecture/knowledge-lifecycle.md).

## v0 — target checks

Today only LC-06 runs (the client-term check in the commit hook); the rest are what `eos lint` will check once built, and are checked at review until then. `eos lint` will **fail** on a missing required field (§2), `scope: project` without `project` and `scope: global` without `not_applies_when` (LC-09, slice 2.2), on a Core entry that matches the confidential-terms list of any registered project (LC-06), and on a file name that differs from the `id`, a duplicate `id` or an unresolved `[[id]]` link (LC-21, slice 2.2b). It will **warn** on an entry over 150 lines (LC-03) and on `review_by` in the past (LC-09, staleness report). Rows: the one check table, [evaluation/eval-types.md §1](evaluation/eval-types.md#1-static-checks-layer-1-eos-lint). *Candidate* until a slice builds the check (LC-17): `superseded_by` on a `superseded` entry; topics present in the store's `_topics.yaml`.

Judged at write time: one idea per file with a testable claim (§1, §3); exactly one consolidation operation recorded (§4); the type boundary of §3.

Everything else here is reference. A new check is promoted into v0 only on evidence (an origin failure or an eval).

## 1. One entry, one file, one idea
- One file per fact, decision or lesson; about 150 lines at most. If it needs more, it is two entries or a reference with a separate deep-dive file.
- File name = `id` + `.md`: kebab-case of the claim, not of the date (`retries-without-jitter-sync-clients.md`). The `id` is unique across Core and the Vault and never changes after the first commit; a better title changes `title`, not the file name. So a link `[[id]]` resolves with one file-name search, without an index.
- **Links.** Write links forward only, as `[[id]]` in the body. A project entry may link entries of its own project, of a `related` project, of the personal scope and of Core, never another project's entry; a lesson duplicated across projects becomes one personal or global entry that both project entries link (LC-21). Backlinks are never written by hand: a search for `[[<id>]]` over the active scope directories lists them, and `eos index` records them in `dist/graph.json`. A Core entry never links a Vault `id`; its provenance uses the opaque `vault-ref:` of [../architecture/knowledge-lifecycle.md §4](../architecture/knowledge-lifecycle.md#4-promotion-project--global).
- Folder: `<store>/knowledge/<domain>/<topic>/` or, for project learnings, `vault/projects/<id>/learnings/<topic>/`. Depth is free: a folder grows subfolders when its index passes about 30 lines (§5), so the tree deepens where the knowledge is dense. A folder whose entries sit more than three hops below the scope root is reported, never refused: search reaches it in one hop (plan 070 D2).

## 2. Frontmatter

```yaml
---
id: retries-without-jitter-sync-clients   # = file name; unique across Core and the Vault; never changes
title: Retries without jitter make clients retry in lockstep
kind: learning                       # reference | decision | research | context | learning | glossary
scope: project                       # global | project | personal
project: acme-web                    # required when scope = project
topics: [http-retries, resilience]   # 1–4 tags from the store's _topics.yaml
status: confirmed                    # learning: observed | confirmed | promoted | superseded | retired
                                     # other kinds: draft | current | superseded
confidence: high                     # low | medium | high
applies_when: HTTP clients that retry a shared upstream on failure
not_applies_when: ""                 # required when scope = global
sources: [run:2026-10-12-acme-123, pr:acme-web#412]   # provenance: runs, PRs, tickets, URLs, files
valid_from: 2026-10-12
valid_to: null                       # set when the fact stops being true; never delete
superseded_by: null                  # id of the replacing entry
derived_from: []                     # promotion provenance: vault-ref:<hash> values in Core; ids within the same store
promoted_to: null                    # id of the global entry created from this one
review_by: 2027-04-12                # staleness checkpoint; default 6 months
updated: 2026-10-12
---
```

Required for every entry: `id`, `title`, `kind`, `scope`, `topics`, `status`, `sources`, `updated`, `review_by`. Learnings also require `confidence`, `applies_when`, `valid_from`.

Facets have no fields of their own: the domain is the folder path, technology and tool are `topics` tags (`_topics.yaml` may group them, e.g. `tech:<framework>`, `tool:<runner>`), and the origin is the first `sources` entry. Searches filter on these.

## 3. Body
```
**Claim.** One to three sentences, testable.
**Evidence.** What was observed, where (paths, run IDs, PRs). No secrets, no client data in Core.
**Applies when / does not apply when.** Conditions, versions, environments.
**Action.** What to do about it — or a link to the rule or skill that already says so.
**See also.** [[related-entry-id]] links; rules by ID (R-…), components by name.
```
An entry is a lead, not proof: a claim that rests on one stays `probable` until the run that uses it checks it.

Imperatives that must always hold do not belong here: propose a Rule instead ([../architecture/taxonomy.md](../architecture/taxonomy.md)).

## 4. Write-time consolidation (mandatory)
Before writing, search the active scope directories for the claim (title words and topics) with the harness's native search tool ([context-loading §5](../architecture/context-loading.md#5-context-isolation)). Then record exactly one operation:
| Operation | When | Effect |
|---|---|---|
| `NOOP` | The claim already exists with equal or better evidence | Optionally add the new source to the existing entry's `sources`; no new file |
| `ADD` | Nothing similar exists | New file |
| `UPDATE` | Same claim, refined (more precise conditions, new evidence) | Edit the entry, bump `updated`, keep `id` |
| `SUPERSEDE` | The new claim contradicts the old one | Set `valid_to` and `superseded_by` on the old entry and `status: superseded`; write the new entry |

Never overwrite a contradicted claim in place and never delete: history of what was believed, and when, is part of the knowledge.

<a id="5-indexes-and-log-derived"></a>
## 5. Indexes (derived), log and vocabulary
- **The tree.** Every folder of documentation or knowledge is a node: its `INDEX.md` lists each **direct** child in one line, folders first (`- [name/](name/INDEX.md) — what it holds · N entries`, the summary taken from the folder's index head or its `README.md`), then files (`- [title](file.md) — when to read it`, from `when:` in the frontmatter, else the "Load this when" or "Read when" line, else the description, else the first sentence). A folder's `README.md`, where one exists, is that folder's own document (a design, the writing rules); it is never an entry of its index. Counts are of direct children, so adding a file changes only its own folder's index. Targets, reported and never refused: about 30 lines per index (over it, split the folder by editing the Markdown and checking the links), at most three hops to a leaf. Because every entry is one line in some index, a search over all `INDEX.md` files of a scope returns only the matching lines and reaches any leaf in one hop (the first step of the retrieval protocol, [../architecture/context-loading.md §3](../architecture/context-loading.md#3-selection-protocol-part-of-the-l0-bootstrap)); walking down the indexes is the fallback, never browsing folders.
- **Generated or curated.** `node tools/index/build.mjs [scope ...]` (default scopes `docs` and `playbooks/_shared`) writes a new index and rewrites only the list between its `index:start` and `index:end` markers; a hand-written head above the markers (a router of questions) stays. An index without markers is curated: never rewritten, and it must link a path of each direct child. `doc-audit/check.mjs` reports a missing, stale or incomplete index as an error, in the pre-commit pass too; sizes and depth are warnings. Core's indexes are committed, because installed skills and every clone read them without running a tool. For knowledge entries the line also carries `topics · status · review_by`, and superseded and retired entries go in a collapsed section (when `eos index` is built).
- A root `INDEX.md` per **scope** (Core `knowledge/`, Vault `knowledge/` for personal knowledge, and each `projects/<id>/`), generated: each domain and topic with its one-line definition, its aliases and its entry count. It is the fallback when a search finds nothing because the question uses other words. No index spans two projects ([../architecture/stores-and-layout.md](../architecture/stores-and-layout.md#vault-remote-and-the-project-boundary) rule 1).
- `log.md` per scope, canonical and append-only (not derived), one line per write: `2026-10-12 UPDATE retries-without-jitter-sync-clients run:2026-10-12-acme-123`. A project's log lives in `projects/<id>/log.md`.
- `_topics.yaml` per scope, hand-kept and canonical (agents propose, the owner curates, C2): the controlled tag vocabulary with one-line definitions and `aliases` (for example `http-retries: [retry, backoff, jitter, thundering-herd]`); lint suggests the nearest tag for an unknown one. The aliases are copied onto each entry's index line, so the plain-text search copes with different words for the same thing without embeddings (trigger T2 stays closed).
- `dist/graph.json` per store, generated: every component and entry as a node, every `Load:`, `eos-requires`, `[[id]]` and provenance link as an edge. Core's graph covers Core only; the Vault's is git-ignored and rebuilt on each machine. It feeds the orphan report ([../architecture/knowledge-lifecycle.md §5](../architecture/knowledge-lifecycle.md#5-keeping-the-base-healthy)). Generated Vault indexes are git-ignored too and rebuilt by `eos index` after each pull and after each learning-gate write (slice 2.2b). The files also open as an Obsidian vault for browsing, with no extra format.
- **Before the indexes exist** (until slices 1.4 and 2.2b), the retrieval protocol's first step searches the entries' `title:` and `topics:` lines directly, with the same output cap.
