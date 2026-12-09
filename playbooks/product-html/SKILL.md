---
name: product-html
description: >-
  Use when the owner asks to read or share the product's PRDs as a web page, or asks whether that page is current: "gera o HTML do PRD-003", "atualiza o HTML". Do not use when the owner narrates, changes a requirement or builds (product).
compatibility: "Needs a shell, Node and the project's repository with docs/product; works offline."
metadata:
  eos-kind: "skill"
  eos-version: "0.2.0"
  eos-main-tier: "balanced"
  eos-maturity: "draft"
  eos-origin: "The owner's request of 2026-11-17: an on-request, readable web view of the product PRDs that the product playbook writes, without changing that playbook. v0.2 (plan 078): outcome contract."
  eos-owner: "owner"
  eos-requires: ""
  eos-bindings: ""
  eos-review-by: "2027-05-17"
---

# product-html

The pages the owner asked for exist in the repository's `.product-view/`, rendered by Core's renderer from the target repository's `docs/product/` (Markdown, canonical), each saying when and from which commit it was made. The owner wants a page to read or send without a docs tool, and with no risk to the documents the product playbook owns.

## Done when

- The renderer exited 0 and its summary lists each page asked for as written or unchanged, with its `file:///` link; under `--status` it lists the stale pages and writes nothing (`tools/product-html/cli.mjs`: its exit code and summary).
- The hand-back gives each link with its state (written, unchanged, stale, missing) and every warning the renderer printed, verbatim.

## Hard limits

- Nothing under the target's `docs/product/` changes, because those documents carry the product playbook's state; a problem the renderer reports is fixed there through `/product`. Held by the renderer, which writes only `.product-view/`; prose only for an edit by hand.
- No HTML is written or patched by hand, because a hand-made page has no stamp and drifts from its source; a renderer failure is reported with its error. Prose only.
- Pages are rendered only when the owner asks, never from `/product` or on the model's own initiative. Held by the install, which gives a draft skill `disable-model-invocation: true` (`tools/install-skill.mjs`); the pages asked for are the flag of section 1.
- A page is committed, pushed or published on any publishing surface only on the owner's request ([R-OUT-01]). The folder carries its own ignore file, so rendering changes no tracked file.

## Gotchas

- A page is a snapshot: it goes stale when the target's `docs/product/` changes after it. `--status` says which pages are stale, `--refresh` rewrites only those. Origin: the renderer's design, 2026-11-17.
- A `.product-view` folder that is not the renderer's is refused with exit 2: it is someone's own folder, so ask; never delete it. Origin: the renderer's guard (`tools/product-html/cli.mjs`).

## Stops

- The request is the go-ahead, and nothing outward follows, so there is no ship stop.
- Ask at once when the renderer cannot tell which PRD is meant (it prints the list) or refuses the folder.

This skill ignores `--hyper` (`shared/hyper.md` §1): it has no gate.

| Phase | What it produces | Gate | Read on entry |
|---|---|---|---|
| All | the pages asked for, their links, what is stale | none | nothing beyond this file |

## 1. Request

Map the owner's words to one flag, for the repository this session was opened in ([R-PROJ-01]).

| The request | Flag |
|---|---|
| One PRD: a number, `PRD-003` or a word of its name | `--prd <number, id or slug>` |
| All of them, or nothing specific | `--all` |
| "refresh", "atualiza": rewrite the pages that exist and are stale | `--refresh` |
| "is it current?": say what is stale, write nothing | `--status` |

## 2. Render

Run `node "$EOS_CORE/tools/product-html/cli.mjs" --repo <the session's repository root> <flag>` in one shell call. Its summary is the result: on exit 0, hand back; on exit 1 (the target has no `docs/product/INDEX.md`), say so and point to `/product`; on exit 2, show its list or message and ask which.

## 3. Hand back

The links and warnings of Done when, with "fix it in the Markdown through `/product`, then `/product-html refresh`" for each warning. No run note: this skill commits, pushes and posts nothing ([R-LEARN-01]).

[R-OUT-01]: ../../rules/core.md
[R-PROJ-01]: ../../rules/core.md
[R-LEARN-01]: ../../rules/core.md
